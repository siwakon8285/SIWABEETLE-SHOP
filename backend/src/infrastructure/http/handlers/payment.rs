use axum::{
    extract::{Path, State},
    Json,
};

use std::sync::Arc;
use crate::{
    errors::AppError,
    infrastructure::http::middleware::auth::AuthUser,
    infrastructure::http::schemas::{ApiResponse, GenerateQrRequest},
    application::dtos::payment_dtos::GenerateQrResponse,
    state::AppState,
    infrastructure::database::order_db::OrderDb,
    infrastructure::database::app_notification_db::AppNotificationDb,
    application::use_cases::orders::{
        generate_promptpay::GeneratePromptpayUseCase,
        confirm_transfer::ConfirmTransferUseCase,
    },
};

/// POST /api/v1/payment/promptpay
pub async fn generate_promptpay(
    State(state): State<AppState>,
    auth: AuthUser,
    Json(req): Json<GenerateQrRequest>,
) -> Result<Json<ApiResponse<GenerateQrResponse>>, AppError> {
    let order_repo = OrderDb::new(Arc::new(state.pool.clone()));
    let use_case = GeneratePromptpayUseCase::new(order_repo, state.config.promptpay_phone.clone());

    let response = use_case.execute(auth.user_id, &req.order_id).await?;

    Ok(Json(ApiResponse::success(response)))
}

/// POST /api/v1/orders/:order_id/confirm-transfer
pub async fn confirm_transfer(
    State(state): State<AppState>,
    auth: AuthUser,
    Path(order_id): Path<String>,
) -> Result<Json<ApiResponse<()>>, AppError> {
    let order_repo = OrderDb::new(Arc::new(state.pool.clone()));
    let notif_repo = AppNotificationDb::new(Arc::new(state.pool.clone()));
    let use_case = ConfirmTransferUseCase::new(order_repo, notif_repo);

    use_case.execute(auth.user_id, &order_id, &state.redis).await?;

    Ok(Json(ApiResponse::success(())))
}
