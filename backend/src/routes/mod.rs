use axum::{
    extract::{Path, Query, State},
    http::StatusCode,
    Json,
};
use sqlx::PgPool;
use chrono::Utc;
use base64::Engine;

use crate::AppState;
use crate::middleware::auth::AuthUser;
use crate::models::*;
use crate::utils::totp::*;

// ==========================================
// UTILS
// ==========================================

async fn log_admin_action(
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

async fn upload_to_supabase_storage(base64_data: &str, supabase_url: &str, service_key: &str) -> Option<String> {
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
        // Return public URL
        Some(format!("{}/storage/v1/object/public/{}/{}", supabase_url, bucket, filename))
    } else {
        tracing::error!("Failed to upload image: {:?}", res.text().await);
        None
    }
}

// ==========================================
// PRODUCT ROUTES
// ==========================================

/// GET /api/products?category=adult
pub async fn list_products(
    State(state): State<AppState>,
    Query(params): Query<ProductQuery>,
) -> Result<Json<ApiResponse<Vec<Product>>>, StatusCode> {
    let products = if let Some(cat) = &params.category {
        if cat == "all" {
            sqlx::query_as::<_, Product>("SELECT * FROM products ORDER BY id")
                .fetch_all(&state.pool)
                .await
        } else {
            sqlx::query_as::<_, Product>("SELECT * FROM products WHERE category = $1 ORDER BY id")
                .bind(cat)
                .fetch_all(&state.pool)
                .await
        }
    } else {
        sqlx::query_as::<_, Product>("SELECT * FROM products ORDER BY id")
            .fetch_all(&state.pool)
            .await
    };

    match products {
        Ok(data) => Ok(Json(ApiResponse::success(data))),
        Err(e) => {
            tracing::error!("Error fetching products: {:?}", e);
            Err(StatusCode::INTERNAL_SERVER_ERROR)
        }
    }
}

/// GET /api/products/:id
pub async fn get_product(
    State(state): State<AppState>,
    Path(id): Path<i32>,
) -> Result<Json<ApiResponse<Product>>, StatusCode> {
    let product = sqlx::query_as::<_, Product>("SELECT * FROM products WHERE id = $1")
        .bind(id)
        .fetch_optional(&state.pool)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    match product {
        Some(p) => Ok(Json(ApiResponse::success(p))),
        None => Err(StatusCode::NOT_FOUND),
    }
}

// ==========================================
// ORDER ROUTES
// ==========================================

