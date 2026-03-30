use axum::{
    extract::State,
    Json,
};
use crate::{
    state::AppState,
    errors::AppError,
    schemas::{ApiResponse, StockNotificationRequest},
};

/// POST /api/v1/notifications/stock
pub async fn subscribe_stock_notification(
    State(state): State<AppState>,
    Json(req): Json<StockNotificationRequest>,
) -> Result<Json<ApiResponse<bool>>, AppError> {
    sqlx::query(
        "INSERT INTO stock_notifications (email, product_id) VALUES ($1, $2)"
    )
    .bind(&req.email)
    .bind(req.product_id)
    .execute(&state.pool)
    .await?;

    Ok(Json(ApiResponse::success(true)))
}
