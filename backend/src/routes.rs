use axum::{
    extract::{Path, Query, State},
    http::StatusCode,
    Json,
};
use sqlx::PgPool;
use chrono::Utc;
use rand::Rng;

use crate::auth::AuthUser;
use crate::models::*;

// ==========================================
// PRODUCT ROUTES
// ==========================================

/// GET /api/products?category=adult
pub async fn list_products(
    State(pool): State<PgPool>,
    Query(params): Query<ProductQuery>,
) -> Result<Json<ApiResponse<Vec<Product>>>, StatusCode> {
    let products = if let Some(cat) = &params.category {
        if cat == "all" {
            sqlx::query_as::<_, Product>("SELECT * FROM products ORDER BY id")
                .fetch_all(&pool)
                .await
        } else {
            sqlx::query_as::<_, Product>("SELECT * FROM products WHERE category = $1 ORDER BY id")
                .bind(cat)
                .fetch_all(&pool)
                .await
        }
    } else {
        sqlx::query_as::<_, Product>("SELECT * FROM products ORDER BY id")
            .fetch_all(&pool)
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
    State(pool): State<PgPool>,
    Path(id): Path<i32>,
) -> Result<Json<ApiResponse<Product>>, StatusCode> {
    let product = sqlx::query_as::<_, Product>("SELECT * FROM products WHERE id = $1")
        .bind(id)
        .fetch_optional(&pool)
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
    State(pool): State<PgPool>,
    auth: AuthUser,
    Json(req): Json<CreateOrderRequest>,
) -> Result<Json<ApiResponse<Order>>, StatusCode> {
    // Generate order ID: SWB-YYYYMMDD-XXXX
    let now = Utc::now();
    let date_part = now.format("%Y%m%d").to_string();
    let random_part: String = (0..8)
        .map(|_| {
            let idx = rand::thread_rng().gen_range(0..36);
            if idx < 10 { (b'0' + idx) as char } else { (b'A' + idx - 10) as char }
        })
        .collect();
    let order_id_str = format!("SWB-{}-{}", date_part, random_part);

    // Calculate totals
    let subtotal: rust_decimal::Decimal = req.items.iter()
        .map(|i| i.price * rust_decimal::Decimal::from(i.quantity))
        .sum();
    let shipping = rust_decimal::Decimal::from(100);
    let total = subtotal + shipping;

    // Start transaction
    let mut tx = pool.begin().await.map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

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
        sqlx::query("UPDATE products SET stock = stock - $1 WHERE id = $2 AND stock >= $1")
            .bind(item.quantity)
            .bind(item.product_id)
            .execute(&mut *tx)
            .await
            .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    }

    tx.commit().await.map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(ApiResponse::success(order)))
}

/// GET /api/orders
pub async fn list_user_orders(
    State(pool): State<PgPool>,
    auth: AuthUser,
) -> Result<Json<ApiResponse<Vec<Order>>>, StatusCode> {
    let orders = sqlx::query_as::<_, Order>(
        "SELECT * FROM orders WHERE user_id = $1 ORDER BY created_at DESC LIMIT 20"
    )
    .bind(auth.user_id)
    .fetch_all(&pool)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(ApiResponse::success(orders)))
}

/// GET /api/orders/:order_id
pub async fn get_order(
    State(pool): State<PgPool>,
    auth: AuthUser,
    Path(order_id): Path<String>,
) -> Result<Json<ApiResponse<OrderWithItems>>, StatusCode> {
    let order = sqlx::query_as::<_, Order>(
        "SELECT * FROM orders WHERE order_id = $1 AND user_id = $2"
    )
    .bind(&order_id)
    .bind(auth.user_id)
    .fetch_optional(&pool)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    let items = sqlx::query_as::<_, OrderItem>(
        "SELECT * FROM order_items WHERE order_id = $1"
    )
    .bind(order.id)
    .fetch_all(&pool)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(ApiResponse::success(OrderWithItems { order, items })))
}

// ==========================================
// DELIVERY INFO ROUTES
// ==========================================

/// GET /api/delivery
pub async fn get_delivery_info(
    State(pool): State<PgPool>,
    auth: AuthUser,
) -> Result<Json<ApiResponse<Option<DeliveryInfo>>>, StatusCode> {
    let info = sqlx::query_as::<_, DeliveryInfo>(
        "SELECT * FROM delivery_info WHERE user_id = $1"
    )
    .bind(auth.user_id)
    .fetch_optional(&pool)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(ApiResponse::success(info)))
}