/// POST /api/orders
pub async fn create_order(
    State(state): State<AppState>,
    auth: AuthUser,
    Json(req): Json<CreateOrderRequest>,
) -> Result<Json<ApiResponse<Order>>, StatusCode> {
    // Generate order ID: use UUID to prevent guessing order ID
    let order_id_str = uuid::Uuid::new_v4().to_string();

    // Calculate totals
    let subtotal: rust_decimal::Decimal = req.items.iter()
        .map(|i| i.price * rust_decimal::Decimal::from(i.quantity))
        .sum();
    let shipping = rust_decimal::Decimal::from(100);
    let total = subtotal + shipping;

    // Start transaction
    let mut tx = state.pool.begin().await.map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    // Insert order
    let order = sqlx::query_as::<_, Order>(
        "INSERT INTO orders (order_id, user_id, subtotal, shipping, total, status, note)
         VALUES ($1, $2, $3, $4, $5, 'pending_payment', $6)
         RETURNING *"
    )
    .bind(&order_id_str)
    .bind(auth.user_id)
    .bind(subtotal)
    .bind(shipping)
    .bind(total)
    .bind(&req.note)
    .fetch_one(&mut *tx)
    .await
    .map_err(|e| {
        tracing::error!("Error creating order: {:?}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    // Insert order items and reduce stock
    for item in &req.items {
        let item_subtotal = item.price * rust_decimal::Decimal::from(item.quantity);

        sqlx::query(
            "INSERT INTO order_items (order_id, product_id, product_name, price, quantity, subtotal)
             VALUES ($1, $2, $3, $4, $5, $6)"
        )
        .bind(order.id)
        .bind(item.product_id)
        .bind(&item.product_name)
        .bind(item.price)
        .bind(item.quantity)
        .bind(item_subtotal)
        .execute(&mut *tx)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

        // Reduce stock
        let result = sqlx::query("UPDATE products SET stock = stock - $1 WHERE id = $2 AND stock >= $1")
            .bind(item.quantity)
            .bind(item.product_id)
            .execute(&mut *tx)
            .await
            .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
            
        if result.rows_affected() == 0 {
            // Stock insufficient or product not found
            tracing::warn!("Insufficient stock for product id {}", item.product_id);
            tx.rollback().await.ok();
            return Err(StatusCode::BAD_REQUEST);
        }
    }

    tx.commit().await.map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(ApiResponse::success(order)))
}

/// GET /api/orders
pub async fn list_user_orders(
    State(state): State<AppState>,
    auth: AuthUser,
) -> Result<Json<ApiResponse<Vec<Order>>>, StatusCode> {
    let orders = sqlx::query_as::<_, Order>(
        "SELECT * FROM orders WHERE user_id = $1 ORDER BY created_at DESC LIMIT 20"
    )
    .bind(auth.user_id)
    .fetch_all(&state.pool)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(ApiResponse::success(orders)))
}

/// GET /api/orders/:order_id
pub async fn get_order(
    State(state): State<AppState>,
    auth: AuthUser,
    Path(order_id): Path<String>,
) -> Result<Json<ApiResponse<OrderWithItems>>, StatusCode> {
    let order = sqlx::query_as::<_, Order>(
        "SELECT * FROM orders WHERE order_id = $1 AND user_id = $2"
    )
    .bind(&order_id)
    .bind(auth.user_id)
    .fetch_optional(&state.pool)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    let items = sqlx::query_as::<_, OrderItem>(
        "SELECT * FROM order_items WHERE order_id = $1"
    )
    .bind(order.id)
    .fetch_all(&state.pool)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(ApiResponse::success(OrderWithItems { order, items })))
}

// ==========================================
// DELIVERY INFO ROUTES
// ==========================================

/// GET /api/delivery
pub async fn get_delivery_info(
    State(state): State<AppState>,
    auth: AuthUser,
) -> Result<Json<ApiResponse<Option<DeliveryInfo>>>, StatusCode> {
    let info = sqlx::query_as::<_, DeliveryInfo>(
        "SELECT * FROM delivery_info WHERE user_id = $1"
    )
    .bind(auth.user_id)
    .fetch_optional(&state.pool)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(ApiResponse::success(info)))
}

/// POST /api/delivery
pub async fn upsert_delivery_info(
    State(state): State<AppState>,
    auth: AuthUser,
    Json(req): Json<UpsertDeliveryRequest>,
) -> Result<Json<ApiResponse<DeliveryInfo>>, StatusCode> {
    let info = sqlx::query_as::<_, DeliveryInfo>(
        "INSERT INTO delivery_info (user_id, full_name, phone, address, note)
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (user_id)
         DO UPDATE SET full_name = $2, phone = $3, address = $4, note = $5, updated_at = NOW()
         RETURNING *"
    )
    .bind(auth.user_id)
    .bind(&req.full_name)
    .bind(&req.phone)
    .bind(&req.address)
    .bind(&req.note)
    .fetch_one(&state.pool)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(ApiResponse::success(info)))
}

// ==========================================
// WISHLIST ROUTES
// ==========================================

/// GET /api/wishlist
pub async fn get_wishlist(
    State(state): State<AppState>,
    auth: AuthUser,
) -> Result<Json<ApiResponse<Vec<WishlistItem>>>, StatusCode> {
    let items = sqlx::query_as::<_, WishlistItem>(
        "SELECT * FROM wishlist WHERE user_id = $1 ORDER BY created_at DESC"
    )
    .bind(auth.user_id)
    .fetch_all(&state.pool)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(ApiResponse::success(items)))
}

