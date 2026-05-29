mod application;
mod config;
mod domain;
mod errors;
mod infrastructure;
mod state;

pub use state::AppState;

use sqlx::postgres::PgConnectOptions;
use sqlx::postgres::PgPoolOptions;
use std::error::Error;
use std::io;
use std::net::SocketAddr;
use std::str::FromStr;
use std::sync::Arc;

use crate::config::AppConfig;

#[tokio::main]
async fn main() {
    if let Err(err) = run().await {
        tracing::error!("Application startup failed: {}", err);
        std::process::exit(1);
    }
}

async fn run() -> Result<(), Box<dyn Error>> {
    // Load env vars
    rustls::crypto::ring::default_provider()
        .install_default()
        .map_err(|_| io::Error::other("Failed to install rustls crypto provider"))?;
    dotenvy::dotenv().ok();

    // Initialize tracing
    tracing_subscriber::fmt()
        .with_env_filter(
            tracing_subscriber::EnvFilter::try_from_default_env()
                .unwrap_or_else(|_| "siwabeetle_backend=debug,tower_http=debug".into()),
        )
        .init();

    // Load typed config
    let config = AppConfig::from_env();
    tracing::info!("Configuration loaded successfully");

    // Database connection
    let connect_options = PgConnectOptions::from_str(&config.database_url)
        .map_err(|err| {
            io::Error::new(
                io::ErrorKind::InvalidInput,
                format!("Invalid DATABASE_URL: {err}"),
            )
        })?
        .statement_cache_capacity(0);

    let pool = PgPoolOptions::new()
        .max_connections(10)
        .connect_with(connect_options)
        .await?;

    tracing::info!("Connected to database");

    // Redis connection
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
        started_at: std::time::Instant::now(),
    };

    // Build router
    let app = crate::infrastructure::http::routers::build_router(app_state);

    // Start server
    let addr = SocketAddr::new(
        config.host.parse().map_err(|err| {
            io::Error::new(
                io::ErrorKind::InvalidInput,
                format!("HOST must be a valid IP address: {err}"),
            )
        })?,
        config.port,
    );
    tracing::info!("🚀 Siwabeetle API running at http://{}", addr);
    tracing::info!("🛡️ Rate limiting active: Global=100/min, Sensitive=20/min per IP");

    let listener = tokio::net::TcpListener::bind(addr).await?;
    axum::serve(
        listener,
        app.into_make_service_with_connect_info::<SocketAddr>(),
    )
    .await?;

    Ok(())
}
