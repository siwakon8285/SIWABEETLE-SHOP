use async_trait::async_trait;
use rust_decimal::Decimal;
use crate::errors::AppError;

pub struct PaymentDetails {
    pub charge_id: String,
    pub qr_image_url: String,
}

#[async_trait]
pub trait PaymentGateway: Send + Sync {
    async fn generate_promptpay(&self, amount: Decimal) -> Result<PaymentDetails, AppError>;
}