/// POST /api/wishlist
pub async fn add_to_wishlist(
    State(state): State<AppState>,
    auth: AuthUser,
    Json(req): Json<WishlistRequest>,
) -> Result<Json<ApiResponse<WishlistItem>>, StatusCode> {
    let item = sqlx::query_as::<_, WishlistItem>(
        "INSERT INTO wishlist (user_id, product_id)
         VALUES ($1, $2)
         ON CONFLICT (user_id, product_id) DO NOTHING
         RETURNING *"
    )
    .bind(auth.user_id)
    .bind(req.product_id)
    .fetch_optional(&state.pool)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    match item {
        Some(i) => Ok(Json(ApiResponse::success(i))),
        None => Err(StatusCode::CONFLICT),
    }
}

/// DELETE /api/wishlist/:product_id
pub async fn remove_from_wishlist(
    State(state): State<AppState>,
    auth: AuthUser,
    Path(product_id): Path<i32>,
) -> Result<Json<ApiResponse<bool>>, StatusCode> {
    sqlx::query("DELETE FROM wishlist WHERE user_id = $1 AND product_id = $2")
        .bind(auth.user_id)
        .bind(product_id)
        .execute(&state.pool)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(ApiResponse::success(true)))
}

// ==========================================
// STOCK NOTIFICATION ROUTES
// ==========================================

/// POST /api/notifications/stock
pub async fn subscribe_stock_notification(
    State(state): State<AppState>,
    Json(req): Json<StockNotificationRequest>,
) -> Result<Json<ApiResponse<bool>>, StatusCode> {
    sqlx::query(
        "INSERT INTO stock_notifications (email, product_id) VALUES ($1, $2)"
    )
    .bind(&req.email)
    .bind(req.product_id)
    .execute(&state.pool)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(ApiResponse::success(true)))
}

// ==========================================
// PROFILE ROUTES
// ==========================================

/// GET /api/profile
pub async fn get_profile(
    State(state): State<AppState>,
    auth: AuthUser,
) -> Result<Json<ApiResponse<Profile>>, StatusCode> {
    let profile = sqlx::query_as::<_, Profile>(
        "SELECT * FROM profiles WHERE id = $1"
    )
    .bind(auth.user_id)
    .fetch_optional(&state.pool)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    Ok(Json(ApiResponse::success(profile)))
}

/// PUT /api/profile
pub async fn update_profile(
    State(state): State<AppState>,
    auth: AuthUser,
    Json(req): Json<serde_json::Value>,
) -> Result<Json<ApiResponse<Profile>>, StatusCode> {
    // Only allow updating username and avatar
    let username = req.get("username").and_then(|v| v.as_str());
    let avatar = req.get("avatar").and_then(|v| v.as_str());

    if let Some(name) = username {
        sqlx::query("UPDATE profiles SET username = $1 WHERE id = $2")
            .bind(name)
            .bind(auth.user_id)
            .execute(&state.pool)
            .await
            .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    }

    if let Some(av) = avatar {
        sqlx::query("UPDATE profiles SET avatar = $1 WHERE id = $2")
            .bind(av)
            .bind(auth.user_id)
            .execute(&state.pool)
            .await
            .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    }

    let profile = sqlx::query_as::<_, Profile>("SELECT * FROM profiles WHERE id = $1")
        .bind(auth.user_id)
        .fetch_one(&state.pool)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(ApiResponse::success(profile)))
}

// ==========================================
// ADMIN UTILS
// ==========================================

