mod models;
mod auth;
mod totp;
mod routes;

use axum::{
    routing::{get, post, put, delete},
    Router,
};
use sqlx::postgres::PgPoolOptions;
use tower_http::cors::{CorsLayer, Any};
use tower_http::trace::TraceLayer;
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

    // CORS configuration
    let frontend_url = std::env::var("FRONTEND_URL")
        .unwrap_or_else(|_| "http://localhost:3000".to_string());

    let cors = CorsLayer::new()
        .allow_origin(frontend_url.parse::<axum::http::HeaderValue>().unwrap())
        .allow_methods(Any)
        .allow_headers(Any);

    // Rate limiting configuration bypassed (Relying on Supabase Auth rate limits for login, and simple Next.js UI throttles for checkout for now)

    // Build router
    let app = Router::new()
        // Public routes
        .route("/api/products", get(routes::list_products))
        .route("/api/products/{id}", get(routes::get_product))
        .route("/api/notifications/stock", post(routes::subscribe_stock_notification))
        // Authenticated routes
        .route("/api/profile", get(routes::get_profile).put(routes::update_profile))
        .route("/api/orders", get(routes::list_user_orders).post(routes::create_order))
        .route("/api/orders/{order_id}", get(routes::get_order))
        .route("/api/delivery", get(routes::get_delivery_info).post(routes::upsert_delivery_info))
        .route("/api/wishlist", get(routes::get_wishlist).post(routes::add_to_wishlist))
        .route("/api/wishlist/{product_id}", delete(routes::remove_from_wishlist))
        .route("/api/payment/promptpay", post(routes::generate_promptpay))
        // Admin routes
        .route("/api/admin/stock/{id}", put(routes::update_stock))
        .route("/api/admin/products", post(routes::admin_create_product))
        .route("/api/admin/products/{id}", put(routes::admin_update_product).delete(routes::admin_delete_product))
        .route("/api/admin/orders", get(routes::admin_list_orders))
        .route("/api/admin/orders/{order_id}", put(routes::admin_update_order))
        .route("/api/admin/analytics", get(routes::admin_analytics))
        .route("/api/admin/audit-logs", get(routes::admin_list_audit_logs))
        .route("/api/admin/2fa/setup", post(routes::admin_2fa_setup))
        .route("/api/admin/2fa/verify", post(routes::admin_2fa_verify))
        // Webhooks
        .route("/api/webhooks/omise", post(routes::omise_webhook))
        // Health check
        .route("/health", get(|| async { "OK" }))
        // Middleware
        .layer(cors)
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

    let listener = tokio::net::TcpListener::bind(addr).await.unwrap();
    axum::serve(
        listener,
        app.into_make_service_with_connect_info::<SocketAddr>(),
    )
    .await
    .unwrap();
}
