use crate::application::cache;
use crate::domain::repositories::admin_repository::AdminRepository;
use crate::errors::AppError;
use redis::aio::ConnectionManager;
use uuid::Uuid;

pub struct DeleteProductUseCase<R: AdminRepository> {
    repo: R,
    redis: Option<ConnectionManager>,
}

impl<R: AdminRepository> DeleteProductUseCase<R> {
    pub fn new(repo: R, redis: Option<ConnectionManager>) -> Self {
        Self { repo, redis }
    }

    pub async fn execute(&self, admin_id: Uuid, product_id: i32) -> Result<bool, AppError> {
        self.repo
            .archive_product(admin_id, product_id, Some("admin_archive"))
            .await?;
        self.repo
            .log_action(
                admin_id,
                "archive_product",
                "product",
                &product_id.to_string(),
                serde_json::json!({}),
            )
            .await?;

        let product_key = format!("products:id:{}", product_id);
        cache::invalidate(
            &self.redis,
            &[
                "products:all",
                "products:category:adult",
                "products:category:larva",
                "products:category:set",
                "products:category:accessory",
                &product_key,
            ],
        )
        .await;

        Ok(true)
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
        archived_products: Mutex<Vec<(Uuid, i32)>>,
        logged_actions: Mutex<Vec<String>>,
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
            admin_id: Uuid,
            product_id: i32,
            _reason: Option<&str>,
        ) -> Result<(), AppError> {
            self.archived_products
                .lock()
                .expect("archived products mutex poisoned")
                .push((admin_id, product_id));
            Ok(())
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

        async fn get_order_for_archive(&self, _order_id: &str) -> Result<Option<Order>, AppError> {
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

        async fn archive_order(
            &self,
            _command: ArchiveOrderCommand<'_>,
        ) -> Result<ArchiveOrderResult, AppError> {
            unused()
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
            action: &str,
            _target_type: &str,
            _target_id: &str,
            _details: serde_json::Value,
        ) -> Result<(), AppError> {
            self.logged_actions
                .lock()
                .expect("logged actions mutex poisoned")
                .push(action.to_string());
            Ok(())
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

    #[tokio::test]
    async fn execute_archives_product_instead_of_hard_deleting() {
        let admin_id = Uuid::new_v4();
        let repo = MockAdminRepository {
            archived_products: Mutex::new(Vec::new()),
            logged_actions: Mutex::new(Vec::new()),
        };
        let use_case = DeleteProductUseCase::new(repo, None);

        let result = use_case
            .execute(admin_id, 42)
            .await
            .expect("product archive should succeed");

        assert!(result);
        assert_eq!(
            use_case
                .repo
                .archived_products
                .lock()
                .expect("archived products mutex poisoned")
                .as_slice(),
            &[(admin_id, 42)]
        );
        assert_eq!(
            use_case
                .repo
                .logged_actions
                .lock()
                .expect("logged actions mutex poisoned")
                .as_slice(),
            &["archive_product".to_string()]
        );
    }
}
