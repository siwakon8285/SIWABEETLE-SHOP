use axum::{
    extract::{Path, State},
    Json,
};

use crate::{
    application::dtos::payment_dtos::GenerateQrResponse,
    application::use_cases::orders::{
        confirm_transfer::ConfirmTransferUseCase, generate_promptpay::GeneratePromptpayUseCase,
        submit_payment_slip::SubmitPaymentSlipUseCase,
    },
    errors::AppError,
    infrastructure::database::app_notification_db::AppNotificationDb,
    infrastructure::database::order_db::OrderDb,
    infrastructure::http::middleware::auth::AuthUser,
    infrastructure::http::schemas::{ApiResponse, GenerateQrRequest, SubmitPaymentSlipRequest},
    infrastructure::services::storage::upload_to_supabase_storage,
    state::AppState,
};
use std::sync::Arc;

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

    use_case
        .execute(auth.user_id, &order_id, &state.redis)
        .await?;

    Ok(Json(ApiResponse::success(())))
}

/// POST /api/v1/orders/:order_id/payment-slip
pub async fn submit_payment_slip(
    State(state): State<AppState>,
    auth: AuthUser,
    Path(order_id): Path<String>,
    Json(req): Json<SubmitPaymentSlipRequest>,
) -> Result<Json<ApiResponse<()>>, AppError> {
    if req.slip_image.trim().is_empty() {
        return Err(AppError::BadRequest(
            "Payment slip image is required".to_string(),
        ));
    }

    let order_repo = OrderDb::new(Arc::new(state.pool.clone()));
    let notif_repo = AppNotificationDb::new(Arc::new(state.pool.clone()));
    let use_case = SubmitPaymentSlipUseCase::new(order_repo, notif_repo);
    use_case.validate_order(auth.user_id, &order_id).await?;

    let slip_url = upload_to_supabase_storage(
        &req.slip_image,
        &state.config.supabase_url,
        &state.config.supabase_service_key,
        "payment-slips",
    )
    .await
    .map_err(|error| {
        tracing::error!("Payment slip upload failed: {}", error);
        AppError::Internal("Payment slip upload failed".to_string())
    })?;

    use_case
        .execute(auth.user_id, &order_id, &slip_url, &state.redis)
        .await?;

    Ok(Json(ApiResponse::success(())))
}
