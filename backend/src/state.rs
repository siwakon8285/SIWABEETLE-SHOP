use std::sync::Arc;
use sqlx::PgPool;
use redis::aio::ConnectionManager;
use crate::config::AppConfig;

/// Shared application state passed to all handlers
#[derive(Clone)]
pub struct AppState {
    pub pool: PgPool,
    pub config: Arc<AppConfig>,
    pub redis: Option<ConnectionManager>,
}
