use axum::{
    extract::State,
    Json,
};

use std::sync::Arc;
use crate::{
    errors::AppError,
    middleware::auth::AuthUser,
    schemas::{ApiResponse, GenerateQrRequest, GenerateQrResponse},
    state::AppState,
    infrastructure::{
        database::order_db::OrderDb,
        services::omise_client::OmiseClient,
    },
    application::use_cases::orders::generate_promptpay::GeneratePromptpayUseCase,
};

/// POST /api/v1/payment/promptpay
pub async fn generate_promptpay(
    State(state): State<AppState>,
    auth: AuthUser,
    Json(req): Json<GenerateQrRequest>,
) -> Result<Json<ApiResponse<GenerateQrResponse>>, AppError> {
    let order_repo = OrderDb::new(Arc::new(state.pool.clone()));
    let payment_gateway = OmiseClient::new(state.config.omise_secret_key.clone());
    
    let use_case = GeneratePromptpayUseCase::new(order_repo, payment_gateway);

    let response = use_case.execute(auth.user_id, &req.order_id).await?;

    Ok(Json(ApiResponse::success(response)))
}