/// POST /api/delivery
pub async fn upsert_delivery_info(
    State(pool): State<PgPool>,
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
    .fetch_one(&pool)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(ApiResponse::success(info)))
}

// ==========================================
// WISHLIST ROUTES
// ==========================================

/// GET /api/wishlist
pub async fn get_wishlist(
    State(pool): State<PgPool>,
    auth: AuthUser,
) -> Result<Json<ApiResponse<Vec<WishlistItem>>>, StatusCode> {
    let items = sqlx::query_as::<_, WishlistItem>(
        "SELECT * FROM wishlist WHERE user_id = $1 ORDER BY created_at DESC"
    )
    .bind(auth.user_id)
    .fetch_all(&pool)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(ApiResponse::success(items)))
}

/// POST /api/wishlist
pub async fn add_to_wishlist(
    State(pool): State<PgPool>,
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
    .fetch_optional(&pool)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    match item {
        Some(i) => Ok(Json(ApiResponse::success(i))),
        None => Err(StatusCode::CONFLICT),
    }
}

/// DELETE /api/wishlist/:product_id
pub async fn remove_from_wishlist(
    State(pool): State<PgPool>,
    auth: AuthUser,
    Path(product_id): Path<i32>,
) -> Result<Json<ApiResponse<bool>>, StatusCode> {
    sqlx::query("DELETE FROM wishlist WHERE user_id = $1 AND product_id = $2")
        .bind(auth.user_id)
        .bind(product_id)
        .execute(&pool)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(ApiResponse::success(true)))
}

// ==========================================
// STOCK NOTIFICATION ROUTES
// ==========================================

/// POST /api/notifications/stock
pub async fn subscribe_stock_notification(
    State(pool): State<PgPool>,
    Json(req): Json<StockNotificationRequest>,
) -> Result<Json<ApiResponse<bool>>, StatusCode> {
    sqlx::query(
        "INSERT INTO stock_notifications (email, product_id) VALUES ($1, $2)"
    )
    .bind(&req.email)
    .bind(req.product_id)
    .execute(&pool)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(ApiResponse::success(true)))
}

// ==========================================
// PROFILE ROUTES
// ==========================================

/// GET /api/profile
pub async fn get_profile(
    State(pool): State<PgPool>,
    auth: AuthUser,
) -> Result<Json<ApiResponse<Profile>>, StatusCode> {
    let profile = sqlx::query_as::<_, Profile>(
        "SELECT * FROM profiles WHERE id = $1"
    )
    .bind(auth.user_id)
    .fetch_optional(&pool)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    Ok(Json(ApiResponse::success(profile)))
}

/// PUT /api/profile
pub async fn update_profile(
    State(pool): State<PgPool>,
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
            .execute(&pool)
            .await
            .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    }

    if let Some(av) = avatar {
        sqlx::query("UPDATE profiles SET avatar = $1 WHERE id = $2")
            .bind(av)
            .bind(auth.user_id)
            .execute(&pool)
            .await
            .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    }

    let profile = sqlx::query_as::<_, Profile>("SELECT * FROM profiles WHERE id = $1")
        .bind(auth.user_id)
        .fetch_one(&pool)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(ApiResponse::success(profile)))
}

// ==========================================
// ADMIN ROUTES
// ==========================================

/// PUT /api/admin/stock/:id
pub async fn update_stock(
    State(pool): State<PgPool>,
    auth: AuthUser,
    Path(id): Path<i32>,
    Json(req): Json<UpdateStockRequest>,
) -> Result<Json<ApiResponse<Product>>, StatusCode> {
    // Verify admin
    let profile = sqlx::query_as::<_, Profile>("SELECT * FROM profiles WHERE id = $1")
        .bind(auth.user_id)
        .fetch_optional(&pool)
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
    .fetch_optional(&pool)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    Ok(Json(ApiResponse::success(product)))
}

