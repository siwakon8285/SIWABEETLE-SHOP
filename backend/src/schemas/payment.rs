use serde::{Deserialize, Serialize};

#[derive(Debug, Deserialize)]
pub struct GenerateQrRequest {
    pub amount: f64,
}

#[derive(Debug, Serialize)]
pub struct GenerateQrResponse {
    pub qr_image_url: String,
    pub charge_id: String,
}

#[derive(Debug, Deserialize)]
pub struct OmiseWebhookPayload {
    pub key: String,
    pub data: serde_json::Value,
}
