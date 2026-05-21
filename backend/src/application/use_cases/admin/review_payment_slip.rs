use crate::domain::entities::order::Order;
use crate::domain::repositories::admin_repository::AdminRepository;
use crate::domain::repositories::app_notification_repo::AppNotificationRepository;
use crate::errors::AppError;
use uuid::Uuid;

pub struct ReviewPaymentSlipUseCase<R: AdminRepository, N: AppNotificationRepository> {
    repo: R,
    notification_repo: N,
}

impl<R: AdminRepository, N: AppNotificationRepository> ReviewPaymentSlipUseCase<R, N> {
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
        approved: bool,
        rejection_reason: Option<&str>,
        redis: &Option<redis::aio::ConnectionManager>,
    ) -> Result<Order, AppError> {
        let current_order = self
            .repo
            .get_order_by_order_id(order_id)
            .await?
            .ok_or_else(|| AppError::NotFound("Order not found".to_string()))?;

        if current_order.status != "pending_confirmation" {
            return Err(AppError::Conflict(
                "Only pending confirmation orders can be reviewed".to_string(),
            ));
        }

        if current_order
            .transfer_slip_url
            .as_deref()
            .unwrap_or("")
            .is_empty()
        {
            return Err(AppError::BadRequest(
                "Order has no payment slip".to_string(),
            ));
        }

        let clean_reason = rejection_reason
            .map(str::trim)
            .filter(|value| !value.is_empty());
        if !approved && clean_reason.is_none() {
            return Err(AppError::BadRequest(
                "Rejection reason is required when rejecting a payment slip".to_string(),
            ));
        }

        let order = self
            .repo
            .review_payment_slip(order_id, approved, clean_reason)
            .await?;

        self.repo
            .log_action(
                admin_id,
                if approved {
                    "approve_payment_slip"
                } else {
                    "reject_payment_slip"
                },
                "order",
                order_id,
                serde_json::json!({
                    "approved": approved,
                    "rejection_reason": clean_reason,
                    "proof_uploaded": true,
                }),
            )
            .await?;

        if let Some(user_id) = order.user_id {
            let (title, message) = if approved {
                (
                    "Payment confirmed".to_string(),
                    format!("Order {} payment was confirmed", order.order_id),
                )
            } else {
                (
                    "Payment slip rejected".to_string(),
                    format!(
                        "Order {} payment slip was rejected: {}",
                        order.order_id,
                        clean_reason.unwrap_or("Please upload a new slip")
                    ),
                )
            };

            if let Err(error) = self
                .notification_repo
                .create_for_user(user_id, title, message, Some(order.id))
                .await
            {
                tracing::error!("Failed to create payment review notification: {:?}", error);
            }

            let cache_key = format!("orders:{}", user_id);
            crate::application::cache::invalidate(redis, &[&cache_key]).await;
        }

        Ok(order)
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
        current_order: Option<Order>,
        reviewed_order: Order,
        review_args: Mutex<Option<(bool, Option<String>)>>,
        audit_action: Mutex<Option<String>>,
        audit_details: Mutex<Option<serde_json::Value>>,
    }

    impl MockAdminRepository {
        fn new(current_order: Option<Order>, reviewed_order: Order) -> Self {
            Self {
                current_order,
                reviewed_order,
                review_args: Mutex::new(None),
                audit_action: Mutex::new(None),
                audit_details: Mutex::new(None),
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

        async fn update_order_status(
            &self,
            _order_id: &str,
            _status: &str,
        ) -> Result<(), AppError> {
            Err(AppError::Internal("unused mock method".to_string()))
        }

        async fn update_order_tracking(
            &self,
            _order_id: &str,
            _tracking: &str,
        ) -> Result<(), AppError> {
            Err(AppError::Internal("unused mock method".to_string()))
        }

        async fn update_order_carrier(
            &self,
            _order_id: &str,
            _carrier: &str,
        ) -> Result<(), AppError> {
            Err(AppError::Internal("unused mock method".to_string()))
        }

        async fn get_order_by_order_id(&self, _order_id: &str) -> Result<Option<Order>, AppError> {
            Ok(self.current_order.clone())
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
            approved: bool,
            rejection_reason: Option<&str>,
        ) -> Result<Order, AppError> {
            *self.review_args.lock().expect("review mutex poisoned") =
                Some((approved, rejection_reason.map(ToString::to_string)));
            Ok(self.reviewed_order.clone())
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
            action: &str,
            _target_type: &str,
            _target_id: &str,
            details: serde_json::Value,
        ) -> Result<(), AppError> {
            *self.audit_action.lock().expect("audit mutex poisoned") = Some(action.to_string());
            *self
                .audit_details
                .lock()
                .expect("audit details mutex poisoned") = Some(details);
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

    fn order_with_slip(user_id: Uuid) -> Order {
        Order {
            id: Uuid::new_v4(),
            order_id: "order-1".to_string(),
            user_id: Some(user_id),
            subtotal: Decimal::new(100, 0),
            shipping: Decimal::new(10, 0),
            total: Decimal::new(110, 0),
            status: "pending_confirmation".to_string(),
            tracking_number: None,
            carrier: None,
            note: None,
            payment_amount: None,
            paid_at: None,
            transfer_slip_url: Some("https://example.com/slip.png".to_string()),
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

    #[tokio::test]
    async fn execute_approves_pending_confirmation_order_with_slip() {
        let admin_id = Uuid::new_v4();
        let user_id = Uuid::new_v4();
        let current_order = order_with_slip(user_id);
        let mut reviewed_order = current_order.clone();
        reviewed_order.status = "confirmed".to_string();
        let repo = MockAdminRepository::new(Some(current_order), reviewed_order);
        let use_case = ReviewPaymentSlipUseCase::new(repo, MockNotificationRepository);

        let result = use_case
            .execute(admin_id, "order-1", true, None, &None)
            .await
            .expect("review should succeed");

        assert_eq!(result.status, "confirmed");
        assert_eq!(
            use_case
                .repo
                .review_args
                .lock()
                .expect("review mutex poisoned")
                .as_ref(),
            Some(&(true, None))
        );
        assert_eq!(
            use_case
                .repo
                .audit_action
                .lock()
                .expect("audit mutex poisoned")
                .as_deref(),
            Some("approve_payment_slip")
        );
        let audit_details = use_case
            .repo
            .audit_details
            .lock()
            .expect("audit details mutex poisoned")
            .clone()
            .expect("audit details should be recorded");
        assert_eq!(
            audit_details.get("proof_uploaded"),
            Some(&serde_json::json!(true))
        );
        assert!(audit_details.get("transfer_slip_url").is_none());
    }

    #[tokio::test]
    async fn execute_rejects_without_rejection_reason() {
        let admin_id = Uuid::new_v4();
        let user_id = Uuid::new_v4();
        let current_order = order_with_slip(user_id);
        let use_case = ReviewPaymentSlipUseCase::new(
            MockAdminRepository::new(Some(current_order.clone()), current_order),
            MockNotificationRepository,
        );

        let result = use_case
            .execute(admin_id, "order-1", false, Some("   "), &None)
            .await;

        assert!(matches!(result, Err(AppError::BadRequest(_))));
    }

    #[tokio::test]
    async fn execute_rejects_order_without_slip() {
        let admin_id = Uuid::new_v4();
        let user_id = Uuid::new_v4();
        let mut current_order = order_with_slip(user_id);
        current_order.transfer_slip_url = None;
        let use_case = ReviewPaymentSlipUseCase::new(
            MockAdminRepository::new(Some(current_order.clone()), current_order),
            MockNotificationRepository,
        );

        let result = use_case
            .execute(admin_id, "order-1", true, None, &None)
            .await;

        assert!(matches!(result, Err(AppError::BadRequest(_))));
    }

    #[tokio::test]
    async fn execute_rejects_non_pending_confirmation_order() {
        let admin_id = Uuid::new_v4();
        let user_id = Uuid::new_v4();
        let mut current_order = order_with_slip(user_id);
        current_order.status = "pending_payment".to_string();
        let use_case = ReviewPaymentSlipUseCase::new(
            MockAdminRepository::new(Some(current_order.clone()), current_order),
            MockNotificationRepository,
        );

        let result = use_case
            .execute(admin_id, "order-1", true, None, &None)
            .await;

        assert!(matches!(result, Err(AppError::Conflict(_))));
    }
}
