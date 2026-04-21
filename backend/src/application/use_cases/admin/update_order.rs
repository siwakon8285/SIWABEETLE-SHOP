use crate::domain::repositories::app_notification_repo::AppNotificationRepository;
use uuid::Uuid;
use crate::domain::entities::order::Order;
use crate::domain::repositories::admin_repository::AdminRepository;
use crate::errors::AppError;

pub struct AdminUpdateOrderUseCase<R: AdminRepository, N: AppNotificationRepository> {
    repo: R,
    notification_repo: N,
}

impl<R: AdminRepository, N: AppNotificationRepository> AdminUpdateOrderUseCase<R, N> {
    pub fn new(repo: R, notification_repo: N) -> Self {
        Self { repo, notification_repo }
    }

    pub async fn execute(
        &self,
        admin_id: Uuid,
        order_id: &str,
        status: Option<&str>,
        tracking_number: Option<&str>,
        carrier: Option<&str>,
        redis: &Option<redis::aio::ConnectionManager>,
    ) -> Result<Order, AppError> {
        if let Some(s) = status {
            self.repo.update_order_status(order_id, s).await?;
        }
        if let Some(t) = tracking_number {
            self.repo.update_order_tracking(order_id, t).await?;
        }
        if let Some(c) = carrier {
            self.repo.update_order_carrier(order_id, c).await?;
        }

        let order = self.repo.get_order_by_order_id(order_id).await?
            .ok_or_else(|| AppError::NotFound("Order not found".to_string()))?;

        self.repo.log_action(admin_id, "update_order", "order", order_id, serde_json::json!({"status": status, "tracking": tracking_number, "carrier": carrier})).await?;

        // Notify user if status changed to one of these
        if let Some(user_id) = order.user_id {
            if let Some(s) = status {
                let msg = match s {
                    "preparing" => Some("กำลังแพ็คพัสดุเตรียมจัดส่ง"),
                    "shipped" => Some("ส่งมอบพัสดุให้บริษัทขนส่งแล้ว"),
                    _ => None,
                };
                if let Some(m) = msg {
                    if let Err(e) = self.notification_repo.create_for_user(
                        user_id,
                        "อัปเดตสถานะออเดอร์".to_string(),
                        format!("ออเดอร์ {}: {}", order.order_id, m),
                        Some(order.id)
                    ).await {
                        tracing::error!("Failed to create user notification: {:?}", e);
                    }
                }
            }
            
            let cache_key = format!("orders:{}", user_id);
            crate::application::cache::invalidate(redis, &[&cache_key]).await;
        }

        Ok(order)
    }
}
