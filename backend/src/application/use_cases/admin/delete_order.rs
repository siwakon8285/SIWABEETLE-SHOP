use crate::application::cache;
use crate::application::utils::order_status::{
    STATUS_CANCELLED, STATUS_CONFIRMED, STATUS_PENDING_CONFIRMATION, STATUS_PENDING_PAYMENT,
    STATUS_PREPARING,
};
use crate::domain::entities::order::Order;
use crate::domain::repositories::admin_repository::{AdminRepository, ArchiveOrderCommand};
use crate::errors::AppError;
use redis::aio::ConnectionManager;
use uuid::Uuid;

pub struct AdminDeleteOrderUseCase<R: AdminRepository> {
    repo: R,
    redis: Option<ConnectionManager>,
}

impl<R: AdminRepository> AdminDeleteOrderUseCase<R> {
    pub fn new(repo: R, redis: Option<ConnectionManager>) -> Self {
        Self { repo, redis }
    }

    pub async fn execute(&self, admin_id: Uuid, order_id: &str) -> Result<(), AppError> {
        let order = self
            .repo
            .get_order_for_archive(order_id)
            .await?
            .ok_or_else(|| AppError::NotFound("Order not found".to_string()))?;

        if order.archived_at.is_some() {
            if let Some(user_id) = order.user_id {
                let user_orders_key = format!("orders:{user_id}");
                cache::invalidate(&self.redis, &[&user_orders_key]).await;
            }
            return Ok(());
        }

        let should_restock = should_restock_on_archive(&order);
        let archived_status = if should_restock {
            STATUS_CANCELLED
        } else {
            order.status.as_str()
        };

        let result = self
            .repo
            .archive_order(ArchiveOrderCommand {
                admin_id,
                order_id,
                expected_status: order.status.as_str(),
                should_restock,
                archived_status,
                reason: "admin_archive",
            })
            .await?;
        let already_archived = result.already_archived;
        let order = result.order;

        if let Some(user_id) = order.user_id {
            let user_orders_key = format!("orders:{user_id}");
            cache::invalidate(&self.redis, &[&user_orders_key]).await;
        }

        if already_archived {
            return Ok(());
        }

        if result.restocked {
            let mut keys = vec![
                "products:all".to_string(),
                "products:category:adult".to_string(),
                "products:category:larva".to_string(),
                "products:category:set".to_string(),
                "products:category:accessory".to_string(),
            ];
            keys.extend(
                result
                    .affected_product_ids
                    .iter()
                    .map(|product_id| format!("products:id:{product_id}")),
            );
            let key_refs = keys.iter().map(String::as_str).collect::<Vec<_>>();
            cache::invalidate(&self.redis, &key_refs).await;
        }

        Ok(())
    }
}

