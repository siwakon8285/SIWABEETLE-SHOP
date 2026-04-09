use axum::{
    extract::ConnectInfo,
    http::{Request, StatusCode},
    middleware::Next,
    response::Response,
};
use dashmap::DashMap;
use governor::{Quota, RateLimiter};
use std::{net::SocketAddr, num::NonZeroU32, sync::Arc, time::Duration};

/// Per-IP rate limiter store
/// Each IP gets its own rate limiter bucket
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

/// Global rate limit middleware: 100 requests per minute per IP
pub async fn global_rate_limit(
    ConnectInfo(addr): ConnectInfo<SocketAddr>,
    req: Request<axum::body::Body>,
    next: Next,
) -> Result<Response, StatusCode> {
    // Lazy-init global store
    static STORE: std::sync::OnceLock<RateLimitStore> = std::sync::OnceLock::new();
    let store = STORE.get_or_init(|| {
        let limit = if cfg!(debug_assertions) { 1000 } else { 100 };
        tracing::info!("🛡️ Global rate limiter initialized: {} req/min/IP", limit);
        RateLimitStore::new(limit)
    });

    let ip = addr.ip().to_string();

    if !store.check_rate_limit(&ip) {
        tracing::warn!("Rate limit exceeded for IP: {}", ip);
        return Err(StatusCode::TOO_MANY_REQUESTS);
    }

    Ok(next.run(req).await)
}

/// Strict rate limit middleware: 20 requests per minute per IP
/// Used for sensitive routes (payment, admin actions)
pub async fn strict_rate_limit(
    ConnectInfo(addr): ConnectInfo<SocketAddr>,
    req: Request<axum::body::Body>,
    next: Next,
) -> Result<Response, StatusCode> {
    // Lazy-init strict store
    static STORE: std::sync::OnceLock<RateLimitStore> = std::sync::OnceLock::new();
    let store = STORE.get_or_init(|| {
        let limit = if cfg!(debug_assertions) { 200 } else { 20 };
        tracing::info!("🛡️ Strict rate limiter initialized: {} req/min/IP", limit);
        RateLimitStore::new(limit)
    });

    let ip = addr.ip().to_string();

    if !store.check_rate_limit(&ip) {
        tracing::warn!("Strict rate limit exceeded for IP: {} on path", ip);
        return Err(StatusCode::TOO_MANY_REQUESTS);
    }

    Ok(next.run(req).await)
}
