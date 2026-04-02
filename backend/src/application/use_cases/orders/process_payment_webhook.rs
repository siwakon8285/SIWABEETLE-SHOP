use axum::body::Bytes;
use hmac::{Hmac, Mac};
use rust_decimal::prelude::ToPrimitive;
use sha2::Sha256;
use crate::domain::repositories::order_repository::OrderRepository;
use crate::errors::AppError;
use rust_decimal::Decimal;

type HmacSha256 = Hmac<Sha256>;

pub struct ProcessPaymentWebhookUseCase<R: OrderRepository> {
    repository: R,
}

impl<R: OrderRepository> ProcessPaymentWebhookUseCase<R> {
    pub fn new(repository: R) -> Self {
        Self { repository }
    }

    pub async fn execute(
        &self, 
        webhook_secret: &str, 
        signature: &str, 
        raw_body: &Bytes
    ) -> Result<(), AppError> {
        if webhook_secret.is_empty() {
            tracing::error!("OMISE_WEBHOOK_SECRET is not configured; rejecting webhook");
            return Err(AppError::Internal("Webhook secret is not configured".to_string()));
        }

        let provided_signature = signature.trim().trim_start_matches("sha256=");
        let provided_signature_bytes = hex::decode(provided_signature)
            .map_err(|_| AppError::Unauthorized("Invalid webhook signature".to_string()))?;

        let mut mac = HmacSha256::new_from_slice(webhook_secret.as_bytes())
            .map_err(|_| AppError::Internal("Failed to initialize webhook verifier".to_string()))?;
        mac.update(raw_body);
        
        mac.verify_slice(&provided_signature_bytes)
            .map_err(|_| AppError::Unauthorized("Invalid webhook signature".to_string()))?;

        let payload: serde_json::Value = serde_json::from_slice(raw_body)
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
                let order = self.repository.get_order_by_charge_id(charge_id).await?
                    .ok_or_else(|| AppError::NotFound("Order for charge not found".to_string()))?;

                let expected_amount = (order.total * Decimal::from(100))
                    .round()
                    .to_i64()
                    .ok_or_else(|| AppError::BadRequest("Invalid stored order total".to_string()))?;

                if amount != expected_amount {
                    tracing::warn!(
                        "Omise webhook amount mismatch for order {}: expected {} satang, got {} satang",
                        order.order_id,
                        expected_amount,
                        amount
                    );
                    return Err(AppError::Unauthorized("Webhook amount mismatch".to_string()));
                }

                self.repository.mark_order_as_paid(order.id).await?;
            }
        }

        Ok(())
    }
}