/// POST /api/admin/products
pub async fn admin_create_product(
    State(pool): State<PgPool>,
    auth: AuthUser,
    Json(req): Json<serde_json::Value>,
) -> Result<Json<ApiResponse<Product>>, StatusCode> {
    let profile = sqlx::query_as::<_, Profile>("SELECT * FROM profiles WHERE id = $1")
        .bind(auth.user_id)
        .fetch_optional(&pool)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
        .ok_or(StatusCode::FORBIDDEN)?;

    if profile.role.as_deref() != Some("admin") {
        return Err(StatusCode::FORBIDDEN);
    }

    let name = req.get("name").and_then(|v| v.as_str()).unwrap_or("");
    let category = req.get("category").and_then(|v| v.as_str()).unwrap_or("accessory");
    let price: f64 = req.get("price").and_then(|v| v.as_f64()).unwrap_or(0.0);
    let image = req.get("image").and_then(|v| v.as_str()).unwrap_or("");
    let stock: i32 = req.get("stock").and_then(|v| v.as_i64()).unwrap_or(0) as i32;
    let description = req.get("description").and_then(|v| v.as_str()).unwrap_or("");

    let product = sqlx::query_as::<_, Product>(
        "INSERT INTO products (name, category, price, image, stock, description)
         VALUES ($1, $2, $3, $4, $5, $6)
         RETURNING *"
    )
    .bind(name)
    .bind(category)
    .bind(rust_decimal::Decimal::try_from(price).unwrap_or_default())
    .bind(image)
    .bind(stock)
    .bind(description)
    .fetch_one(&pool)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(ApiResponse::success(product)))
}

/// PUT /api/admin/products/:id
pub async fn admin_update_product(
    State(pool): State<PgPool>,
    auth: AuthUser,
    Path(id): Path<i32>,
    Json(req): Json<serde_json::Value>,
) -> Result<Json<ApiResponse<Product>>, StatusCode> {
    let profile = sqlx::query_as::<_, Profile>("SELECT * FROM profiles WHERE id = $1")
        .bind(auth.user_id)
        .fetch_optional(&pool)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
        .ok_or(StatusCode::FORBIDDEN)?;

    if profile.role.as_deref() != Some("admin") {
        return Err(StatusCode::FORBIDDEN);
    }

    if let Some(name) = req.get("name").and_then(|v| v.as_str()) {
        sqlx::query("UPDATE products SET name = $1 WHERE id = $2").bind(name).bind(id).execute(&pool).await.ok();
    }
    if let Some(category) = req.get("category").and_then(|v| v.as_str()) {
        sqlx::query("UPDATE products SET category = $1 WHERE id = $2").bind(category).bind(id).execute(&pool).await.ok();
    }
    if let Some(price) = req.get("price").and_then(|v| v.as_f64()) {
        sqlx::query("UPDATE products SET price = $1 WHERE id = $2").bind(rust_decimal::Decimal::try_from(price).unwrap_or_default()).bind(id).execute(&pool).await.ok();
    }
    if let Some(image) = req.get("image").and_then(|v| v.as_str()) {
        sqlx::query("UPDATE products SET image = $1 WHERE id = $2").bind(image).bind(id).execute(&pool).await.ok();
    }
    if let Some(stock) = req.get("stock").and_then(|v| v.as_i64()) {
        sqlx::query("UPDATE products SET stock = $1 WHERE id = $2").bind(stock as i32).bind(id).execute(&pool).await.ok();
    }
    if let Some(desc) = req.get("description").and_then(|v| v.as_str()) {
        sqlx::query("UPDATE products SET description = $1 WHERE id = $2").bind(desc).bind(id).execute(&pool).await.ok();
    }

    let product = sqlx::query_as::<_, Product>("SELECT * FROM products WHERE id = $1")
        .bind(id)
        .fetch_optional(&pool)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
        .ok_or(StatusCode::NOT_FOUND)?;

    Ok(Json(ApiResponse::success(product)))
}

/// DELETE /api/admin/products/:id
pub async fn admin_delete_product(
    State(pool): State<PgPool>,
    auth: AuthUser,
    Path(id): Path<i32>,
) -> Result<Json<ApiResponse<bool>>, StatusCode> {
    let profile = sqlx::query_as::<_, Profile>("SELECT * FROM profiles WHERE id = $1")
        .bind(auth.user_id)
        .fetch_optional(&pool)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
        .ok_or(StatusCode::FORBIDDEN)?;

    if profile.role.as_deref() != Some("admin") {
        return Err(StatusCode::FORBIDDEN);
    }

    sqlx::query("DELETE FROM products WHERE id = $1")
        .bind(id)
        .execute(&pool)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(ApiResponse::success(true)))
}

