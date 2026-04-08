mod application;
mod config;
mod domain;
mod errors;
mod handlers;
mod infrastructure;
mod middleware;
mod routes;
mod schemas;
mod state;

pub use state::AppState;

use axum::{
    routing::{get, post, put, delete},
    Router,
};
use sqlx::postgres::PgPoolOptions;
use tower_http::cors::CorsLayer;
use tower_http::trace::TraceLayer;
use tower_http::set_header::SetResponseHeaderLayer;
use axum::http::{HeaderName, HeaderValue, Method, header::X_CONTENT_TYPE_OPTIONS};
use tower::ServiceBuilder;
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
        .connect(&config.database_url)
        .await
        .expect("Failed to connect to database");

    tracing::info!("Connected to database");

    // Build shared application state
    let app_state = AppState {
        pool,
        config: Arc::new(config.clone()),
    };

    // CORS configuration — restricted to allowed origins only
    let origins: Vec<HeaderValue> = config.allowed_origins
        .split(',')
        .filter_map(|s| {
            let trimmed = s.trim();
            if trimmed.is_empty() {
                return None;
            }
            match trimmed.parse::<HeaderValue>() {
                Ok(val) => {
                    tracing::info!("CORS allowed origin: {}", trimmed);
                    Some(val)
                }
                Err(e) => {
                    tracing::warn!("Invalid CORS origin '{}': {:?}", trimmed, e);
                    None
                }
            }
        })
        .collect();

    let cors = CorsLayer::new()
        .allow_origin(origins)
        .allow_methods([
            Method::GET,
            Method::POST,
            Method::PUT,
            Method::DELETE,
            Method::OPTIONS,
        ])
        .allow_headers([
            axum::http::header::AUTHORIZATION,
            axum::http::header::CONTENT_TYPE,
            HeaderName::from_static("x-totp-code"),
        ]);

    tracing::info!("🛡️ CORS configured with restricted origins");

    // Sensitive routes with STRICT rate limiting (20 req/min/IP)
    let sensitive_routes = Router::new()
        .route("/api/v1/payment/promptpay", post(handlers::generate_promptpay))
        .route("/api/v1/admin/stock/:id", put(handlers::update_stock))
        .route("/api/v1/admin/products", post(handlers::admin_create_product))
        .route("/api/v1/admin/products/:id", put(handlers::admin_update_product).delete(handlers::admin_delete_product))
        .route("/api/v1/admin/orders", get(handlers::admin_list_orders))
        .route("/api/v1/admin/orders/:id", get(handlers::admin_get_order).put(handlers::admin_update_order).delete(handlers::admin_delete_order))
        .route("/api/v1/admin/analytics", get(handlers::admin_analytics))
        .route("/api/v1/admin/audit-logs", get(handlers::admin_list_audit_logs))
        .route("/api/v1/admin/2fa/setup", post(handlers::admin_2fa_setup))
        .route("/api/v1/admin/2fa/verify", post(handlers::admin_2fa_verify))
        .layer(axum::middleware::from_fn(crate::middleware::rate_limit::strict_rate_limit));

    // Security Headers layer
    let security_headers = ServiceBuilder::new()
        .layer(SetResponseHeaderLayer::overriding(
            X_CONTENT_TYPE_OPTIONS,
            HeaderValue::from_static("nosniff"),
        ))
        .layer(SetResponseHeaderLayer::overriding(
            HeaderName::from_static("x-frame-options"),
            HeaderValue::from_static("DENY"),
        ));

    // Build router with GLOBAL rate limiting (100 req/min/IP)
    let app = Router::new()
        // Public routes
        .route("/api/v1/products", get(handlers::list_products))
        .route("/api/v1/products/:id", get(handlers::get_product))
        .route("/api/v1/notifications/stock", post(handlers::subscribe_stock_notification))
        // Authenticated routes
        .route("/api/v1/profile", get(handlers::get_profile).put(handlers::update_profile))
        .route("/api/v1/orders", get(handlers::list_user_orders).post(handlers::create_order))
        .route("/api/v1/orders/:order_id", get(handlers::get_order))
        .route("/api/v1/orders/:order_id/confirm-transfer", post(handlers::confirm_transfer))
        .route("/api/v1/delivery", get(handlers::get_delivery_info).post(handlers::upsert_delivery_info))
        .route("/api/v1/wishlist", get(handlers::get_wishlist).post(handlers::add_to_wishlist))
        .route("/api/v1/wishlist/:product_id", delete(handlers::remove_from_wishlist))
        .route("/api/v1/notifications", get(handlers::get_app_notifications))
        .route("/api/v1/notifications/:id/read", put(handlers::mark_app_notification_read))
        // Health check
        .route("/health", get(|| async { "OK" }))
        // Merge sensitive routes (with strict rate limit)
        .merge(sensitive_routes)
        // Global rate limiting middleware (100 req/min/IP)
        .layer(axum::middleware::from_fn(crate::middleware::rate_limit::global_rate_limit))
        // CORS & Tracing & Security Headers
        .layer(cors)
        .layer(security_headers)
        .layer(TraceLayer::new_for_http())
        .with_state(app_state);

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
