use axum::{
    extract::{Path, State},
    Json,
};
use sqlx::PgPool;
use chrono::Utc;
use crate::{
    state::AppState,
    errors::AppError,
    middleware::auth::AuthUser,
    models::{Profile, Product, Order, AuditLog},
    schemas::{
        ApiResponse, UpdateStockRequest, UpdateOrderRequest, 
        Analytics, TopProduct, Verify2FaRequest
    },
    middleware::totp::{generate_totp_secret, verify_totp_code},
};

pub async fn log_admin_action(
    pool: &PgPool,
    admin_id: uuid::Uuid,
    action: &str,
    target_type: &str,
    target_id: &str,
    details: serde_json::Value,
) {
    if let Err(e) = sqlx::query(
        "INSERT INTO audit_logs (admin_id, action, target_type, target_id, details) VALUES ($1, $2, $3, $4, $5)"
    )
    .bind(admin_id)
    .bind(action)
    .bind(target_type)
    .bind(target_id)
    .bind(details)
    .execute(pool)
    .await {
        tracing::error!("Failed to write audit log: {:?}", e);
    }
}

pub async fn upload_to_supabase_storage(base64_data: &str, supabase_url: &str, service_key: &str) -> Option<String> {
    if base64_data.starts_with("http") {
        return Some(base64_data.to_string());
    }

    if base64_data.is_empty() {
        return Some(String::new());
    }

    let parts: Vec<&str> = base64_data.splitn(2, ',').collect();
    if parts.len() != 2 {
        return None;
    }

    let header = parts[0];
    let b64_content = parts[1];

    let content_type = if header.contains("image/jpeg") {
        "image/jpeg"
    } else if header.contains("image/png") {
        "image/png"
    } else if header.contains("image/webp") {
        "image/webp"
    } else {
        return None;
    };

    let extension = match content_type {
        "image/jpeg" => "jpg",
        "image/png" => "png",
        "image/webp" => "webp",
        _ => "jpg",
    };

    use base64::Engine;
    let decoded = base64::engine::general_purpose::STANDARD.decode(b64_content).ok()?;
    
    let bucket = "product-images";
    let filename = format!("{}.{}", uuid::Uuid::new_v4(), extension);

    let client = reqwest::Client::new();
    let upload_url = format!("{}/storage/v1/object/{}/{}", supabase_url, bucket, filename);

    let res = client.post(&upload_url)
        .header("Authorization", format!("Bearer {}", service_key))
        .header("Content-Type", content_type)
        .body(decoded)
        .send()
        .await
        .ok()?;

    if res.status().is_success() {
        Some(format!("{}/storage/v1/object/public/{}/{}", supabase_url, bucket, filename))
    } else {
        tracing::error!("Failed to upload image");
        None
    }
}

async fn verify_admin(state: &AppState, auth: &AuthUser, headers: &axum::http::HeaderMap, require_2fa: bool) -> Result<Profile, AppError> {
    let profile = sqlx::query_as::<_, Profile>("SELECT * FROM profiles WHERE id = $1")
        .bind(auth.user_id)
        .fetch_optional(&state.pool)
        .await?
        .ok_or(AppError::Forbidden("Only admins can perform this action".to_string()))?;

    if profile.role.as_deref() != Some("admin") {
        tracing::warn!("User {} is not admin (role={:?})", auth.user_id, profile.role);
        return Err(AppError::Forbidden("Only admins can perform this action".to_string()));
    }

    // 2FA check for sensitive actions
    if require_2fa && profile.totp_enabled == Some(true) {
        let code = headers.get("x-totp-code")
            .and_then(|v| v.to_str().ok())
            .unwrap_or("");
        
        let secret = profile.totp_secret.as_deref().unwrap_or("");
        let decrypted_secret = if !secret.is_empty() {
            let key = Ok::<String, std::env::VarError>(state.config.totp_encryption_key.clone())
                .map_err(|_| AppError::Internal("TOTP setup error".to_string()))?;
            crate::middleware::crypto::decrypt(secret, &key)
                .map_err(|_| AppError::Internal("TOTP setup error".to_string()))?
        } else {
            "".to_string()
        };
        
        if !verify_totp_code(&decrypted_secret, code) {
            tracing::warn!("2FA verification failed for user {}", auth.user_id);
            return Err(AppError::Unauthorized("Invalid 2FA code".to_string())); 
        }
    }

    Ok(profile)
}

