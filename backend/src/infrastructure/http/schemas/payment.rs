use serde::Deserialize;

#[derive(Debug, Deserialize)]
pub struct GenerateQrRequest {
    pub order_id: String,
}

#[derive(Debug, Deserialize)]
pub struct SubmitPaymentSlipRequest {
    pub slip_image: String,
}