async fn verify_admin(state: &AppState, auth: &AuthUser, headers: &axum::http::HeaderMap, require_2fa: bool) -> Result<Profile, StatusCode> {
    let profile = sqlx::query_as::<_, Profile>("SELECT * FROM profiles WHERE id = $1")
        .bind(auth.user_id)
        .fetch_optional(&state.pool)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
        .ok_or(StatusCode::FORBIDDEN)?;

    if profile.role.as_deref() != Some("admin") {
        tracing::warn!("User {} is not admin (role={:?})", auth.user_id, profile.role);
        return Err(StatusCode::FORBIDDEN);
    }

    // 2FA check for sensitive actions
    if require_2fa && profile.totp_enabled == Some(true) {
        let code = headers.get("x-totp-code")
            .and_then(|v| v.to_str().ok())
            .unwrap_or("");
        
        let secret = profile.totp_secret.as_deref().unwrap_or("");
        let decrypted_secret = if !secret.is_empty() {
            let key = Ok::<String, std::env::VarError>(state.config.totp_encryption_key.clone()).map_err(|_| {
                tracing::error!("TOTP_ENCRYPTION_KEY missing from environment");
                StatusCode::INTERNAL_SERVER_ERROR
            })?;
            crate::utils::crypto::decrypt(secret, &key).map_err(|e| {
                tracing::error!("Failed to decrypt totp_secret: {}", e);
                StatusCode::INTERNAL_SERVER_ERROR
            })?
        } else {
            "".to_string()
        };

        tracing::debug!("2FA check: totp_enabled=true, code_received='{}', secret_len={}", code, decrypted_secret.len());
        
        if !verify_totp_code(&decrypted_secret, code) {
            tracing::warn!("2FA verification failed for user {}, code='{}'", auth.user_id, code);
            return Err(StatusCode::UNAUTHORIZED); // 401 indicates 2FA needed or invalid
        }
        tracing::info!("2FA verification passed for user {}", auth.user_id);
    }

    Ok(profile)
}

// ==========================================
// ADMIN ROUTES
// ==========================================

/// PUT /api/admin/stock/:id
pub async fn update_stock(
    State(state): State<AppState>,
    auth: AuthUser,
    Path(id): Path<i32>,
    Json(req): Json<UpdateStockRequest>,
) -> Result<Json<ApiResponse<Product>>, StatusCode> {
    // Verify admin
    let profile = sqlx::query_as::<_, Profile>("SELECT * FROM profiles WHERE id = $1")
        .bind(auth.user_id)
        .fetch_optional(&state.pool)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
        .ok_or(StatusCode::FORBIDDEN)?;

    if profile.role.as_deref() != Some("admin") {
        return Err(StatusCode::FORBIDDEN);
    }

    let product = sqlx::query_as::<_, Product>(
        "UPDATE products SET stock = $1 WHERE id = $2 RETURNING *"
    )
    .bind(req.stock)
    .bind(id)
    .fetch_optional(&state.pool)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    log_admin_action(&state.pool, auth.user_id, "update_stock", "product", &id.to_string(), serde_json::json!({"new_stock": req.stock})).await;

    Ok(Json(ApiResponse::success(product)))
}

/// POST /api/admin/products
pub async fn admin_create_product(
    State(state): State<AppState>,
    auth: AuthUser,
    headers: axum::http::HeaderMap,
    Json(req): Json<serde_json::Value>,
) -> Result<Json<ApiResponse<Product>>, StatusCode> {
    
    let _profile = verify_admin(&state, &auth, &headers, true).await?;

    let name = req.get("name").and_then(|v| v.as_str()).unwrap_or("");
    let category = req.get("category").and_then(|v| v.as_str()).unwrap_or("accessory");
    let price: f64 = req.get("price").and_then(|v| v.as_f64()).unwrap_or(0.0);
    let image = req.get("image").and_then(|v| v.as_str()).unwrap_or("");
    
    // Process image upload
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
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    log_admin_action(&state.pool, auth.user_id, "create_product", "product", &product.id.to_string(), serde_json::json!({"name": name})).await;

    Ok(Json(ApiResponse::success(product)))
}

