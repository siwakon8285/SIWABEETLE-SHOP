use uuid::Uuid;
use crate::domain::entities::order::Order;
use crate::domain::repositories::admin_repository::AdminRepository;
use crate::errors::AppError;

pub struct AdminUpdateOrderUseCase<R: AdminRepository> {
    repo: R,
}

impl<R: AdminRepository> AdminUpdateOrderUseCase<R> {
    pub fn new(repo: R) -> Self {
        Self { repo }
    }

    pub async fn execute(
        &self,
        admin_id: Uuid,
        order_id: &str,
        status: Option<&str>,
        tracking_number: Option<&str>,
    ) -> Result<Order, AppError> {
        if let Some(s) = status {
            self.repo.update_order_status(order_id, s).await?;
        }
        if let Some(t) = tracking_number {
            self.repo.update_order_tracking(order_id, t).await?;
        }

        let order = self.repo.get_order_by_order_id(order_id).await?
            .ok_or_else(|| AppError::NotFound("Order not found".to_string()))?;

        self.repo.log_action(admin_id, "update_order", "order", order_id, serde_json::json!({"status": status, "tracking": tracking_number})).await?;

        Ok(order)
    }
}
