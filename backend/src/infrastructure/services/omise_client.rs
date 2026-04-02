use async_trait::async_trait;
use rust_decimal::Decimal;
use rust_decimal::prelude::ToPrimitive;
use crate::domain::repositories::payment_gateway::{PaymentGateway, PaymentDetails};
use crate::errors::AppError;

pub struct OmiseClient {
    secret_key: String,
    client: reqwest::Client,
}

impl OmiseClient {
    pub fn new(secret_key: String) -> Self {
        Self {
            secret_key,
            client: reqwest::Client::new(),
        }
    }
}

#[async_trait]
impl PaymentGateway for OmiseClient {
    async fn generate_promptpay(&self, amount: Decimal) -> Result<PaymentDetails, AppError> {
        if self.secret_key.is_empty() {
            tracing::error!("OMISE_SECRET_KEY is not configured");
            return Err(AppError::Internal("OMISE_SECRET_KEY is not configured".to_string()));
        }

        let amount_satang = (amount * Decimal::from(100))
            .round()
            .to_i64()
            .ok_or_else(|| AppError::BadRequest("Invalid order total".to_string()))?;

        // 1. Create Source
        let source_res = self.client
            .post("https://api.omise.co/sources")
            .basic_auth(&self.secret_key, None::<&str>)
            .json(&serde_json::json!({
                "type": "promptpay",
                "amount": amount_satang,
                "currency": "THB"
            }))
            .send()
            .await
            .map_err(|e| {
                tracing::error!("Error calling Omise Source API: {:?}", e);
                AppError::Internal("Error calling Omise Source API".to_string())
            })?;

        if !source_res.status().is_success() {
            let err_text = source_res.text().await.unwrap_or_default();
            tracing::error!("Omise Source API Error: {}", err_text);
            return Err(AppError::BadRequest("Failed to create Omise source".to_string()));
        }

        let source_data: serde_json::Value = source_res.json().await
            .map_err(|_| AppError::Internal("Failed to parse source response".to_string()))?;
            
        let source_id = source_data["id"].as_str().unwrap_or_default();
        if source_id.is_empty() {
            return Err(AppError::Internal("Omise source response was incomplete".to_string()));
        }

        // 2. Create Charge
        let charge_res = self.client
            .post("https://api.omise.co/charges")
            .basic_auth(&self.secret_key, None::<&str>)
            .json(&serde_json::json!({
                "amount": amount_satang,
                "currency": "THB",
                "source": source_id
            }))
            .send()
            .await
            .map_err(|e| {
                tracing::error!("Error calling Omise Charge API: {:?}", e);
                AppError::Internal("Error calling Omise Charge API".to_string())
            })?;

        if !charge_res.status().is_success() {
            let err_text = charge_res.text().await.unwrap_or_default();
            tracing::error!("Omise Charge API Error: {}", err_text);
            return Err(AppError::BadRequest("Failed to create Omise charge".to_string()));
        }

        let charge_data: serde_json::Value = charge_res.json().await
            .map_err(|_| AppError::Internal("Failed to parse charge response".to_string()))?;

        let charge_id = charge_data["id"].as_str().unwrap_or_default().to_string();
        let qr_image_url = charge_data["source"]["scannable_code"]["image"]["download_uri"]
            .as_str()
            .unwrap_or_default()
            .to_string();

        if charge_id.is_empty() || qr_image_url.is_empty() {
            tracing::error!("Omise charge response missing required payment fields");
            return Err(AppError::Internal("Omise charge response was incomplete".to_string()));
        }

        Ok(PaymentDetails {
            charge_id,
            qr_image_url,
        })
    }
}
