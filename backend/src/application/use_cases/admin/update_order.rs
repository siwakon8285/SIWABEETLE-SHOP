use crate::application::utils::order_status;
use crate::domain::entities::order::Order;
use crate::domain::repositories::admin_repository::AdminRepository;
use crate::domain::repositories::app_notification_repo::AppNotificationRepository;
use crate::errors::AppError;
use uuid::Uuid;

pub struct AdminUpdateOrderUseCase<R: AdminRepository, N: AppNotificationRepository> {
    repo: R,
    notification_repo: N,
}

impl<R: AdminRepository, N: AppNotificationRepository> AdminUpdateOrderUseCase<R, N> {
    pub fn new(repo: R, notification_repo: N) -> Self {
        Self {
            repo,
            notification_repo,
        }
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
        let current_order = self
            .repo
            .get_order_by_order_id(order_id)
            .await?
            .ok_or_else(|| AppError::NotFound("Order not found".to_string()))?;

        let normalized_status = match status {
            Some(status) => Some(order_status::canonicalize_status(status)?),
            None => None,
        };

        if let Some(s) = normalized_status {
            order_status::validate_transition(&current_order.status, s)?;
            self.repo.update_order_status(order_id, s).await?;
        }
        if let Some(t) = tracking_number {
            self.repo.update_order_tracking(order_id, t).await?;
        }
        if let Some(c) = carrier {
            self.repo.update_order_carrier(order_id, c).await?;
        }

        let order = self
            .repo
            .get_order_by_order_id(order_id)
            .await?
            .ok_or_else(|| AppError::NotFound("Order not found".to_string()))?;

        self.repo
            .log_action(
                admin_id,
                "update_order",
                "order",
                order_id,
                serde_json::json!({
                    "status": status,
                    "normalized_status": normalized_status,
                    "tracking": tracking_number,
                    "carrier": carrier
                }),
            )
            .await?;

        if let Some(user_id) = order.user_id {
            if let Some(s) = normalized_status {
                let message = match s {
                    order_status::STATUS_CONFIRMED => Some("ยืนยันการชำระเงินแล้ว"),
                    order_status::STATUS_PREPARING => Some("กำลังแพ็คพัสดุเตรียมจัดส่ง"),
                    order_status::STATUS_SHIPPED => Some("ส่งมอบพัสดุให้บริษัทขนส่งแล้ว"),
                    order_status::STATUS_DELIVERED => Some("พัสดุจัดส่งสำเร็จแล้ว"),
                    order_status::STATUS_CANCELLED => Some("คำสั่งซื้อถูกยกเลิก"),
                    _ => None,
                };

                if let Some(message) = message {
                    if let Err(error) = self
                        .notification_repo
                        .create_for_user(
                            user_id,
                            "อัปเดตสถานะออเดอร์".to_string(),
                            format!("ออเดอร์ {}: {}", order.order_id, message),
                            Some(order.id),
                        )
                        .await
                    {
                        tracing::error!("Failed to create user notification: {:?}", error);
                    }
                }
            }

            let cache_key = format!("orders:{}", user_id);
            crate::application::cache::invalidate(redis, &[&cache_key]).await;
        }

        Ok(order)
    }
}
