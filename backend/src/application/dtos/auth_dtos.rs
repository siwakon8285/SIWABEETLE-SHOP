use serde::{Deserialize, Serialize};

#[derive(Debug, Serialize, Deserialize)]
pub struct Setup2FaResponse {
    pub qr_base64: String,
    pub secret: String,
}