/// PUT /api/admin/products/:id
pub async fn admin_update_product(
    State(state): State<AppState>,
    auth: AuthUser,
    headers: axum::http::HeaderMap,
    Path(id): Path<i32>,
    Json(req): Json<serde_json::Value>,
) -> Result<Json<ApiResponse<Product>>, StatusCode> {
    
    let _profile = verify_admin(&state, &auth, &headers, true).await?;

    if let Some(name) = req.get("name").and_then(|v| v.as_str()) {
        sqlx::query("UPDATE products SET name = $1 WHERE id = $2").bind(name).bind(id).execute(&state.pool).await.ok();
    }
    if let Some(category) = req.get("category").and_then(|v| v.as_str()) {
        sqlx::query("UPDATE products SET category = $1 WHERE id = $2").bind(category).bind(id).execute(&state.pool).await.ok();
    }
    if let Some(price) = req.get("price").and_then(|v| v.as_f64()) {
        sqlx::query("UPDATE products SET price = $1 WHERE id = $2").bind(rust_decimal::Decimal::try_from(price).unwrap_or_default()).bind(id).execute(&state.pool).await.ok();
    }
    if let Some(image) = req.get("image").and_then(|v| v.as_str()) {
        let final_image_url = if !image.is_empty() {
            upload_to_supabase_storage(image, &state.config.supabase_url, &state.config.supabase_service_key).await.unwrap_or_else(|| image.to_string())
        } else {
            "".to_string()
        };
        sqlx::query("UPDATE products SET image = $1 WHERE id = $2").bind(final_image_url).bind(id).execute(&state.pool).await.ok();
    }
    if let Some(stock) = req.get("stock").and_then(|v| v.as_i64()) {
        sqlx::query("UPDATE products SET stock = $1 WHERE id = $2").bind(stock as i32).bind(id).execute(&state.pool).await.ok();
    }
    if let Some(desc) = req.get("description").and_then(|v| v.as_str()) {
        sqlx::query("UPDATE products SET description = $1 WHERE id = $2").bind(desc).bind(id).execute(&state.pool).await.ok();
    }
    if let Some(add_info) = req.get("additional_info").and_then(|v| v.as_str()) {
        sqlx::query("UPDATE products SET additional_info = $1 WHERE id = $2").bind(add_info).bind(id).execute(&state.pool).await.ok();
    }

    let product = sqlx::query_as::<_, Product>("SELECT * FROM products WHERE id = $1")
        .bind(id)
        .fetch_optional(&state.pool)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
        .ok_or(StatusCode::NOT_FOUND)?;

    log_admin_action(&state.pool, auth.user_id, "update_product", "product", &id.to_string(), serde_json::json!({"updates": "partial_update"})).await;

    Ok(Json(ApiResponse::success(product)))
}

/// DELETE /api/admin/products/:id
pub async fn admin_delete_product(
    State(state): State<AppState>,
    auth: AuthUser,
    headers: axum::http::HeaderMap,
    Path(id): Path<i32>,
) -> Result<Json<ApiResponse<bool>>, StatusCode> {

    let _profile = verify_admin(&state, &auth, &headers, true).await?;

    sqlx::query("DELETE FROM products WHERE id = $1")
        .bind(id)
        .execute(&state.pool)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    log_admin_action(&state.pool, auth.user_id, "delete_product", "product", &id.to_string(), serde_json::json!({})).await;

    Ok(Json(ApiResponse::success(true)))
}

/// GET /api/admin/orders
pub async fn admin_list_orders(
    State(state): State<AppState>,
    auth: AuthUser,
    headers: axum::http::HeaderMap,
) -> Result<Json<ApiResponse<Vec<Order>>>, StatusCode> {
    let _profile = verify_admin(&state, &auth, &headers, false).await?;

    let orders = sqlx::query_as::<_, Order>(
        "SELECT * FROM orders ORDER BY created_at DESC"
    )
    .fetch_all(&state.pool)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(ApiResponse::success(orders)))
}

