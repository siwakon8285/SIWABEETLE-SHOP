use axum::{
    body::Bytes,
    extract::State,
    http::{HeaderMap, StatusCode},
};

use std::sync::Arc;
use crate::{
    errors::AppError,
    state::AppState,
    infrastructure::database::order_db::OrderDb,
    application::use_cases::orders::process_payment_webhook::ProcessPaymentWebhookUseCase,
};

/// POST /api/v1/webhooks/omise
pub async fn omise_webhook(
    State(state): State<AppState>,
    headers: HeaderMap,
    raw_body: Bytes,
) -> Result<StatusCode, AppError> {
    let webhook_secret = state.config.omise_webhook_secret.trim();
    if webhook_secret.is_empty() {
        tracing::error!("OMISE_WEBHOOK_SECRET is not configured; rejecting webhook");
        return Err(AppError::Internal("Webhook secret is not configured".to_string()));
    }

    let signature = headers
        .get("omise-signature")
        .and_then(|value| value.to_str().ok())
        .ok_or(AppError::Unauthorized("Missing webhook signature".to_string()))?;

    let order_repo = OrderDb::new(Arc::new(state.pool.clone()));
    let use_case = ProcessPaymentWebhookUseCase::new(order_repo);
    
    use_case.execute(webhook_secret, signature, &raw_body).await?;

    Ok(StatusCode::OK)
}
