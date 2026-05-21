use crate::domain::repositories::app_notification_repo::AppNotificationRepository;
use crate::domain::repositories::order_repository::OrderRepository;
use crate::errors::AppError;
use uuid::Uuid;

pub struct SubmitPaymentSlipUseCase<O: OrderRepository, N: AppNotificationRepository> {
    order_repo: O,
    notification_repo: N,
}

impl<O: OrderRepository, N: AppNotificationRepository> SubmitPaymentSlipUseCase<O, N> {
    pub fn new(order_repo: O, notification_repo: N) -> Self {
        Self {
            order_repo,
            notification_repo,
        }
    }

    pub async fn execute(
        &self,
        user_id: Uuid,
        order_id_str: &str,
        slip_url: &str,
        redis: &Option<redis::aio::ConnectionManager>,
    ) -> Result<(), AppError> {
        if slip_url.trim().is_empty() {
            return Err(AppError::BadRequest("Payment slip is required".to_string()));
        }

        self.validate_order(user_id, order_id_str).await?;

        let (order, _) = self
            .order_repo
            .get_order_with_items(order_id_str, user_id)
            .await?
            .ok_or_else(|| AppError::NotFound("Order not found".to_string()))?;

        if order.user_id != Some(user_id) {
            return Err(AppError::Forbidden("You do not own this order".to_string()));
        }

        if order.status != "pending_payment" {
            return Err(AppError::Conflict(
                "Payment slip can only be uploaded for pending payment orders".to_string(),
            ));
        }

        self.order_repo
            .update_payment_slip(order.id, slip_url)
            .await?;
        self.order_repo
            .update_status(order.id, "pending_confirmation")
            .await?;

        if let Err(error) = self
            .notification_repo
            .create_for_admin(
                "New payment slip".to_string(),
                format!(
                    "Order {} uploaded a payment slip for review",
                    order.order_id
                ),
                Some(order.id),
            )
            .await
        {
            tracing::error!(
                "Failed to create admin payment slip notification: {:?}",
                error
            );
        }

        let cache_key = format!("orders:{}", user_id);
        crate::application::cache::invalidate(redis, &[&cache_key]).await;

        Ok(())
    }

    pub async fn validate_order(&self, user_id: Uuid, order_id_str: &str) -> Result<(), AppError> {
        let (order, _) = self
            .order_repo
            .get_order_with_items(order_id_str, user_id)
            .await?
            .ok_or_else(|| AppError::NotFound("Order not found".to_string()))?;

        if order.user_id != Some(user_id) {
            return Err(AppError::Forbidden("You do not own this order".to_string()));
        }

        if order.status != "pending_payment" {
            return Err(AppError::Conflict(
                "Payment slip can only be uploaded for pending payment orders".to_string(),
            ));
        }

        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::domain::entities::{
        notification::Notification,
        order::{Order, OrderItem},
    };
    use crate::domain::repositories::order_repository::CreateOrderInput;
    use async_trait::async_trait;
    use chrono::Utc;
    use rust_decimal::Decimal;
    use std::sync::Mutex;

    struct MockOrderRepository {
        order: Option<Order>,
        updated_slip: Mutex<Option<String>>,
        updated_status: Mutex<Option<String>>,
    }

    impl MockOrderRepository {
        fn new(order: Option<Order>) -> Self {
            Self {
                order,
                updated_slip: Mutex::new(None),
                updated_status: Mutex::new(None),
            }
        }
    }

    #[async_trait]
    impl OrderRepository for MockOrderRepository {
        async fn create_order_with_items(
            &self,
            _input: CreateOrderInput<'_>,
        ) -> Result<Order, AppError> {
            Err(AppError::Internal("unused mock method".to_string()))
        }

        async fn list_by_user(&self, _user_id: Uuid) -> Result<Vec<Order>, AppError> {
            Err(AppError::Internal("unused mock method".to_string()))
        }

        async fn get_order_with_items(
            &self,
            _order_id: &str,
            _user_id: Uuid,
        ) -> Result<Option<(Order, Vec<OrderItem>)>, AppError> {
            Ok(self.order.clone().map(|order| (order, Vec::new())))
        }

        async fn update_status(&self, _order_id: Uuid, new_status: &str) -> Result<(), AppError> {
            *self.updated_status.lock().expect("status mutex poisoned") =
                Some(new_status.to_string());
            Ok(())
        }

        async fn update_payment_slip(
            &self,
            _order_id: Uuid,
            slip_url: &str,
        ) -> Result<(), AppError> {
            *self.updated_slip.lock().expect("slip mutex poisoned") = Some(slip_url.to_string());
            Ok(())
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
            title: String,
            message: String,
            order_id: Option<Uuid>,
        ) -> Result<Notification, AppError> {
            Ok(Notification {
                id: Uuid::new_v4(),
                user_id: None,
                title,
                message,
                order_id,
                is_read: false,
                created_at: Utc::now(),
            })
        }

        async fn create_for_user(
            &self,
            _user_id: Uuid,
            _title: String,
            _message: String,
            _order_id: Option<Uuid>,
        ) -> Result<Notification, AppError> {
            Err(AppError::Internal("unused mock method".to_string()))
        }
    }

    fn pending_order(user_id: Uuid) -> Order {
        Order {
            id: Uuid::new_v4(),
            order_id: "order-1".to_string(),
            user_id: Some(user_id),
            subtotal: Decimal::new(100, 0),
            shipping: Decimal::new(10, 0),
            total: Decimal::new(110, 0),
            status: "pending_payment".to_string(),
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

    #[tokio::test]
    async fn execute_updates_slip_and_marks_order_pending_confirmation() {
        let user_id = Uuid::new_v4();
        let order_repo = MockOrderRepository::new(Some(pending_order(user_id)));
        let use_case = SubmitPaymentSlipUseCase::new(order_repo, MockNotificationRepository);

        use_case
            .execute(user_id, "order-1", "https://example.com/slip.png", &None)
            .await
            .expect("payment slip upload should succeed");

        assert_eq!(
            use_case
                .order_repo
                .updated_slip
                .lock()
                .expect("slip mutex poisoned")
                .as_deref(),
            Some("https://example.com/slip.png")
        );
        assert_eq!(
            use_case
                .order_repo
                .updated_status
                .lock()
                .expect("status mutex poisoned")
                .as_deref(),
            Some("pending_confirmation")
        );
    }

    #[tokio::test]
    async fn execute_rejects_empty_slip_url() {
        let user_id = Uuid::new_v4();
        let use_case = SubmitPaymentSlipUseCase::new(
            MockOrderRepository::new(Some(pending_order(user_id))),
            MockNotificationRepository,
        );

        let result = use_case.execute(user_id, "order-1", "   ", &None).await;

        assert!(matches!(result, Err(AppError::BadRequest(_))));
    }

    #[tokio::test]
    async fn validate_order_rejects_non_pending_payment_status() {
        let user_id = Uuid::new_v4();
        let mut order = pending_order(user_id);
        order.status = "confirmed".to_string();
        let use_case = SubmitPaymentSlipUseCase::new(
            MockOrderRepository::new(Some(order)),
            MockNotificationRepository,
        );

        let result = use_case.validate_order(user_id, "order-1").await;

        assert!(matches!(result, Err(AppError::Conflict(_))));
    }
}