/// PUT /api/admin/orders/:order_id
pub async fn admin_update_order(
    State(state): State<AppState>,
    auth: AuthUser,
    headers: axum::http::HeaderMap,
    Path(order_id): Path<String>,
    Json(req): Json<UpdateOrderRequest>,
) -> Result<Json<ApiResponse<Order>>, StatusCode> {
    let _profile = verify_admin(&state, &auth, &headers, true).await?;

    if let Some(status) = &req.status {
        sqlx::query("UPDATE orders SET status = $1 WHERE order_id = $2")
            .bind(status)
            .bind(&order_id)
            .execute(&state.pool)
            .await
            .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    }

    if let Some(tracking) = &req.tracking_number {
        sqlx::query("UPDATE orders SET tracking_number = $1 WHERE order_id = $2")
            .bind(tracking)
            .bind(&order_id)
            .execute(&state.pool)
            .await
            .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    }

    let order = sqlx::query_as::<_, Order>("SELECT * FROM orders WHERE order_id = $1")
        .bind(&order_id)
        .fetch_optional(&state.pool)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
        .ok_or(StatusCode::NOT_FOUND)?;

    log_admin_action(&state.pool, auth.user_id, "update_order", "order", &order_id, serde_json::json!({"status": req.status, "tracking": req.tracking_number})).await;

    Ok(Json(ApiResponse::success(order)))
}

/// GET /api/admin/analytics
pub async fn admin_analytics(
    State(state): State<AppState>,
    auth: AuthUser,
    headers: axum::http::HeaderMap,
) -> Result<Json<ApiResponse<Analytics>>, StatusCode> {

    let _profile = verify_admin(&state, &auth, &headers, false).await?;

    let today = Utc::now().format("%Y-%m-%d").to_string();
    let month = Utc::now().format("%Y-%m").to_string();

    // Total
    let total: (i64, rust_decimal::Decimal) = sqlx::query_as(
        "SELECT COUNT(*)::bigint, COALESCE(SUM(total), 0) FROM orders"
    )
    .fetch_one(&state.pool)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    // Today
    let today_stats: (i64, rust_decimal::Decimal) = sqlx::query_as(
        "SELECT COUNT(*)::bigint, COALESCE(SUM(total), 0) FROM orders WHERE created_at::date = $1::date"
    )
    .bind(&today)
    .fetch_one(&state.pool)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    // This month
    let month_stats: (i64, rust_decimal::Decimal) = sqlx::query_as(
        "SELECT COUNT(*)::bigint, COALESCE(SUM(total), 0) FROM orders WHERE to_char(created_at, 'YYYY-MM') = $1"
    )
    .bind(&month)
    .fetch_one(&state.pool)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    // Top products
    let top_products: Vec<TopProduct> = sqlx::query_as::<_, (String, i64, rust_decimal::Decimal)>(
        "SELECT product_name, SUM(quantity)::bigint as qty, SUM(subtotal) as revenue
         FROM order_items
         GROUP BY product_name
         ORDER BY qty DESC
         LIMIT 5"
    )
    .fetch_all(&state.pool)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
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

/// GET /api/admin/audit-logs
pub async fn admin_list_audit_logs(
    State(state): State<AppState>,
    auth: AuthUser,
    headers: axum::http::HeaderMap,
) -> Result<Json<ApiResponse<Vec<AuditLog>>>, StatusCode> {
    let _profile = verify_admin(&state, &auth, &headers, false).await?;

    let logs = sqlx::query_as::<_, AuditLog>(
        "SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 50"
    )
    .fetch_all(&state.pool)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(ApiResponse::success(logs)))
}

#[derive(serde::Deserialize)]
pub struct Verify2FaRequest {
    pub code: String,
}

