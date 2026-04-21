use axum::{
    extract::{ConnectInfo, State},
    http::{Request, StatusCode},
    middleware::Next,
    response::Response,
};
use dashmap::DashMap;
use governor::{Quota, RateLimiter};
use std::{net::SocketAddr, num::NonZeroU32, sync::Arc, time::Duration};
use redis::AsyncCommands;
use crate::state::AppState;

/// Per-IP rate limiter store (Fallback when Redis is down/unavailable)
pub struct RateLimitStore {
    limiters: DashMap<String, Arc<RateLimiter<governor::state::NotKeyed, governor::state::InMemoryState, governor::clock::DefaultClock>>>,
    quota: Quota,
}

impl RateLimitStore {
    pub fn new(requests_per_minute: u32) -> Self {
        let quota = Quota::with_period(Duration::from_secs(60))
            .expect("60-second quota period must be valid")
            .allow_burst(NonZeroU32::new(requests_per_minute).expect("requests_per_minute must be > 0"));

        Self {
            limiters: DashMap::new(),
            quota,
        }
    }

    fn check_rate_limit(&self, ip: &str) -> bool {
        let limiter = self.limiters
            .entry(ip.to_string())
            .or_insert_with(|| Arc::new(RateLimiter::direct(self.quota)));

        limiter.check().is_ok()
    }
}

async fn check_redis_rate_limit(redis_opt: &Option<redis::aio::ConnectionManager>, ip: &str, limit: u64, limit_kind: &str) -> Option<bool> {
    let mut conn = redis_opt.as_ref()?.clone();
    let minute = std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).unwrap().as_secs() / 60;
    let key = format!("ratelimit:{}:{}:{}", limit_kind, ip, minute);
    
    let count: u64 = conn.incr(&key, 1).await.ok()?;
    if count == 1 {
        let _: () = conn.expire(&key, 60).await.unwrap_or(());
    }
    Some(count <= limit)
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

    if let Some(is_allowed) = check_redis_rate_limit(&state.redis, &ip, limit, "global").await {
        if !is_allowed {
            tracing::warn!("Global rate limit exceeded (Redis) for IP: {}", ip);
            return Err(StatusCode::TOO_MANY_REQUESTS);
        }
        return Ok(next.run(req).await);
    }

    // Lazy-init global store (Fallback)
    static STORE: std::sync::OnceLock<RateLimitStore> = std::sync::OnceLock::new();
    let store = STORE.get_or_init(|| {
        tracing::info!("🛡️ Global rate limiter initialized (Memory Fallback): {} req/min/IP", limit);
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

    if let Some(is_allowed) = check_redis_rate_limit(&state.redis, &ip, limit, "strict").await {
        if !is_allowed {
            tracing::warn!("Strict rate limit exceeded (Redis) for IP: {}", ip);
            return Err(StatusCode::TOO_MANY_REQUESTS);
        }
        return Ok(next.run(req).await);
    }

    // Lazy-init strict store (Fallback)
    static STORE: std::sync::OnceLock<RateLimitStore> = std::sync::OnceLock::new();
    let store = STORE.get_or_init(|| {
        tracing::info!("🛡️ Strict rate limiter initialized (Memory Fallback): {} req/min/IP", limit);
        RateLimitStore::new(limit as u32)
    });

    if !store.check_rate_limit(&ip) {
        tracing::warn!("Strict rate limit exceeded (Memory) for IP: {}", ip);
        return Err(StatusCode::TOO_MANY_REQUESTS);
    }

    Ok(next.run(req).await)
}
