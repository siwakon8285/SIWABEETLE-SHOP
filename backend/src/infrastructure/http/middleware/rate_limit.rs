use crate::errors::AppError;
use crate::state::AppState;
use axum::{
    extract::{ConnectInfo, State},
    http::{Request, StatusCode},
    middleware::Next,
    response::Response,
};
use dashmap::DashMap;
use governor::{Quota, RateLimiter};
use redis::AsyncCommands;
use std::{net::SocketAddr, num::NonZeroU32, sync::Arc, time::Duration};

/// Per-IP rate limiter store (Fallback when Redis is down/unavailable)
pub struct RateLimitStore {
    limiters: DashMap<
        String,
        Arc<
            RateLimiter<
                governor::state::NotKeyed,
                governor::state::InMemoryState,
                governor::clock::DefaultClock,
            >,
        >,
    >,
    quota: Quota,
}

impl RateLimitStore {
    pub fn new(requests_per_minute: u32) -> Self {
        let safe_requests_per_minute = requests_per_minute.max(1);
        let burst = NonZeroU32::new(safe_requests_per_minute).unwrap_or(NonZeroU32::MIN);
        let quota = match Quota::with_period(Duration::from_secs(60)) {
            Some(period) => period.allow_burst(burst),
            None => panic!("Failed to initialize 60-second rate limit window"),
        };

        Self {
            limiters: DashMap::new(),
            quota,
        }
    }

    fn check_rate_limit(&self, ip: &str) -> bool {
        let limiter = self
            .limiters
            .entry(ip.to_string())
            .or_insert_with(|| Arc::new(RateLimiter::direct(self.quota)));

        limiter.check().is_ok()
    }
}

async fn check_redis_rate_limit(
    redis_opt: &Option<redis::aio::ConnectionManager>,
    ip: &str,
    limit: u64,
    limit_kind: &str,
) -> Result<Option<bool>, AppError> {
    let Some(redis_manager) = redis_opt.as_ref() else {
        return Ok(None);
    };
    let mut conn = redis_manager.clone();
    let minute = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map_err(|err| {
            AppError::Internal(format!("System clock error during rate limiting: {err}"))
        })?
        .as_secs()
        / 60;
    let key = format!("ratelimit:{}:{}:{}", limit_kind, ip, minute);

    let count: u64 = match conn.incr(&key, 1).await {
        Ok(value) => value,
        Err(err) => {
            tracing::warn!("Redis rate-limit INCR failed for key {}: {}", key, err);
            return Ok(None);
        }
    };
    if count == 1 {
        conn.expire::<_, ()>(&key, 60).await.map_err(|err| {
            AppError::Internal(format!(
                "Failed to set Redis rate-limit TTL for {}: {}",
                key, err
            ))
        })?;
    }
    Ok(Some(count <= limit))
}

/// Global rate limit middleware: 100 requests per minute per IP
pub async fn global_rate_limit(
    State(state): State<AppState>,
    ConnectInfo(addr): ConnectInfo<SocketAddr>,
    req: Request<axum::body::Body>,
    next: Next,
) -> Result<Response, StatusCode> {
    let ip = addr.ip().to_string();
    let limit = if cfg!(debug_assertions) { 1000 } else { 100 };

    match check_redis_rate_limit(&state.redis, &ip, limit, "global").await {
        Ok(Some(is_allowed)) => {
            if !is_allowed {
                tracing::warn!("Global rate limit exceeded (Redis) for IP: {}", ip);
                return Err(StatusCode::TOO_MANY_REQUESTS);
            }
            return Ok(next.run(req).await);
        }
        Ok(None) => {}
        Err(err) => {
            tracing::error!("Redis rate-limit check failed (global): {:?}", err);
        }
    }

    // Lazy-init global store (Fallback)
    static STORE: std::sync::OnceLock<RateLimitStore> = std::sync::OnceLock::new();
    let store = STORE.get_or_init(|| {
        tracing::info!(
            "🛡️ Global rate limiter initialized (Memory Fallback): {} req/min/IP",
            limit
        );
        RateLimitStore::new(limit as u32)
    });

    if !store.check_rate_limit(&ip) {
        tracing::warn!("Global rate limit exceeded (Memory) for IP: {}", ip);
        return Err(StatusCode::TOO_MANY_REQUESTS);
    }

    Ok(next.run(req).await)
}

/// Strict rate limit middleware: 20 requests per minute per IP
pub async fn strict_rate_limit(
    State(state): State<AppState>,
    ConnectInfo(addr): ConnectInfo<SocketAddr>,
    req: Request<axum::body::Body>,
    next: Next,
) -> Result<Response, StatusCode> {
    let ip = addr.ip().to_string();
    let limit = if cfg!(debug_assertions) { 200 } else { 20 };

    match check_redis_rate_limit(&state.redis, &ip, limit, "strict").await {
        Ok(Some(is_allowed)) => {
            if !is_allowed {
                tracing::warn!("Strict rate limit exceeded (Redis) for IP: {}", ip);
                return Err(StatusCode::TOO_MANY_REQUESTS);
            }
            return Ok(next.run(req).await);
        }
        Ok(None) => {}
        Err(err) => {
            tracing::error!("Redis rate-limit check failed (strict): {:?}", err);
        }
    }

    // Lazy-init strict store (Fallback)
    static STORE: std::sync::OnceLock<RateLimitStore> = std::sync::OnceLock::new();
    let store = STORE.get_or_init(|| {
        tracing::info!(
            "🛡️ Strict rate limiter initialized (Memory Fallback): {} req/min/IP",
            limit
        );
        RateLimitStore::new(limit as u32)
    });

    if !store.check_rate_limit(&ip) {
        tracing::warn!("Strict rate limit exceeded (Memory) for IP: {}", ip);
        return Err(StatusCode::TOO_MANY_REQUESTS);
    }

    Ok(next.run(req).await)
}
