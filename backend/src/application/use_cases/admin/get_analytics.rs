use crate::application::dtos::admin_dtos::Analytics;
use crate::domain::repositories::admin_repository::AdminRepository;
use crate::errors::AppError;
use chrono::Utc;

const TREND_DAYS: i32 = 7;
const TOP_PRODUCT_LIMIT: i32 = 5;
const LOW_STOCK_THRESHOLD: i32 = 5;
const LOW_STOCK_LIMIT: i32 = 8;

pub struct GetAnalyticsUseCase<R: AdminRepository> {
    repo: R,
}

impl<R: AdminRepository> GetAnalyticsUseCase<R> {
    pub fn new(repo: R) -> Self {
        Self { repo }
    }

    pub async fn execute(&self) -> Result<Analytics, AppError> {
        let today = Utc::now().format("%Y-%m-%d").to_string();
        let month = Utc::now().format("%Y-%m").to_string();

        let total = self.repo.get_total_stats().await?;
        let today_stats = self.repo.get_today_stats(&today).await?;
        let month_stats = self.repo.get_month_stats(&month).await?;
        let top_products = self.repo.get_top_products(TOP_PRODUCT_LIMIT).await?;
        let revenue_trend = self.repo.get_revenue_trend(TREND_DAYS).await?;
        let status_breakdown = self.repo.get_order_status_breakdown().await?;
        let low_stock_products = self
            .repo
            .get_low_stock_products(LOW_STOCK_THRESHOLD, LOW_STOCK_LIMIT)
            .await?;
        let action_queue = self.repo.get_action_queue(LOW_STOCK_THRESHOLD).await?;

        Ok(Analytics {
            total_revenue: total.1,
            today_revenue: today_stats.1,
            month_revenue: month_stats.1,
            total_orders: total.0,
            today_orders: today_stats.0,
            month_orders: month_stats.0,
            top_products,
            revenue_trend,
            status_breakdown,
            low_stock_products,
            action_queue,
        })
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
    use uuid::Uuid;

    struct MockAdminRepository;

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
            Err(AppError::Internal("unused mock method".to_string()))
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
            Ok((10, Decimal::new(5000, 0)))
        }

        async fn get_today_stats(&self, _today: &str) -> Result<(i64, Decimal), AppError> {
            Ok((2, Decimal::new(800, 0)))
        }

        async fn get_month_stats(&self, _month: &str) -> Result<(i64, Decimal), AppError> {
            Ok((6, Decimal::new(3000, 0)))
        }

        async fn get_top_products(&self, limit: i32) -> Result<Vec<TopProduct>, AppError> {
            assert_eq!(limit, TOP_PRODUCT_LIMIT);
            Ok(vec![TopProduct {
                name: "กล่องเลี้ยงด้วง".to_string(),
                qty: 3,
                revenue: Decimal::new(840, 0),
            }])
        }

        async fn get_revenue_trend(&self, days: i32) -> Result<Vec<RevenueTrendPoint>, AppError> {
            assert_eq!(days, TREND_DAYS);
            Ok(vec![RevenueTrendPoint {
                date: "2026-05-10".to_string(),
                orders: 2,
                revenue: Decimal::new(800, 0),
            }])
        }

        async fn get_order_status_breakdown(&self) -> Result<Vec<OrderStatusBreakdown>, AppError> {
            Ok(vec![OrderStatusBreakdown {
                status: "pending_confirmation".to_string(),
                count: 1,
            }])
        }

        async fn get_low_stock_products(
            &self,
            threshold: i32,
            limit: i32,
        ) -> Result<Vec<LowStockProduct>, AppError> {
            assert_eq!(threshold, LOW_STOCK_THRESHOLD);
            assert_eq!(limit, LOW_STOCK_LIMIT);
            Ok(vec![LowStockProduct {
                id: 1,
                name: "กล่องเลี้ยงด้วง".to_string(),
                category: "accessory".to_string(),
                stock: 2,
            }])
        }

        async fn get_action_queue(
            &self,
            low_stock_threshold: i32,
        ) -> Result<AnalyticsActionQueue, AppError> {
            assert_eq!(low_stock_threshold, LOW_STOCK_THRESHOLD);
            Ok(AnalyticsActionQueue {
                pending_payment: 1,
                pending_confirmation: 2,
                preparing: 3,
                low_stock: 4,
            })
        }

        async fn log_action(
            &self,
            _admin_id: Uuid,
            _action: &str,
            _target_type: &str,
            _target_id: &str,
            _details: serde_json::Value,
        ) -> Result<(), AppError> {
            Err(AppError::Internal("unused mock method".to_string()))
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

    #[tokio::test]
    async fn execute_returns_reporting_sections() {
        let use_case = GetAnalyticsUseCase::new(MockAdminRepository);

        let analytics = use_case
            .execute()
            .await
            .expect("analytics should be returned");

        assert_eq!(analytics.total_orders, 10);
        assert_eq!(analytics.today_orders, 2);
        assert_eq!(analytics.month_orders, 6);
        assert_eq!(analytics.top_products.len(), 1);
        assert_eq!(analytics.revenue_trend.len(), 1);
        assert_eq!(analytics.status_breakdown[0].status, "pending_confirmation");
        assert_eq!(analytics.low_stock_products[0].stock, 2);
        assert_eq!(analytics.action_queue.pending_confirmation, 2);
    }
}
