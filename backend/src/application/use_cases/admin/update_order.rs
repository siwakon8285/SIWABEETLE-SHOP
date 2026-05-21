use crate::application::utils::order_status;
use crate::domain::entities::order::Order;
use crate::domain::repositories::admin_repository::AdminRepository;
use crate::domain::repositories::app_notification_repo::AppNotificationRepository;
use crate::errors::AppError;
use uuid::Uuid;

const MIN_TRACKING_LENGTH: usize = 4;
const MAX_TRACKING_LENGTH: usize = 64;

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

        let normalized_status = match status.map(str::trim).filter(|value| !value.is_empty()) {
            Some(status) => Some(order_status::canonicalize_status(status)?),
            None => None,
        };
        let clean_tracking = tracking_number.map(str::trim);
        let clean_carrier = carrier.map(str::trim);
        let canonical_carrier = match clean_carrier {
            Some(value) if !value.is_empty() => Some(canonicalize_carrier(value)?),
            Some(_) => Some(""),
            None => None,
        };

        validate_tracking_fields(clean_tracking)?;

        let effective_status = normalized_status.unwrap_or(current_order.status.as_str());
        let effective_tracking = match clean_tracking {
            Some("") => None,
            Some(value) => Some(value),
            None => current_order.tracking_number.as_deref(),
        };
        let effective_carrier = match canonical_carrier {
            Some("") => None,
            Some(value) => Some(value),
            None => current_order.carrier.as_deref(),
        };

        if matches!(
            effective_status,
            order_status::STATUS_SHIPPED | order_status::STATUS_DELIVERED
        ) && (effective_tracking.is_none() || effective_carrier.is_none())
        {
            return Err(AppError::BadRequest(
                "Tracking number and carrier are required before marking an order as shipped"
                    .to_string(),
            ));
        }

        if let Some(s) = normalized_status {
            order_status::validate_transition(&current_order.status, s)?;
            self.repo.update_order_status(order_id, s).await?;
        }
        if let Some(t) = clean_tracking {
            self.repo.update_order_tracking(order_id, t).await?;
        }
        if let Some(c) = canonical_carrier {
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

fn validate_tracking_fields(tracking_number: Option<&str>) -> Result<(), AppError> {
    if let Some(tracking) = tracking_number {
        if !tracking.is_empty() {
            let len = tracking.chars().count();
            if !(MIN_TRACKING_LENGTH..=MAX_TRACKING_LENGTH).contains(&len) {
                return Err(AppError::BadRequest(
                    "Tracking number must be between 4 and 64 characters".to_string(),
                ));
            }

            if !tracking
                .chars()
                .all(|ch| ch.is_ascii_alphanumeric() || matches!(ch, '-' | '_'))
            {
                return Err(AppError::BadRequest(
                    "Tracking number contains unsupported characters".to_string(),
                ));
            }
        }
    }

    Ok(())
}

fn canonicalize_carrier(carrier: &str) -> Result<&'static str, AppError> {
    match carrier {
        "thailand_post" | "thailand-post" => Ok("thailand_post"),
        "kerry" => Ok("kerry"),
        "flash" => Ok("flash"),
        "jt" | "jnt" => Ok("jt"),
        "other" => Ok("other"),
        _ => Err(AppError::BadRequest("Invalid carrier".to_string())),
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::application::dtos::admin_dtos::{
        AnalyticsActionQueue, LowStockProduct, OrderStatusBreakdown, RevenueTrendPoint, TopProduct,
    };
    use crate::application::dtos::order_snapshot_dtos::OrderDeliverySnapshot;
    use crate::domain::entities::{
        audit_log::AuditLog,
        notification::Notification,
        order::{Order, OrderItem},
        product::Product,
        profile::Profile,
    };
    use crate::domain::repositories::admin_repository::{
        ArchiveOrderCommand, ArchiveOrderResult, CreateProductInput,
    };
    use async_trait::async_trait;
    use chrono::Utc;
    use rust_decimal::Decimal;
    use std::sync::Mutex;

    struct MockAdminRepository {
        current_order: Mutex<Order>,
        status_updates: Mutex<Vec<String>>,
        tracking_updates: Mutex<Vec<String>>,
        carrier_updates: Mutex<Vec<String>>,
    }

    impl MockAdminRepository {
        fn new(current_order: Order) -> Self {
            Self {
                current_order: Mutex::new(current_order),
                status_updates: Mutex::new(Vec::new()),
                tracking_updates: Mutex::new(Vec::new()),
                carrier_updates: Mutex::new(Vec::new()),
            }
        }
    }

    #[async_trait]
    impl AdminRepository for MockAdminRepository {
        async fn get_profile(&self, _user_id: Uuid) -> Result<Option<Profile>, AppError> {
            Err(AppError::Internal("unused mock method".to_string()))
        }

        async fn update_stock(
            &self,
            _admin_id: Uuid,
            _product_id: i32,
            _stock: i32,
        ) -> Result<Option<Product>, AppError> {
            Err(AppError::Internal("unused mock method".to_string()))
        }

        async fn create_product(
            &self,
            _input: CreateProductInput<'_>,
        ) -> Result<Product, AppError> {
            Err(AppError::Internal("unused mock method".to_string()))
        }

        async fn update_product_field(
            &self,
            _product_id: i32,
            _field: &str,
            _value: &str,
        ) -> Result<(), AppError> {
            Err(AppError::Internal("unused mock method".to_string()))
        }

        async fn update_product_price(
            &self,
            _product_id: i32,
            _price: Decimal,
        ) -> Result<(), AppError> {
            Err(AppError::Internal("unused mock method".to_string()))
        }

        async fn update_product_stock(
            &self,
            _admin_id: Uuid,
            _product_id: i32,
            _stock: i32,
        ) -> Result<(), AppError> {
            Err(AppError::Internal("unused mock method".to_string()))
        }

        async fn get_product_by_id(&self, _product_id: i32) -> Result<Option<Product>, AppError> {
            Err(AppError::Internal("unused mock method".to_string()))
        }

        async fn archive_product(
            &self,
            _admin_id: Uuid,
            _product_id: i32,
            _reason: Option<&str>,
        ) -> Result<(), AppError> {
            Err(AppError::Internal("unused mock method".to_string()))
        }

        async fn list_all_orders(&self) -> Result<Vec<Order>, AppError> {
            Err(AppError::Internal("unused mock method".to_string()))
        }

        async fn update_order_status(&self, _order_id: &str, status: &str) -> Result<(), AppError> {
            self.status_updates
                .lock()
                .expect("status mutex poisoned")
                .push(status.to_string());
            self.current_order
                .lock()
                .expect("order mutex poisoned")
                .status = status.to_string();
            Ok(())
        }

        async fn update_order_tracking(
            &self,
            _order_id: &str,
            tracking: &str,
        ) -> Result<(), AppError> {
            self.tracking_updates
                .lock()
                .expect("tracking mutex poisoned")
                .push(tracking.to_string());
            self.current_order
                .lock()
                .expect("order mutex poisoned")
                .tracking_number = if tracking.is_empty() {
                None
            } else {
                Some(tracking.to_string())
            };
            Ok(())
        }

        async fn update_order_carrier(
            &self,
            _order_id: &str,
            carrier: &str,
        ) -> Result<(), AppError> {
            self.carrier_updates
                .lock()
                .expect("carrier mutex poisoned")
                .push(carrier.to_string());
            self.current_order
                .lock()
                .expect("order mutex poisoned")
                .carrier = if carrier.is_empty() {
                None
            } else {
                Some(carrier.to_string())
            };
            Ok(())
        }

        async fn get_order_by_order_id(&self, _order_id: &str) -> Result<Option<Order>, AppError> {
            Ok(Some(
                self.current_order
                    .lock()
                    .expect("order mutex poisoned")
                    .clone(),
            ))
        }

        async fn get_order_for_archive(&self, _order_id: &str) -> Result<Option<Order>, AppError> {
            Err(AppError::Internal("unused mock method".to_string()))
        }

        async fn get_order_items(&self, _order_uuid: Uuid) -> Result<Vec<OrderItem>, AppError> {
            Err(AppError::Internal("unused mock method".to_string()))
        }

        async fn get_delivery_info(
            &self,
            _user_id: Uuid,
        ) -> Result<Option<OrderDeliverySnapshot>, AppError> {
            Err(AppError::Internal("unused mock method".to_string()))
        }

        async fn archive_order(
            &self,
            _command: ArchiveOrderCommand<'_>,
        ) -> Result<ArchiveOrderResult, AppError> {
            Err(AppError::Internal("unused mock method".to_string()))
        }

        async fn review_payment_slip(
            &self,
            _order_id: &str,
            _approved: bool,
            _rejection_reason: Option<&str>,
        ) -> Result<Order, AppError> {
            Err(AppError::Internal("unused mock method".to_string()))
        }

        async fn get_total_stats(&self) -> Result<(i64, Decimal), AppError> {
            Err(AppError::Internal("unused mock method".to_string()))
        }

        async fn get_today_stats(&self, _today: &str) -> Result<(i64, Decimal), AppError> {
            Err(AppError::Internal("unused mock method".to_string()))
        }

        async fn get_month_stats(&self, _month: &str) -> Result<(i64, Decimal), AppError> {
            Err(AppError::Internal("unused mock method".to_string()))
        }

        async fn get_top_products(&self, _limit: i32) -> Result<Vec<TopProduct>, AppError> {
            Err(AppError::Internal("unused mock method".to_string()))
        }

        async fn get_revenue_trend(&self, _days: i32) -> Result<Vec<RevenueTrendPoint>, AppError> {
            Err(AppError::Internal("unused mock method".to_string()))
        }

        async fn get_order_status_breakdown(&self) -> Result<Vec<OrderStatusBreakdown>, AppError> {
            Err(AppError::Internal("unused mock method".to_string()))
        }

        async fn get_low_stock_products(
            &self,
            _threshold: i32,
            _limit: i32,
        ) -> Result<Vec<LowStockProduct>, AppError> {
            Err(AppError::Internal("unused mock method".to_string()))
        }

        async fn get_action_queue(
            &self,
            _low_stock_threshold: i32,
        ) -> Result<AnalyticsActionQueue, AppError> {
            Err(AppError::Internal("unused mock method".to_string()))
        }

        async fn log_action(
            &self,
            _admin_id: Uuid,
            _action: &str,
            _target_type: &str,
            _target_id: &str,
            _details: serde_json::Value,
        ) -> Result<(), AppError> {
            Ok(())
        }

        async fn list_audit_logs(&self, _limit: i32) -> Result<Vec<AuditLog>, AppError> {
            Err(AppError::Internal("unused mock method".to_string()))
        }

        async fn update_totp_secret(
            &self,
            _user_id: Uuid,
            _encrypted_secret: &str,
        ) -> Result<(), AppError> {
            Err(AppError::Internal("unused mock method".to_string()))
        }

        async fn enable_totp(&self, _user_id: Uuid) -> Result<(), AppError> {
            Err(AppError::Internal("unused mock method".to_string()))
        }
    }

    struct MockNotificationRepository;

    #[async_trait]
    impl AppNotificationRepository for MockNotificationRepository {
        async fn get_for_user(
            &self,
            _user_id: Uuid,
            _limit: i64,
        ) -> Result<Vec<Notification>, AppError> {
            Err(AppError::Internal("unused mock method".to_string()))
        }

        async fn get_for_admin(&self, _limit: i64) -> Result<Vec<Notification>, AppError> {
            Err(AppError::Internal("unused mock method".to_string()))
        }

        async fn mark_as_read(&self, _id: Uuid, _user_id: Option<Uuid>) -> Result<(), AppError> {
            Err(AppError::Internal("unused mock method".to_string()))
        }

        async fn mark_all_as_read(&self, _user_id: Option<Uuid>) -> Result<u64, AppError> {
            Err(AppError::Internal("unused mock method".to_string()))
        }

        async fn create_for_admin(
            &self,
            _title: String,
            _message: String,
            _order_id: Option<Uuid>,
        ) -> Result<Notification, AppError> {
            Err(AppError::Internal("unused mock method".to_string()))
        }

        async fn create_for_user(
            &self,
            user_id: Uuid,
            title: String,
            message: String,
            order_id: Option<Uuid>,
        ) -> Result<Notification, AppError> {
            Ok(Notification {
                id: Uuid::new_v4(),
                user_id: Some(user_id),
                title,
                message,
                order_id,
                is_read: false,
                created_at: Utc::now(),
            })
        }
    }

    fn preparing_order() -> Order {
        Order {
            id: Uuid::new_v4(),
            order_id: "order-1".to_string(),
            user_id: Some(Uuid::new_v4()),
            subtotal: Decimal::new(100, 0),
            shipping: Decimal::new(10, 0),
            total: Decimal::new(110, 0),
            status: order_status::STATUS_PREPARING.to_string(),
            tracking_number: None,
            carrier: None,
            note: None,
            payment_amount: None,
            paid_at: None,
            transfer_slip_url: None,
            transfer_slip_uploaded_at: None,
            payment_rejection_reason: None,
            snapshot_name: None,
            snapshot_phone: None,
            snapshot_address: None,
            snapshot_note: None,
            archived_at: None,
            archived_by: None,
            archive_reason: None,
            stock_restored_at: None,
            created_at: None,
            updated_at: None,
        }
    }

    fn shipped_order() -> Order {
        Order {
            status: order_status::STATUS_SHIPPED.to_string(),
            tracking_number: Some("TH123456789".to_string()),
            carrier: Some("thailand_post".to_string()),
            ..preparing_order()
        }
    }

    #[tokio::test]
    async fn execute_rejects_shipped_without_tracking() {
        let use_case = AdminUpdateOrderUseCase::new(
            MockAdminRepository::new(preparing_order()),
            MockNotificationRepository,
        );

        let result = use_case
            .execute(
                Uuid::new_v4(),
                "order-1",
                Some(order_status::STATUS_SHIPPED),
                None,
                None,
                &None,
            )
            .await;

        assert!(matches!(result, Err(AppError::BadRequest(_))));
    }

    #[tokio::test]
    async fn execute_saves_tracking_and_marks_shipped() {
        let use_case = AdminUpdateOrderUseCase::new(
            MockAdminRepository::new(preparing_order()),
            MockNotificationRepository,
        );

        let result = use_case
            .execute(
                Uuid::new_v4(),
                "order-1",
                Some(order_status::STATUS_SHIPPED),
                Some(" TH123456789 "),
                Some("kerry"),
                &None,
            )
            .await
            .expect("tracking update should succeed");

        assert_eq!(result.status, order_status::STATUS_SHIPPED);
        assert_eq!(result.tracking_number.as_deref(), Some("TH123456789"));
        assert_eq!(result.carrier.as_deref(), Some("kerry"));
    }

    #[tokio::test]
    async fn execute_rejects_clearing_tracking_for_shipped_order() {
        let use_case = AdminUpdateOrderUseCase::new(
            MockAdminRepository::new(shipped_order()),
            MockNotificationRepository,
        );

        let result = use_case
            .execute(Uuid::new_v4(), "order-1", None, Some(""), None, &None)
            .await;

        assert!(matches!(result, Err(AppError::BadRequest(_))));
    }

    #[tokio::test]
    async fn execute_rejects_clearing_carrier_for_shipped_order() {
        let use_case = AdminUpdateOrderUseCase::new(
            MockAdminRepository::new(shipped_order()),
            MockNotificationRepository,
        );

        let result = use_case
            .execute(Uuid::new_v4(), "order-1", None, None, Some(""), &None)
            .await;

        assert!(matches!(result, Err(AppError::BadRequest(_))));
    }

    #[test]
    fn validate_tracking_fields_rejects_invalid_carrier() {
        assert!(matches!(
            canonicalize_carrier("unknown-carrier"),
            Err(AppError::BadRequest(_))
        ));
    }
}
