use axum::{
    extract::{Path, State},
    Json,
};
use crate::{
    state::AppState,
    errors::AppError,
    middleware::auth::AuthUser,
    models::{Order, OrderItem, Product},
    schemas::{ApiResponse, CreateOrderRequest, OrderWithItems},
};

/// POST /api/v1/orders
pub async fn create_order(
    State(state): State<AppState>,
    auth: AuthUser,
    Json(req): Json<CreateOrderRequest>,
) -> Result<Json<ApiResponse<Order>>, AppError> {
    // Generate order ID: use UUID to prevent guessing order ID
    let order_id_str = uuid::Uuid::new_v4().to_string();

    if req.items.is_empty() {
        return Err(AppError::BadRequest("Order must contain at least one item".to_string()));
    }

    let mut db_items: Vec<(Product, i32)> = Vec::with_capacity(req.items.len());
    let mut subtotal = rust_decimal::Decimal::ZERO;

    for item in &req.items {
        if item.quantity <= 0 {
            return Err(AppError::BadRequest("Quantity must be greater than zero".to_string()));
        }

        let product = sqlx::query_as::<_, Product>("SELECT * FROM products WHERE id = $1")
            .bind(item.product_id)
            .fetch_optional(&state.pool)
            .await?
            .ok_or(AppError::NotFound(format!("Product {} not found", item.product_id)))?;

        subtotal += product.price * rust_decimal::Decimal::from(item.quantity);
        db_items.push((product, item.quantity));
    }

    let shipping = rust_decimal::Decimal::from(100);
    let total = subtotal + shipping;

    // Start transaction
    let mut tx = state.pool.begin().await?;

    // Insert order
    let order = sqlx::query_as::<_, Order>(
        "INSERT INTO orders (order_id, user_id, subtotal, shipping, total, status, note, payment_amount)
         VALUES ($1, $2, $3, $4, $5, 'pending_payment', $6, $7)
         RETURNING *"
    )
    .bind(&order_id_str)
    .bind(auth.user_id)
    .bind(subtotal)
    .bind(shipping)
    .bind(total)
    .bind(&req.note)
    .bind(total)
    .fetch_one(&mut *tx)
    .await?;

    // Insert order items and reduce stock
    for (product, quantity) in &db_items {
        let item_subtotal = product.price * rust_decimal::Decimal::from(*quantity);

        sqlx::query(
            "INSERT INTO order_items (order_id, product_id, product_name, price, quantity, subtotal)
             VALUES ($1, $2, $3, $4, $5, $6)"
        )
        .bind(order.id)
        .bind(product.id)
        .bind(&product.name)
        .bind(product.price)
        .bind(*quantity)
        .bind(item_subtotal)
        .execute(&mut *tx)
        .await?;

        // Reduce stock
        let result = sqlx::query("UPDATE products SET stock = stock - $1 WHERE id = $2 AND stock >= $1")
            .bind(*quantity)
            .bind(product.id)
            .execute(&mut *tx)
            .await?;
            
        if result.rows_affected() == 0 {
            // Stock insufficient or product not found
            tracing::warn!("Insufficient stock for product id {}", product.id);
            tx.rollback().await.ok();
            return Err(AppError::Conflict(format!("Insufficient stock for product {}", product.id)));
        }
    }

    tx.commit().await?;

    Ok(Json(ApiResponse::success(order)))
}

/// GET /api/v1/orders
pub async fn list_user_orders(
    State(state): State<AppState>,
    auth: AuthUser,
) -> Result<Json<ApiResponse<Vec<Order>>>, AppError> {
    let orders = sqlx::query_as::<_, Order>(
        "SELECT * FROM orders WHERE user_id = $1 ORDER BY created_at DESC LIMIT 20"
    )
    .bind(auth.user_id)
    .fetch_all(&state.pool)
    .await?;

    Ok(Json(ApiResponse::success(orders)))
}

/// GET /api/v1/orders/:order_id
pub async fn get_order(
    State(state): State<AppState>,
    auth: AuthUser,
    Path(order_id): Path<String>,
) -> Result<Json<ApiResponse<OrderWithItems>>, AppError> {
    let order = sqlx::query_as::<_, Order>(
        "SELECT * FROM orders WHERE order_id = $1 AND user_id = $2"
    )
    .bind(&order_id)
    .bind(auth.user_id)
    .fetch_optional(&state.pool)
    .await?
    .ok_or(AppError::NotFound("Order not found".to_string()))?;

    let items = sqlx::query_as::<_, OrderItem>(
        "SELECT * FROM order_items WHERE order_id = $1"
    )
    .bind(order.id)
    .fetch_all(&state.pool)
    .await?;

    Ok(Json(ApiResponse::success(OrderWithItems { order, items })))
}
