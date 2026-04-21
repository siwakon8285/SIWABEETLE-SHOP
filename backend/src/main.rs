mod application;
mod config;
mod domain;
mod errors;
mod infrastructure;
mod state;

pub use state::AppState;

use sqlx::postgres::PgPoolOptions;
use std::net::SocketAddr;
use std::sync::Arc;

use crate::config::AppConfig;

#[tokio::main]
async fn main() {
    // Load env vars
    dotenvy::dotenv().ok();

    // Initialize tracing
    tracing_subscriber::fmt()
        .with_env_filter(
            tracing_subscriber::EnvFilter::try_from_default_env()
                .unwrap_or_else(|_| "siwabeetle_backend=debug,tower_http=debug".into()),
        )
        .init();

    // Load typed config (panics early with clear messages if required vars are missing)
    let config = AppConfig::from_env();
    tracing::info!("Configuration loaded successfully");

    // Database connection
    let pool = PgPoolOptions::new()
    .max_connections(10)
    .connect_with(
        config.database_url.parse::<sqlx::postgres::PgConnectOptions>()
            .expect("Invalid DATABASE_URL")
            .statement_cache_capacity(0),
    )
    .await
    .expect("Failed to connect to database");

    tracing::info!("Connected to database");

    // Redis connection (optional — graceful degradation if unavailable)
    let redis = if let Some(ref redis_url) = config.redis_url {
        match crate::infrastructure::services::redis_client::create_redis_client(redis_url).await {
            Ok(conn) => {
                tracing::info!("Connected to Upstash Redis");
                Some(conn)
            }
            Err(e) => {
                tracing::warn!("Redis unavailable ({:?}), running without cache", e);
                None
            }
        }
    } else {
        tracing::info!("REDIS_URL not set, running without cache");
        None
    };

    // Build shared application state
    let app_state = AppState {
        pool,
        config: Arc::new(config.clone()),
        redis,
    };

    // Build router
    let app = crate::infrastructure::http::routers::build_router(app_state);

    // Start server
    let addr = SocketAddr::new(
        config.host.parse().expect("HOST must be a valid IP address"),
        config.port,
    );
    tracing::info!("🚀 Siwabeetle API running at http://{}", addr);
    tracing::info!("🛡️ Rate limiting active: Global=100/min, Sensitive=20/min per IP");

    let listener = tokio::net::TcpListener::bind(addr)
        .await
        .expect("Failed to bind TCP listener");
    axum::serve(
        listener,
        app.into_make_service_with_connect_info::<SocketAddr>(),
    )
    .await
    .expect("Server error");
}
