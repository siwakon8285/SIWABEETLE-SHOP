use crate::domain::repositories::app_notification_repo::AppNotificationRepository;
use crate::domain::repositories::order_repository::OrderRepository;
use crate::errors::AppError;
use uuid::Uuid;

pub struct ConfirmTransferUseCase<O: OrderRepository, N: AppNotificationRepository> {
    order_repo: O,
    notification_repo: N,
}

impl<O: OrderRepository, N: AppNotificationRepository> ConfirmTransferUseCase<O, N> {
    pub fn new(order_repo: O, notification_repo: N) -> Self {
        Self {
            order_repo,
            notification_repo,
        }
    }

    /// Customer confirms they have transferred money.
    /// Validates ownership and transitions status: pending_payment → pending_confirmation
    pub async fn execute(
        &self,
        user_id: Uuid,
        order_id_str: &str,
        redis: &Option<redis::aio::ConnectionManager>,
    ) -> Result<(), AppError> {
        let (order, _) = self
            .order_repo
            .get_order_with_items(order_id_str, user_id)
            .await?
            .ok_or_else(|| AppError::NotFound("Order not found".to_string()))?;

        // A01: Ownership check — user_id must match
        if order.user_id != Some(user_id) {
            return Err(AppError::Forbidden("You do not own this order".to_string()));
        }

        if order.status != "pending_payment" {
            return Err(AppError::Conflict(
                "Only orders with pending_payment status can be confirmed".to_string(),
            ));
        }

        if order.transfer_slip_url.as_deref().unwrap_or("").is_empty() {
            return Err(AppError::BadRequest(
                "Payment slip is required before confirming transfer".to_string(),
            ));
        }

        self.order_repo
            .update_status(order.id, "pending_confirmation")
            .await?;

        // Emit notification for Admin
        if let Err(e) = self
            .notification_repo
            .create_for_admin(
                "แจ้งชำระเงินใหม่".to_string(),
                format!("ออเดอร์ {} แจ้งชำระเงินแล้ว", order.order_id),
                Some(order.id),
            )
            .await
        {
            tracing::error!("Failed to create admin notification: {:?}", e);
        }

        let cache_key = format!("orders:{}", user_id);
        crate::application::cache::invalidate(redis, &[&cache_key]).await;

        Ok(())
    }
}