/// PUT /api/v1/admin/stock/:id
pub async fn update_stock(
    State(state): State<AppState>,
    auth: AuthUser,
    headers: axum::http::HeaderMap,
    Path(id): Path<i32>,
    Json(req): Json<UpdateStockRequest>,
) -> Result<Json<ApiResponse<Product>>, AppError> {
    let _profile = verify_admin(&state, &auth, &headers, false).await?;

    let product = sqlx::query_as::<_, Product>(
        "UPDATE products SET stock = $1 WHERE id = $2 RETURNING *"
    )
    .bind(req.stock)
    .bind(id)
    .fetch_optional(&state.pool)
    .await?
    .ok_or(AppError::NotFound("Product not found".to_string()))?;

    log_admin_action(&state.pool, auth.user_id, "update_stock", "product", &id.to_string(), serde_json::json!({"new_stock": req.stock})).await;

    Ok(Json(ApiResponse::success(product)))
}

/// POST /api/v1/admin/products
pub async fn admin_create_product(
    State(state): State<AppState>,
    auth: AuthUser,
    headers: axum::http::HeaderMap,
    Json(req): Json<serde_json::Value>,
) -> Result<Json<ApiResponse<Product>>, AppError> {
    let _profile = verify_admin(&state, &auth, &headers, true).await?;

    let name = req.get("name").and_then(|v| v.as_str()).unwrap_or("");
    let category = req.get("category").and_then(|v| v.as_str()).unwrap_or("accessory");
    let price: f64 = req.get("price").and_then(|v| v.as_f64()).unwrap_or(0.0);
    let image = req.get("image").and_then(|v| v.as_str()).unwrap_or("");
    
    let final_image_url = if !image.is_empty() {
        upload_to_supabase_storage(image, &state.config.supabase_url, &state.config.supabase_service_key).await.unwrap_or_else(|| image.to_string())
    } else {
        "".to_string()
    };

    let stock: i32 = req.get("stock").and_then(|v| v.as_i64()).unwrap_or(0) as i32;
    let description = req.get("description").and_then(|v| v.as_str()).unwrap_or("");
    let additional_info = req.get("additional_info").and_then(|v| v.as_str()).unwrap_or("");

    let product = sqlx::query_as::<_, Product>(
        "INSERT INTO products (name, category, price, image, stock, description, additional_info)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         RETURNING *"
    )
    .bind(name)
    .bind(category)
    .bind(rust_decimal::Decimal::try_from(price).unwrap_or_default())
    .bind(final_image_url)
    .bind(stock)
    .bind(description)
    .bind(additional_info)
    .fetch_one(&state.pool)
    .await?;

    log_admin_action(&state.pool, auth.user_id, "create_product", "product", &product.id.to_string(), serde_json::json!({"name": name})).await;

    Ok(Json(ApiResponse::success(product)))
}

