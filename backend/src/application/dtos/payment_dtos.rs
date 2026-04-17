use serde::{Deserialize, Serialize};

#[derive(Debug, Serialize, Deserialize)]
pub struct GenerateQrResponse {
    pub order_id: String,
    pub qr_payload: String,
    pub amount: f64,
}
