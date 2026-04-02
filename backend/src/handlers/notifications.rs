use axum::{
    extract::State,
    Json,
};
use std::sync::Arc;
use crate::{
    state::AppState,
    errors::AppError,
    schemas::{ApiResponse, StockNotificationRequest},
    infrastructure::database::notification_db::NotificationDb,
    application::use_cases::products::subscribe_notification::SubscribeNotificationUseCase,
};

/// POST /api/v1/notifications/stock
pub async fn subscribe_stock_notification(
    State(state): State<AppState>,
    Json(req): Json<StockNotificationRequest>,
) -> Result<Json<ApiResponse<bool>>, AppError> {
    let repo = NotificationDb::new(Arc::new(state.pool.clone()));
    let use_case = SubscribeNotificationUseCase::new(repo);

    use_case.execute(req.email, req.product_id).await?;

    Ok(Json(ApiResponse::success(true)))
}