/// PUT /api/v1/admin/products/:id
pub async fn admin_update_product(
    State(state): State<AppState>,
    auth: AuthUser,
    headers: axum::http::HeaderMap,
    Path(id): Path<i32>,
    Json(req): Json<serde_json::Value>,
) -> Result<Json<ApiResponse<Product>>, AppError> {
    let _profile = verify_admin(&state, &auth, &headers, true).await?;

    if let Some(name) = req.get("name").and_then(|v| v.as_str()) {
        sqlx::query("UPDATE products SET name = $1 WHERE id = $2").bind(name).bind(id).execute(&state.pool).await?;
    }
    if let Some(category) = req.get("category").and_then(|v| v.as_str()) {
        sqlx::query("UPDATE products SET category = $1 WHERE id = $2").bind(category).bind(id).execute(&state.pool).await?;
    }
    if let Some(price) = req.get("price").and_then(|v| v.as_f64()) {
        sqlx::query("UPDATE products SET price = $1 WHERE id = $2").bind(rust_decimal::Decimal::try_from(price).unwrap_or_default()).bind(id).execute(&state.pool).await?;
    }
    if let Some(image) = req.get("image").and_then(|v| v.as_str()) {
        let final_image_url = if !image.is_empty() {
            upload_to_supabase_storage(image, &state.config.supabase_url, &state.config.supabase_service_key).await.unwrap_or_else(|| image.to_string())
        } else {
            "".to_string()
        };
        sqlx::query("UPDATE products SET image = $1 WHERE id = $2").bind(final_image_url).bind(id).execute(&state.pool).await?;
    }
    if let Some(stock) = req.get("stock").and_then(|v| v.as_i64()) {
        sqlx::query("UPDATE products SET stock = $1 WHERE id = $2").bind(stock as i32).bind(id).execute(&state.pool).await?;
    }
    if let Some(desc) = req.get("description").and_then(|v| v.as_str()) {
        sqlx::query("UPDATE products SET description = $1 WHERE id = $2").bind(desc).bind(id).execute(&state.pool).await?;
    }
    if let Some(add_info) = req.get("additional_info").and_then(|v| v.as_str()) {
        sqlx::query("UPDATE products SET additional_info = $1 WHERE id = $2").bind(add_info).bind(id).execute(&state.pool).await?;
    }

    let product = sqlx::query_as::<_, Product>("SELECT * FROM products WHERE id = $1")
        .bind(id)
        .fetch_optional(&state.pool)
        .await?
        .ok_or(AppError::NotFound("Product not found".to_string()))?;

    log_admin_action(&state.pool, auth.user_id, "update_product", "product", &id.to_string(), serde_json::json!({"updates": "partial_update"})).await;

    Ok(Json(ApiResponse::success(product)))
}

/// DELETE /api/v1/admin/products/:id
pub async fn admin_delete_product(
    State(state): State<AppState>,
    auth: AuthUser,
    headers: axum::http::HeaderMap,
    Path(id): Path<i32>,
) -> Result<Json<ApiResponse<bool>>, AppError> {
    let _profile = verify_admin(&state, &auth, &headers, true).await?;

    sqlx::query("DELETE FROM products WHERE id = $1")
        .bind(id)
        .execute(&state.pool)
        .await?;

    log_admin_action(&state.pool, auth.user_id, "delete_product", "product", &id.to_string(), serde_json::json!({})).await;

    Ok(Json(ApiResponse::success(true)))
}

/// GET /api/v1/admin/orders
pub async fn admin_list_orders(
    State(state): State<AppState>,
    auth: AuthUser,
    headers: axum::http::HeaderMap,
) -> Result<Json<ApiResponse<Vec<Order>>>, AppError> {
    let _profile = verify_admin(&state, &auth, &headers, false).await?;

    let orders = sqlx::query_as::<_, Order>(
        "SELECT * FROM orders ORDER BY created_at DESC"
    )
    .fetch_all(&state.pool)
    .await?;

    Ok(Json(ApiResponse::success(orders)))
}

