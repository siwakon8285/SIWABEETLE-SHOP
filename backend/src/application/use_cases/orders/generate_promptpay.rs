use uuid::Uuid;
use crate::domain::repositories::order_repository::OrderRepository;
use crate::domain::repositories::payment_gateway::PaymentGateway;
use crate::schemas::GenerateQrResponse;
use crate::errors::AppError;

pub struct GeneratePromptpayUseCase<O: OrderRepository, P: PaymentGateway> {
    order_repo: O,
    payment_gateway: P,
}

impl<O: OrderRepository, P: PaymentGateway> GeneratePromptpayUseCase<O, P> {
    pub fn new(order_repo: O, payment_gateway: P) -> Self {
        Self { order_repo, payment_gateway }
    }

    pub async fn execute(&self, user_id: Uuid, order_id_str: &str) -> Result<GenerateQrResponse, AppError> {
        let (order, _) = self.order_repo.get_order_with_items(order_id_str, user_id).await?
            .ok_or_else(|| AppError::NotFound("Order not found".to_string()))?;

        if order.status != "pending_payment" {
            return Err(AppError::Conflict("Payment is only available for pending orders".to_string()));
        }

        // Return existing payment info if present
        if let (Some(existing_charge_id), Some(existing_qr_image_url)) = 
            (order.omise_charge_id.clone(), order.omise_qr_image_url.clone()) 
        {
            return Ok(GenerateQrResponse {
                order_id: order.order_id,
                qr_image_url: existing_qr_image_url,
                charge_id: existing_charge_id,
            });
        }

        // Generate new PromptPay QR
        let payment_details = self.payment_gateway.generate_promptpay(order.total).await?;

        // Update Order with new payment info
        self.order_repo.update_payment_info(
            order.id, 
            &payment_details.charge_id, 
            &payment_details.qr_image_url, 
            order.total
        ).await?;

        Ok(GenerateQrResponse {
            order_id: order.order_id,
            qr_image_url: payment_details.qr_image_url,
            charge_id: payment_details.charge_id,
        })
    }
}
