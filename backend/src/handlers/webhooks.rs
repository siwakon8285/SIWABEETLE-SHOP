use axum::{
    body::Bytes,
    extract::State,
    http::{HeaderMap, StatusCode},
};
use hmac::{Hmac, Mac};
use rust_decimal::prelude::ToPrimitive;
use sha2::Sha256;

use crate::{
    errors::AppError,
    models::Order,
    state::AppState,
};

type HmacSha256 = Hmac<Sha256>;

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

    let provided_signature = signature.trim().trim_start_matches("sha256=");
    let provided_signature_bytes = hex::decode(provided_signature)
        .map_err(|_| AppError::Unauthorized("Invalid webhook signature".to_string()))?;

    let mut mac = HmacSha256::new_from_slice(webhook_secret.as_bytes())
        .map_err(|_| AppError::Internal("Failed to initialize webhook verifier".to_string()))?;
    mac.update(&raw_body);
    mac.verify_slice(&provided_signature_bytes)
        .map_err(|_| AppError::Unauthorized("Invalid webhook signature".to_string()))?;

    let payload: serde_json::Value = serde_json::from_slice(&raw_body)
        .map_err(|_| AppError::BadRequest("Invalid webhook payload".to_string()))?;

    if payload["key"].as_str().unwrap_or_default() == "charge.complete" {
        let charge_id = payload["data"]["id"].as_str().unwrap_or_default();
        let status = payload["data"]["status"].as_str().unwrap_or_default();
        let paid = payload["data"]["paid"].as_bool().unwrap_or(false);
        let amount = payload["data"]["amount"].as_i64().unwrap_or_default();

        if charge_id.is_empty() {
            return Err(AppError::BadRequest("Webhook payload missing charge id".to_string()));
        }

        if status == "successful" && paid {
            let order = sqlx::query_as::<_, Order>(
                "SELECT * FROM orders WHERE omise_charge_id = $1"
            )
            .bind(charge_id)
            .fetch_optional(&state.pool)
            .await?
            .ok_or(AppError::NotFound("Order for charge not found".to_string()))?;

            let expected_amount = (order.total * rust_decimal::Decimal::from(100))
                .round()
                .to_i64()
                .ok_or(AppError::BadRequest("Invalid stored order total".to_string()))?;

            if amount != expected_amount {
                tracing::warn!(
                    "Omise webhook amount mismatch for order {}: expected {} satang, got {} satang",
                    order.order_id,
                    expected_amount,
                    amount
                );
                return Err(AppError::Unauthorized("Webhook amount mismatch".to_string()));
            }

            sqlx::query(
                "UPDATE orders
                 SET status = 'paid', paid_at = NOW()
                 WHERE id = $1 AND status = 'pending_payment'"
            )
            .bind(order.id)
            .execute(&state.pool)
            .await?;
        }
    }

    Ok(StatusCode::OK)
}
