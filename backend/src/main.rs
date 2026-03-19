mod models;
mod middleware;
mod routes;
mod utils;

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

    // Database connection
    let database_url = std::env::var("DATABASE_URL")
        .expect("DATABASE_URL must be set");

    let pool = PgPoolOptions::new()
        .max_connections(10)
        .connect(&database_url)
        .await
        .expect("Failed to connect to database");

    tracing::info!("Connected to database");

    // CORS configuration — restricted to allowed origins only
    let allowed_origins_str = std::env::var("ALLOWED_ORIGINS")
        .unwrap_or_else(|_| "http://localhost:3000".to_string());

    let origins: Vec<HeaderValue> = allowed_origins_str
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
        .route("/api/payment/promptpay", post(routes::generate_promptpay))
        .route("/api/admin/stock/:id", put(routes::update_stock))
        .route("/api/admin/products", post(routes::admin_create_product))
        .route("/api/admin/products/:id", put(routes::admin_update_product).delete(routes::admin_delete_product))
        .route("/api/admin/orders", get(routes::admin_list_orders))
        .route("/api/admin/orders/:order_id", put(routes::admin_update_order))
        .route("/api/admin/analytics", get(routes::admin_analytics))
        .route("/api/admin/audit-logs", get(routes::admin_list_audit_logs))
        .route("/api/admin/2fa/setup", post(routes::admin_2fa_setup))
        .route("/api/admin/2fa/verify", post(routes::admin_2fa_verify))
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
        .route("/api/products", get(routes::list_products))
        .route("/api/products/:id", get(routes::get_product))
        .route("/api/notifications/stock", post(routes::subscribe_stock_notification))
        // Authenticated routes
        .route("/api/profile", get(routes::get_profile).put(routes::update_profile))
        .route("/api/orders", get(routes::list_user_orders).post(routes::create_order))
        .route("/api/orders/:order_id", get(routes::get_order))
        .route("/api/delivery", get(routes::get_delivery_info).post(routes::upsert_delivery_info))
        .route("/api/wishlist", get(routes::get_wishlist).post(routes::add_to_wishlist))
        .route("/api/wishlist/:product_id", delete(routes::remove_from_wishlist))
        // Webhooks (no rate limit — Omise needs reliable delivery)
        .route("/api/webhooks/omise", post(routes::omise_webhook))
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
        .with_state(pool);

    // Start server
    let host = std::env::var("HOST").unwrap_or_else(|_| "0.0.0.0".to_string());
    let port: u16 = std::env::var("PORT")
        .unwrap_or_else(|_| "8080".to_string())
        .parse()
        .expect("PORT must be a number");

    let addr = SocketAddr::new(host.parse().unwrap(), port);
    tracing::info!("🚀 Siwabeetle API running at http://{}", addr);
    tracing::info!("🛡️ Rate limiting active: Global=100/min, Sensitive=20/min per IP");

    let listener = tokio::net::TcpListener::bind(addr).await.unwrap();
    axum::serve(
        listener,
        app.into_make_service_with_connect_info::<SocketAddr>(),
    )
    .await
    .unwrap();
}
