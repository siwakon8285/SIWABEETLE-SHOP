use axum::http::{header::X_CONTENT_TYPE_OPTIONS, HeaderName, HeaderValue, Method};
use axum::{
    routing::{delete, get, post, put},
    Router,
};
use tower::ServiceBuilder;
use tower_http::cors::{AllowOrigin, CorsLayer};
use tower_http::set_header::SetResponseHeaderLayer;
use tower_http::trace::TraceLayer;

use crate::infrastructure::http::handlers;
use crate::state::AppState;

pub fn build_router(app_state: AppState) -> Router {
    let origins: Vec<HeaderValue> = app_state
        .config
        .allowed_origins
        .split(',')
        .filter_map(|s| {
            let trimmed = s.trim();
            if trimmed.is_empty() {
                return None;
            }
            trimmed.parse::<HeaderValue>().ok()
        })
        .collect();
    let exact_origins = origins.clone();

    let cors = CorsLayer::new()
        .allow_origin(AllowOrigin::predicate(move |origin, _request_head| {
            exact_origins.iter().any(|allowed| allowed == origin)
                || match origin.to_str() {
                    Ok(origin) => is_allowed_vercel_preview_origin(origin),
                    Err(_) => false,
                }
        }))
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
            HeaderName::from_static("x-idempotency-key"),
            HeaderName::from_static("x-totp-code"),
        ]);

    // Sensitive routes with STRICT rate limiting (20 req/min/IP)
    let sensitive_routes = Router::new()
        .route(
            "/api/v1/payment/promptpay",
            post(handlers::generate_promptpay),
        )
        .route("/api/v1/admin/stock/:id", put(handlers::update_stock))
        .route(
            "/api/v1/admin/products",
            post(handlers::admin_create_product),
        )
        .route(
            "/api/v1/admin/products/:id",
            put(handlers::admin_update_product).delete(handlers::admin_delete_product),
        )
        .route("/api/v1/admin/orders", get(handlers::admin_list_orders))
        .route(
            "/api/v1/admin/orders/:id",
            get(handlers::admin_get_order)
                .put(handlers::admin_update_order)
                .delete(handlers::admin_delete_order),
        )
        .route(
            "/api/v1/admin/orders/:id/payment-review",
            put(handlers::admin_review_payment_slip),
        )
        .route("/api/v1/admin/analytics", get(handlers::admin_analytics))
        .route(
            "/api/v1/admin/maintenance",
            get(handlers::admin_maintenance_snapshot),
        )
        .route(
            "/api/v1/admin/maintenance/cache/invalidate",
            post(handlers::admin_invalidate_maintenance_cache),
        )
        .route(
            "/api/v1/admin/audit-logs",
            get(handlers::admin_list_audit_logs),
        )
        .route("/api/v1/admin/2fa/setup", post(handlers::admin_2fa_setup))
        .route("/api/v1/admin/2fa/verify", post(handlers::admin_2fa_verify))
        .route("/api/v1/admin/2fa/check", post(handlers::admin_2fa_check))
        .route("/api/v1/admin/2fa/logout", post(handlers::admin_2fa_logout))
        .layer(axum::middleware::from_fn_with_state(
            app_state.clone(),
            crate::infrastructure::http::middleware::rate_limit::strict_rate_limit,
        ));

    // Security Headers layer
    let security_headers = ServiceBuilder::new()
        .layer(SetResponseHeaderLayer::overriding(
            HeaderName::from_static("strict-transport-security"),
            HeaderValue::from_static("max-age=31536000; includeSubDomains"),
        ))
        .layer(SetResponseHeaderLayer::overriding(
            HeaderName::from_static("content-security-policy"),
            HeaderValue::from_static("default-src 'self'"),
        ))
        .layer(SetResponseHeaderLayer::overriding(
            X_CONTENT_TYPE_OPTIONS,
            HeaderValue::from_static("nosniff"),
        ))
        .layer(SetResponseHeaderLayer::overriding(
            HeaderName::from_static("x-frame-options"),
            HeaderValue::from_static("DENY"),
        ))
        .layer(SetResponseHeaderLayer::overriding(
            HeaderName::from_static("referrer-policy"),
            HeaderValue::from_static("strict-origin-when-cross-origin"),
        ));

    // Build router with GLOBAL rate limiting (100 req/min/IP)
    Router::new()
        // Public routes
        .route("/api/v1/products", get(handlers::list_products))
        .route("/api/v1/products/:id", get(handlers::get_product))
        .route(
            "/api/v1/notifications/stock",
            post(handlers::subscribe_stock_notification),
        )
        // Authenticated routes
        .route(
            "/api/v1/profile",
            get(handlers::get_profile).put(handlers::update_profile),
        )
        .route(
            "/api/v1/orders",
            get(handlers::list_user_orders).post(handlers::create_order),
        )
        .route("/api/v1/orders/:order_id", get(handlers::get_order))
        .route(
            "/api/v1/orders/:order_id/confirm-transfer",
            post(handlers::confirm_transfer),
        )
        .route(
            "/api/v1/orders/:order_id/payment-slip",
            post(handlers::submit_payment_slip),
        )
        .route(
            "/api/v1/delivery",
            get(handlers::get_delivery_info).post(handlers::upsert_delivery_info),
        )
        .route(
            "/api/v1/delivery/addresses",
            get(handlers::list_delivery_addresses),
        )
        .route(
            "/api/v1/delivery/addresses/:id/default",
            put(handlers::set_default_delivery_address),
        )
        .route(
            "/api/v1/delivery/addresses/:id",
            delete(handlers::delete_delivery_address),
        )
        .route(
            "/api/v1/wishlist",
            get(handlers::get_wishlist).post(handlers::add_to_wishlist),
        )
        .route(
            "/api/v1/wishlist/:product_id",
            delete(handlers::remove_from_wishlist),
        )
        .route(
            "/api/v1/notifications",
            get(handlers::get_app_notifications),
        )
        .route(
            "/api/v1/notifications/:id/read",
            put(handlers::mark_app_notification_read),
        )
        .route(
            "/api/v1/notifications/read-all",
            put(handlers::mark_all_app_notifications_read),
        )
        // Health check
        .route("/health", get(|| async { "OK" }))
        .route("/ready", get(handlers::readiness))
        // Merge sensitive routes (with strict rate limit)
        .merge(sensitive_routes)
        // Global rate limiting middleware (100 req/min/IP)
        .layer(axum::middleware::from_fn_with_state(
            app_state.clone(),
            crate::infrastructure::http::middleware::rate_limit::global_rate_limit,
        ))
        // CORS & Tracing & Security Headers
        .layer(cors)
        .layer(security_headers)
        .layer(TraceLayer::new_for_http())
        .with_state(app_state)
}

fn is_allowed_vercel_preview_origin(origin: &str) -> bool {
    let Some(host) = origin.strip_prefix("https://") else {
        return false;
    };

    host.starts_with("siwabeetle-shop-") && host.ends_with("-siwakon8285s-projects.vercel.app")
}

#[cfg(test)]
mod tests {
    use super::is_allowed_vercel_preview_origin;

    #[test]
    fn allows_siwabeetle_vercel_preview_origin() {
        assert!(is_allowed_vercel_preview_origin(
            "https://siwabeetle-shop-ldjpsud0y-siwakon8285s-projects.vercel.app"
        ));
    }

    #[test]
    fn rejects_other_vercel_projects() {
        assert!(!is_allowed_vercel_preview_origin(
            "https://other-shop-ldjpsud0y-siwakon8285s-projects.vercel.app"
        ));
        assert!(!is_allowed_vercel_preview_origin(
            "https://siwabeetle-shop-ldjpsud0y-attacker-projects.vercel.app"
        ));
    }

    #[test]
    fn rejects_non_https_origin() {
        assert!(!is_allowed_vercel_preview_origin(
            "http://siwabeetle-shop-ldjpsud0y-siwakon8285s-projects.vercel.app"
        ));
    }
}