fn should_restock_on_archive(order: &Order) -> bool {
    matches!(
        order.status.as_str(),
        STATUS_PENDING_PAYMENT | STATUS_PENDING_CONFIRMATION | STATUS_CONFIRMED | STATUS_PREPARING
    ) && order.stock_restored_at.is_none()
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
        order::{Order, OrderItem},
        product::Product,
        profile::Profile,
    };
    use crate::domain::repositories::admin_repository::{
        ArchiveOrderCommand, ArchiveOrderResult, CreateProductInput,
    };
    use async_trait::async_trait;
    use rust_decimal::Decimal;
    use std::sync::Mutex;

    struct MockAdminRepository {
        result: Mutex<Option<Result<ArchiveOrderResult, AppError>>>,
        order: Mutex<Option<Result<Option<Order>, AppError>>>,
        archived_calls: Mutex<Vec<(Uuid, String, bool, String)>>,
    }

    #[async_trait]
    impl AdminRepository for MockAdminRepository {
        async fn get_profile(&self, _user_id: Uuid) -> Result<Option<Profile>, AppError> {
            unused()
        }

        async fn update_stock(
            &self,
            _admin_id: Uuid,
            _product_id: i32,
            _stock: i32,
        ) -> Result<Option<Product>, AppError> {
            unused()
        }

        async fn create_product(
            &self,
            _input: CreateProductInput<'_>,
        ) -> Result<Product, AppError> {
            unused()
        }

        async fn update_product_field(
            &self,
            _product_id: i32,
            _field: &str,
            _value: &str,
        ) -> Result<(), AppError> {
            unused()
        }

        async fn update_product_price(
            &self,
            _product_id: i32,
            _price: Decimal,
        ) -> Result<(), AppError> {
            unused()
        }

        async fn update_product_stock(
            &self,
            _admin_id: Uuid,
            _product_id: i32,
            _stock: i32,
        ) -> Result<(), AppError> {
            unused()
        }

        async fn get_product_by_id(&self, _product_id: i32) -> Result<Option<Product>, AppError> {
            unused()
        }

        async fn archive_product(
            &self,
            _admin_id: Uuid,
            _product_id: i32,
            _reason: Option<&str>,
        ) -> Result<(), AppError> {
            unused()
        }

        async fn list_all_orders(&self) -> Result<Vec<Order>, AppError> {
            unused()
        }

        async fn update_order_status(
            &self,
            _order_id: &str,
            _status: &str,
        ) -> Result<(), AppError> {
            unused()
        }

        async fn update_order_tracking(
            &self,
            _order_id: &str,
            _tracking: &str,
        ) -> Result<(), AppError> {
            unused()
        }

        async fn update_order_carrier(
            &self,
            _order_id: &str,
            _carrier: &str,
        ) -> Result<(), AppError> {
            unused()
        }

        async fn get_order_by_order_id(&self, _order_id: &str) -> Result<Option<Order>, AppError> {
            unused()
        }

        async fn get_order_items(&self, _order_uuid: Uuid) -> Result<Vec<OrderItem>, AppError> {
            unused()
        }

        async fn get_delivery_info(
            &self,
            _user_id: Uuid,
        ) -> Result<Option<OrderDeliverySnapshot>, AppError> {
            unused()
        }

        async fn get_order_for_archive(&self, _order_id: &str) -> Result<Option<Order>, AppError> {
            self.order
                .lock()
                .expect("order mutex poisoned")
                .take()
                .expect("order should be configured")
        }

        async fn archive_order(
            &self,
            command: ArchiveOrderCommand<'_>,
        ) -> Result<ArchiveOrderResult, AppError> {
            self.archived_calls
                .lock()
                .expect("archived calls mutex poisoned")
                .push((
                    command.admin_id,
                    command.order_id.to_string(),
                    command.should_restock,
                    command.archived_status.to_string(),
                ));
            self.result
                .lock()
                .expect("result mutex poisoned")
                .take()
                .expect("archive result should be configured")
        }

        async fn review_payment_slip(
            &self,
            _order_id: &str,
            _approved: bool,
            _rejection_reason: Option<&str>,
        ) -> Result<Order, AppError> {
            unused()
        }

        async fn get_total_stats(&self) -> Result<(i64, Decimal), AppError> {
            unused()
        }

        async fn get_today_stats(&self, _today: &str) -> Result<(i64, Decimal), AppError> {
            unused()
        }

        async fn get_month_stats(&self, _month: &str) -> Result<(i64, Decimal), AppError> {
            unused()
        }

        async fn get_top_products(&self, _limit: i32) -> Result<Vec<TopProduct>, AppError> {
            unused()
        }

        async fn get_revenue_trend(&self, _days: i32) -> Result<Vec<RevenueTrendPoint>, AppError> {
            unused()
        }

        async fn get_order_status_breakdown(&self) -> Result<Vec<OrderStatusBreakdown>, AppError> {
            unused()
        }

        async fn get_low_stock_products(
            &self,
            _threshold: i32,
            _limit: i32,
        ) -> Result<Vec<LowStockProduct>, AppError> {
            unused()
        }

        async fn get_action_queue(
            &self,
            _low_stock_threshold: i32,
        ) -> Result<AnalyticsActionQueue, AppError> {
            unused()
        }

        async fn log_action(
            &self,
            _admin_id: Uuid,
            _action: &str,
            _target_type: &str,
            _target_id: &str,
            _details: serde_json::Value,
        ) -> Result<(), AppError> {
            unused()
        }

        async fn list_audit_logs(&self, _limit: i32) -> Result<Vec<AuditLog>, AppError> {
            unused()
        }

        async fn update_totp_secret(
            &self,
            _user_id: Uuid,
            _encrypted_secret: &str,
        ) -> Result<(), AppError> {
            unused()
        }

        async fn enable_totp(&self, _user_id: Uuid) -> Result<(), AppError> {
            unused()
        }
    }

    fn unused<T>() -> Result<T, AppError> {
        Err(AppError::Internal("unused mock method".to_string()))
    }

    fn order(user_id: Uuid) -> Order {
        Order {
            id: Uuid::new_v4(),
            order_id: "order-1".to_string(),
            user_id: Some(user_id),
            subtotal: Decimal::new(100, 0),
            shipping: Decimal::new(100, 0),
            total: Decimal::new(200, 0),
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

    fn repo_with(result: ArchiveOrderResult) -> MockAdminRepository {
        MockAdminRepository {
            order: Mutex::new(Some(Ok(Some(result.order.clone())))),
            result: Mutex::new(Some(Ok(result))),
            archived_calls: Mutex::new(Vec::new()),
        }
    }

    #[tokio::test]
    async fn execute_archives_order_through_repository() {
        let admin_id = Uuid::new_v4();
        let user_id = Uuid::new_v4();
        let repo = repo_with(ArchiveOrderResult {
            order: order(user_id),
            restocked: true,
            affected_product_ids: vec![1, 2],
            already_archived: false,
        });
        let use_case = AdminDeleteOrderUseCase::new(repo, None);

        use_case
            .execute(admin_id, "order-1")
            .await
            .expect("archive should succeed");

        assert_eq!(
            use_case
                .repo
                .archived_calls
                .lock()
                .expect("archived calls mutex poisoned")
                .as_slice(),
            &[(
                admin_id,
                "order-1".to_string(),
                true,
                "cancelled".to_string()
            )]
        );
    }

    #[tokio::test]
    async fn execute_archives_shipped_order_without_restocking() {
        let admin_id = Uuid::new_v4();
        let user_id = Uuid::new_v4();
        let mut shipped_order = order(user_id);
        shipped_order.status = "shipped".to_string();
        let repo = repo_with(ArchiveOrderResult {
            order: shipped_order,
            restocked: false,
            affected_product_ids: Vec::new(),
            already_archived: false,
        });
        let use_case = AdminDeleteOrderUseCase::new(repo, None);

        use_case
            .execute(admin_id, "order-1")
            .await
            .expect("archive should succeed");

        assert_eq!(
            use_case
                .repo
                .archived_calls
                .lock()
                .expect("archived calls mutex poisoned")
                .as_slice(),
            &[(
                admin_id,
                "order-1".to_string(),
                false,
                "shipped".to_string()
            )]
        );
    }

    #[tokio::test]
    async fn execute_treats_already_archived_as_success_without_restock_requirement() {
        let admin_id = Uuid::new_v4();
        let user_id = Uuid::new_v4();
        let repo = repo_with(ArchiveOrderResult {
            order: order(user_id),
            restocked: false,
            affected_product_ids: Vec::new(),
            already_archived: true,
        });
        let use_case = AdminDeleteOrderUseCase::new(repo, None);

        use_case
            .execute(admin_id, "order-1")
            .await
            .expect("already archived order should be idempotent");

        assert_eq!(
            use_case
                .repo
                .archived_calls
                .lock()
                .expect("archived calls mutex poisoned")
                .len(),
            1
        );
    }
}