/// PUT /api/v1/admin/orders/:order_id
pub async fn admin_update_order(
    State(state): State<AppState>,
    auth: AuthUser,
    headers: axum::http::HeaderMap,
    Path(order_id): Path<String>,
    Json(req): Json<UpdateOrderRequest>,
) -> Result<Json<ApiResponse<Order>>, AppError> {
    let _profile = verify_admin(&state, &auth, &headers, true).await?;

    if let Some(status) = &req.status {
        sqlx::query("UPDATE orders SET status = $1 WHERE order_id = $2")
            .bind(status)
            .bind(&order_id)
            .execute(&state.pool)
            .await?;
    }

    if let Some(tracking) = &req.tracking_number {
        sqlx::query("UPDATE orders SET tracking_number = $1 WHERE order_id = $2")
            .bind(tracking)
            .bind(&order_id)
            .execute(&state.pool)
            .await?;
    }

    let order = sqlx::query_as::<_, Order>("SELECT * FROM orders WHERE order_id = $1")
        .bind(&order_id)
        .fetch_optional(&state.pool)
        .await?
        .ok_or(AppError::NotFound("Order not found".to_string()))?;

    log_admin_action(&state.pool, auth.user_id, "update_order", "order", &order_id, serde_json::json!({"status": req.status, "tracking": req.tracking_number})).await;

    Ok(Json(ApiResponse::success(order)))
}

/// GET /api/v1/admin/analytics
pub async fn admin_analytics(
    State(state): State<AppState>,
    auth: AuthUser,
    headers: axum::http::HeaderMap,
) -> Result<Json<ApiResponse<Analytics>>, AppError> {
    let _profile = verify_admin(&state, &auth, &headers, false).await?;

    let today = Utc::now().format("%Y-%m-%d").to_string();
    let month = Utc::now().format("%Y-%m").to_string();

    let total: (i64, rust_decimal::Decimal) = sqlx::query_as(
        "SELECT COUNT(*)::bigint, COALESCE(SUM(total), 0) FROM orders"
    )
    .fetch_one(&state.pool)
    .await?;

    let today_stats: (i64, rust_decimal::Decimal) = sqlx::query_as(
        "SELECT COUNT(*)::bigint, COALESCE(SUM(total), 0) FROM orders WHERE created_at::date = $1::date"
    )
    .bind(&today)
    .fetch_one(&state.pool)
    .await?;

    let month_stats: (i64, rust_decimal::Decimal) = sqlx::query_as(
        "SELECT COUNT(*)::bigint, COALESCE(SUM(total), 0) FROM orders WHERE to_char(created_at, 'YYYY-MM') = $1"
    )
    .bind(&month)
    .fetch_one(&state.pool)
    .await?;

    let top_products: Vec<TopProduct> = sqlx::query_as::<_, (String, i64, rust_decimal::Decimal)>(
        "SELECT product_name, SUM(quantity)::bigint as qty, SUM(subtotal) as revenue
         FROM order_items
         GROUP BY product_name
         ORDER BY qty DESC
         LIMIT 5"
    )
    .fetch_all(&state.pool)
    .await?
    .into_iter()
    .map(|(name, qty, revenue)| TopProduct { name, qty, revenue })
    .collect();

    Ok(Json(ApiResponse::success(Analytics {
        total_revenue: total.1,
        today_revenue: today_stats.1,
        month_revenue: month_stats.1,
        total_orders: total.0,
        today_orders: today_stats.0,
        month_orders: month_stats.0,
        top_products,
    })))
}

/// GET /api/v1/admin/audit-logs
pub async fn admin_list_audit_logs(
    State(state): State<AppState>,
    auth: AuthUser,
    headers: axum::http::HeaderMap,
) -> Result<Json<ApiResponse<Vec<AuditLog>>>, AppError> {
    let _profile = verify_admin(&state, &auth, &headers, false).await?;

    let logs = sqlx::query_as::<_, AuditLog>(
        "SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 50"
    )
    .fetch_all(&state.pool)
    .await?;

    Ok(Json(ApiResponse::success(logs)))
}