/// GET /api/admin/orders
pub async fn admin_list_orders(
    State(pool): State<PgPool>,
    auth: AuthUser,
) -> Result<Json<ApiResponse<Vec<Order>>>, StatusCode> {
    // Verify admin
    let profile = sqlx::query_as::<_, Profile>("SELECT * FROM profiles WHERE id = $1")
        .bind(auth.user_id)
        .fetch_optional(&pool)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
        .ok_or(StatusCode::FORBIDDEN)?;

    if profile.role.as_deref() != Some("admin") {
        return Err(StatusCode::FORBIDDEN);
    }

    let orders = sqlx::query_as::<_, Order>(
        "SELECT * FROM orders ORDER BY created_at DESC"
    )
    .fetch_all(&pool)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(ApiResponse::success(orders)))
}

/// PUT /api/admin/orders/:order_id
pub async fn admin_update_order(
    State(pool): State<PgPool>,
    auth: AuthUser,
    Path(order_id): Path<String>,
    Json(req): Json<UpdateOrderRequest>,
) -> Result<Json<ApiResponse<Order>>, StatusCode> {
    // Verify admin
    let profile = sqlx::query_as::<_, Profile>("SELECT * FROM profiles WHERE id = $1")
        .bind(auth.user_id)
        .fetch_optional(&pool)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
        .ok_or(StatusCode::FORBIDDEN)?;

    if profile.role.as_deref() != Some("admin") {
        return Err(StatusCode::FORBIDDEN);
    }

    if let Some(status) = &req.status {
        sqlx::query("UPDATE orders SET status = $1 WHERE order_id = $2")
            .bind(status)
            .bind(&order_id)
            .execute(&pool)
            .await
            .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    }

    if let Some(tracking) = &req.tracking_number {
        sqlx::query("UPDATE orders SET tracking_number = $1 WHERE order_id = $2")
            .bind(tracking)
            .bind(&order_id)
            .execute(&pool)
            .await
            .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    }

    let order = sqlx::query_as::<_, Order>("SELECT * FROM orders WHERE order_id = $1")
        .bind(&order_id)
        .fetch_optional(&pool)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
        .ok_or(StatusCode::NOT_FOUND)?;

    Ok(Json(ApiResponse::success(order)))
}

/// GET /api/admin/analytics
pub async fn admin_analytics(
    State(pool): State<PgPool>,
    auth: AuthUser,
) -> Result<Json<ApiResponse<Analytics>>, StatusCode> {
    // Verify admin
    let profile = sqlx::query_as::<_, Profile>("SELECT * FROM profiles WHERE id = $1")
        .bind(auth.user_id)
        .fetch_optional(&pool)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
        .ok_or(StatusCode::FORBIDDEN)?;

    if profile.role.as_deref() != Some("admin") {
        return Err(StatusCode::FORBIDDEN);
    }

    let today = Utc::now().format("%Y-%m-%d").to_string();
    let month = Utc::now().format("%Y-%m").to_string();

    // Total
    let total: (i64, rust_decimal::Decimal) = sqlx::query_as(
        "SELECT COUNT(*)::bigint, COALESCE(SUM(total), 0) FROM orders"
    )
    .fetch_one(&pool)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    // Today
    let today_stats: (i64, rust_decimal::Decimal) = sqlx::query_as(
        "SELECT COUNT(*)::bigint, COALESCE(SUM(total), 0) FROM orders WHERE created_at::date = $1::date"
    )
    .bind(&today)
    .fetch_one(&pool)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    // This month
    let month_stats: (i64, rust_decimal::Decimal) = sqlx::query_as(
        "SELECT COUNT(*)::bigint, COALESCE(SUM(total), 0) FROM orders WHERE to_char(created_at, 'YYYY-MM') = $1"
    )
    .bind(&month)
    .fetch_one(&pool)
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
    .fetch_all(&pool)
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

// ==========================================
// Payment Routes
// ==========================================

/// POST /api/payment/promptpay
pub async fn generate_promptpay(
    Json(req): Json<GenerateQrRequest>,
) -> Result<Json<ApiResponse<GenerateQrResponse>>, StatusCode> {
    let secret_key = std::env::var("OMISE_SECRET_KEY")
        .unwrap_or_else(|_| "".to_string());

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

