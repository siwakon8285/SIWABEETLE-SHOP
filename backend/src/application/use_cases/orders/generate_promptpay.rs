use crate::application::dtos::payment_dtos::GenerateQrResponse;
use crate::application::utils::promptpay_qr;
use crate::domain::repositories::order_repository::OrderRepository;
use crate::errors::AppError;
use rust_decimal::prelude::ToPrimitive;
use uuid::Uuid;

pub struct GeneratePromptpayUseCase<O: OrderRepository> {
    order_repo: O,
    promptpay_phone: String,
}

impl<O: OrderRepository> GeneratePromptpayUseCase<O> {
    pub fn new(order_repo: O, promptpay_phone: String) -> Self {
        Self {
            order_repo,
            promptpay_phone,
        }
    }

    pub async fn execute(
        &self,
        user_id: Uuid,
        order_id_str: &str,
    ) -> Result<GenerateQrResponse, AppError> {
        let (order, _) = self
            .order_repo
            .get_order_with_items(order_id_str, user_id)
            .await?
            .ok_or_else(|| AppError::NotFound("Order not found".to_string()))?;

        if order.status != "pending_payment" {
            return Err(AppError::Conflict(
                "Payment is only available for pending orders".to_string(),
            ));
        }

        let amount = order
            .total
            .to_f64()
            .ok_or_else(|| AppError::Internal("Invalid order total".to_string()))?;

        let qr_payload = promptpay_qr::generate_payload(&self.promptpay_phone, amount);

        Ok(GenerateQrResponse {
            order_id: order.order_id,
            qr_payload,
            amount,
        })
    }
}
