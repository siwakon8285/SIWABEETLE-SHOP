use serde::Deserialize;

#[derive(Debug, Deserialize)]
pub struct GenerateQrRequest {
    pub order_id: String,
}
