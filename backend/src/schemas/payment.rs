use serde::{Deserialize, Serialize};

#[derive(Debug, Deserialize)]
pub struct GenerateQrRequest {
    pub order_id: String,
}

#[derive(Debug, Serialize)]
pub struct GenerateQrResponse {
    pub order_id: String,
    pub qr_image_url: String,
    pub charge_id: String,
}