/// POST /api/v1/admin/2fa/setup
pub async fn admin_2fa_setup(
    State(state): State<AppState>,
    auth: AuthUser,
    headers: axum::http::HeaderMap,
) -> Result<Json<ApiResponse<serde_json::Value>>, AppError> {
    let profile = sqlx::query_as::<_, Profile>("SELECT * FROM profiles WHERE id = $1")
        .bind(auth.user_id)
        .fetch_optional(&state.pool)
        .await?
        .ok_or(AppError::Forbidden("Only admins allowed".to_string()))?;

    if profile.role.as_deref() != Some("admin") {
        return Err(AppError::Forbidden("Only admins allowed".to_string()));
    }

    if profile.totp_enabled == Some(true) {
        let code = headers.get("x-totp-code")
            .and_then(|v| v.to_str().ok())
            .unwrap_or("");
        
        let secret = profile.totp_secret.as_deref().unwrap_or("");
        let decrypted_secret = if !secret.is_empty() {
            let key = Ok::<String, std::env::VarError>(state.config.totp_encryption_key.clone())
                .map_err(|_| AppError::Internal("Encryption key error".to_string()))?;
            crate::middleware::crypto::decrypt(secret, &key).map_err(|_| {
                AppError::Internal("Encryption key error".to_string())
            })?
        } else {
            "".to_string()
        };
        
        if code.is_empty() || !verify_totp_code(&decrypted_secret, code) {
            return Err(AppError::Unauthorized("Invalid 2FA code".to_string()));
        }
    }

    let email = profile.email.unwrap_or_else(|| "admin@siwabeetle".to_string());
    
    let (secret, qr_base64) = generate_totp_secret(&email).map_err(|_| {
        AppError::Internal("Failed to generate TOTP secret".to_string())
    })?;

    let key = state.config.totp_encryption_key.clone();
    let encrypted_secret = crate::middleware::crypto::encrypt(&secret, &key).map_err(|_| {
        AppError::Internal("Failed to encrypt secret".to_string())
    })?;

    sqlx::query("UPDATE profiles SET totp_secret = $1, totp_enabled = false WHERE id = $2")
        .bind(&encrypted_secret)
        .bind(auth.user_id)
        .execute(&state.pool)
        .await?;

    log_admin_action(&state.pool, auth.user_id, "2fa_re_setup", "admin", &auth.user_id.to_string(), serde_json::json!({})).await;

    Ok(Json(ApiResponse::success(serde_json::json!({
        "qr_base64": qr_base64,
        "secret": secret
    }))))
}

/// POST /api/v1/admin/2fa/verify
pub async fn admin_2fa_verify(
    State(state): State<AppState>,
    auth: AuthUser,
    _headers: axum::http::HeaderMap,
    Json(req): Json<Verify2FaRequest>,
) -> Result<Json<ApiResponse<bool>>, AppError> {
    let profile = sqlx::query_as::<_, Profile>("SELECT * FROM profiles WHERE id = $1")
        .bind(auth.user_id)
        .fetch_optional(&state.pool)
        .await?
        .ok_or(AppError::Forbidden("Only admins allowed".to_string()))?;

    if profile.role.as_deref() != Some("admin") {
        return Err(AppError::Forbidden("Only admins allowed".to_string()));
    }

    let secret = profile.totp_secret.as_deref().unwrap_or("");
    if secret.is_empty() {
        return Err(AppError::BadRequest("2FA not configured".to_string()));
    }

    let decrypted_secret = {
        let key = Ok::<String, std::env::VarError>(state.config.totp_encryption_key.clone())
            .map_err(|_| AppError::Internal("Encryption key error".to_string()))?;
        crate::middleware::crypto::decrypt(secret, &key).map_err(|_| {
            AppError::Internal("Encryption key error".to_string())
        })?
    };

    if verify_totp_code(&decrypted_secret, &req.code) {
        sqlx::query("UPDATE profiles SET totp_enabled = true WHERE id = $1")
            .bind(auth.user_id)
            .execute(&state.pool)
            .await?;
            
        log_admin_action(&state.pool, auth.user_id, "2fa_enabled", "admin", &auth.user_id.to_string(), serde_json::json!({})).await;
        Ok(Json(ApiResponse::success(true)))
    } else {
        Err(AppError::Unauthorized("Invalid 2FA code".to_string()))
    }
}