/// POST /api/admin/2fa/setup
pub async fn admin_2fa_setup(
    State(state): State<AppState>,
    auth: AuthUser,
    headers: axum::http::HeaderMap,
) -> Result<Json<ApiResponse<serde_json::Value>>, StatusCode> {
    // Check if admin
    let profile = sqlx::query_as::<_, Profile>("SELECT * FROM profiles WHERE id = $1")
        .bind(auth.user_id)
        .fetch_optional(&state.pool)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
        .ok_or(StatusCode::FORBIDDEN)?;

    if profile.role.as_deref() != Some("admin") {
        return Err(StatusCode::FORBIDDEN);
    }

    // If 2FA is already enabled, require current TOTP code to re-setup
    if profile.totp_enabled == Some(true) {
        let code = headers.get("x-totp-code")
            .and_then(|v| v.to_str().ok())
            .unwrap_or("");
        
        let secret = profile.totp_secret.as_deref().unwrap_or("");
        let decrypted_secret = if !secret.is_empty() {
            let key = Ok::<String, std::env::VarError>(state.config.totp_encryption_key.clone()).map_err(|_| {
                tracing::error!("TOTP_ENCRYPTION_KEY missing from environment");
                StatusCode::INTERNAL_SERVER_ERROR
            })?;
            crate::utils::crypto::decrypt(secret, &key).map_err(|e| {
                tracing::error!("Failed to decrypt totp_secret: {}", e);
                StatusCode::INTERNAL_SERVER_ERROR
            })?
        } else {
            "".to_string()
        };
        
        if code.is_empty() || !verify_totp_code(&decrypted_secret, code) {
            tracing::warn!("2FA re-setup denied for user {}: invalid or missing TOTP code", auth.user_id);
            return Err(StatusCode::UNAUTHORIZED);
        }
        tracing::info!("2FA re-setup authorized for user {}", auth.user_id);
    }

    let email = profile.email.unwrap_or_else(|| "admin@siwabeetle".to_string());
    
    // generate TOTP
    let (secret, qr_base64) = generate_totp_secret(&email).map_err(|e| {
        tracing::error!("Failed to generate TOTP secret: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    // save encrypted secret, disable until verified with new code
    let key = state.config.totp_encryption_key.clone();
    let encrypted_secret = crate::utils::crypto::encrypt(&secret, &key).map_err(|e| {
        tracing::error!("Failed to encrypt totp_secret: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    sqlx::query("UPDATE profiles SET totp_secret = $1, totp_enabled = false WHERE id = $2")
        .bind(&encrypted_secret)
        .bind(auth.user_id)
        .execute(&state.pool)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    log_admin_action(&state.pool, auth.user_id, "2fa_re_setup", "admin", &auth.user_id.to_string(), serde_json::json!({})).await;

    Ok(Json(ApiResponse::success(serde_json::json!({
        "qr_base64": qr_base64,
        "secret": secret
    }))))
}

/// POST /api/admin/2fa/verify
pub async fn admin_2fa_verify(
    State(state): State<AppState>,
    auth: AuthUser,
    _headers: axum::http::HeaderMap,
    Json(req): Json<Verify2FaRequest>,
) -> Result<Json<ApiResponse<bool>>, StatusCode> {
    
    let profile = sqlx::query_as::<_, Profile>("SELECT * FROM profiles WHERE id = $1")
        .bind(auth.user_id)
        .fetch_optional(&state.pool)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
        .ok_or(StatusCode::FORBIDDEN)?;

    if profile.role.as_deref() != Some("admin") {
        return Err(StatusCode::FORBIDDEN);
    }

    let secret = profile.totp_secret.as_deref().unwrap_or("");
    if secret.is_empty() {
        return Err(StatusCode::BAD_REQUEST);
    }

    let decrypted_secret = {
        let key = Ok::<String, std::env::VarError>(state.config.totp_encryption_key.clone()).map_err(|_| {
            tracing::error!("TOTP_ENCRYPTION_KEY missing from environment");
            StatusCode::INTERNAL_SERVER_ERROR
        })?;
        crate::utils::crypto::decrypt(secret, &key).map_err(|e| {
            tracing::error!("Failed to decrypt totp_secret: {}", e);
            StatusCode::INTERNAL_SERVER_ERROR
        })?
    };

    if verify_totp_code(&decrypted_secret, &req.code) {
        sqlx::query("UPDATE profiles SET totp_enabled = true WHERE id = $1")
            .bind(auth.user_id)
            .execute(&state.pool)
            .await
            .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
            
        log_admin_action(&state.pool, auth.user_id, "2fa_enabled", "admin", &auth.user_id.to_string(), serde_json::json!({})).await;
        Ok(Json(ApiResponse::success(true)))
    } else {
        Err(StatusCode::UNAUTHORIZED)
    }
}

// ==========================================
// Payment Routes
// ==========================================

/// POST /api/payment/promptpay
pub async fn generate_promptpay(
    State(state): State<AppState>,
    Json(req): Json<GenerateQrRequest>,
) -> Result<Json<ApiResponse<GenerateQrResponse>>, StatusCode> {
    let secret_key = state.config.omise_secret_key.clone();

    if secret_key.is_empty() {
        tracing::error!("OMISE_SECRET_KEY is not configured");
        return Err(StatusCode::INTERNAL_SERVER_ERROR);
    }

    // Amount in satang (THB * 100)
    let amount_satang = (req.amount * 100.0).round() as i64;

    let client = reqwest::Client::new();

    // 1. Create Source
    let source_url = "https://api.omise.co/sources";
    let source_body = serde_json::json!({
        "type": "promptpay",
        "amount": amount_satang,
        "currency": "THB"
    });

    let source_res = client
        .post(source_url)
        .basic_auth(&secret_key, None::<&str>) // Omise uses secret key as username, empty password
        .json(&source_body)
        .send()
        .await
        .map_err(|e| {
            tracing::error!("Error calling Omise Source API: {:?}", e);
            StatusCode::INTERNAL_SERVER_ERROR
        })?;

    if !source_res.status().is_success() {
        let err_text = source_res.text().await.unwrap_or_default();
        tracing::error!("Omise Source API Error: {}", err_text);
        return Err(StatusCode::BAD_REQUEST);
    }

    let source_data: serde_json::Value = source_res.json().await.map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    let source_id = source_data["id"].as_str().unwrap_or_default();

    // 2. Create Charge
    let charge_url = "https://api.omise.co/charges";
    let charge_body = serde_json::json!({
        "amount": amount_satang,
        "currency": "THB",
        "source": source_id
    });

    let charge_res = client
        .post(charge_url)
        .basic_auth(&secret_key, None::<&str>)
        .json(&charge_body)
        .send()
        .await
        .map_err(|e| {
            tracing::error!("Error calling Omise Charge API: {:?}", e);
            StatusCode::INTERNAL_SERVER_ERROR
        })?;

    if !charge_res.status().is_success() {
        let err_text = charge_res.text().await.unwrap_or_default();
        tracing::error!("Omise Charge API Error: {}", err_text);
        return Err(StatusCode::BAD_REQUEST);
    }

    let charge_data: serde_json::Value = charge_res.json().await.map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    let charge_id = charge_data["id"].as_str().unwrap_or_default().to_string();
    let qr_image_url = charge_data["source"]["scannable_code"]["image"]["download_uri"]
        .as_str()
        .unwrap_or_default()
        .to_string();

    Ok(Json(ApiResponse::success(GenerateQrResponse {
        qr_image_url,
        charge_id,
    })))
}

// ==========================================
// Webhook Routes
// ==========================================

/// POST /api/webhooks/omise
pub async fn omise_webhook(
    State(state): State<AppState>,
    Json(payload): Json<OmiseWebhookPayload>,
) -> Result<StatusCode, StatusCode> {
    if payload.key == "charge.complete" {
        let charge_id = payload.data["id"].as_str().unwrap_or_default();
        let status = payload.data["status"].as_str().unwrap_or_default();
        let paid = payload.data["paid"].as_bool().unwrap_or(false);

        if status == "successful" && paid {
            let note_str = format!("%Charge ID: {}%", charge_id);
            
            // Mark the order as paid if found
            let _ = sqlx::query(
                "UPDATE orders SET status = 'paid' WHERE note LIKE $1 AND status = 'pending_payment'"
            )
            .bind(&note_str)
            .execute(&state.pool)
            .await;
        }
    }

    // Always return 200 OK to Omise so it doesn't retry infinitely
    Ok(StatusCode::OK)
}

