use crate::application::dtos::admin_dtos::{
    AnalyticsActionQueue, LowStockProduct, OrderStatusBreakdown, RevenueTrendPoint, TopProduct,
};
use crate::application::dtos::order_snapshot_dtos::OrderDeliverySnapshot;
use crate::domain::entities::audit_log::AuditLog;
use crate::domain::entities::order::{Order, OrderItem};
use crate::domain::entities::product::Product;
use crate::domain::entities::profile::Profile;
use crate::errors::AppError;
use async_trait::async_trait;
use rust_decimal::Decimal;
use uuid::Uuid;

pub struct CreateProductInput<'a> {
    pub name: &'a str,
    pub category: &'a str,
    pub price: Decimal,
    pub image: &'a str,
    pub stock: i32,
    pub description: &'a str,
    pub additional_info: &'a str,
}

pub struct ArchiveOrderResult {
    pub order: Order,
    pub restocked: bool,
    pub affected_product_ids: Vec<i32>,
    pub already_archived: bool,
}

pub struct ArchiveOrderCommand<'a> {
    pub admin_id: Uuid,
    pub order_id: &'a str,
    pub expected_status: &'a str,
    pub should_restock: bool,
    pub archived_status: &'a str,
    pub reason: &'a str,
}

#[async_trait]
pub trait AdminRepository: Send + Sync {
    async fn get_profile(&self, user_id: Uuid) -> Result<Option<Profile>, AppError>;

    // Product management
    async fn update_stock(
        &self,
        admin_id: Uuid,
        product_id: i32,
        stock: i32,
    ) -> Result<Option<Product>, AppError>;
    async fn create_product(&self, input: CreateProductInput<'_>) -> Result<Product, AppError>;
    async fn update_product_field(
        &self,
        product_id: i32,
        field: &str,
        value: &str,
    ) -> Result<(), AppError>;
    async fn update_product_price(&self, product_id: i32, price: Decimal) -> Result<(), AppError>;
    async fn update_product_stock(
        &self,
        admin_id: Uuid,
        product_id: i32,
        stock: i32,
    ) -> Result<(), AppError>;
    async fn get_product_by_id(&self, product_id: i32) -> Result<Option<Product>, AppError>;
    async fn archive_product(
        &self,
        admin_id: Uuid,
        product_id: i32,
        reason: Option<&str>,
    ) -> Result<(), AppError>;

    // Order management
    async fn list_all_orders(&self) -> Result<Vec<Order>, AppError>;
    async fn update_order_status(&self, order_id: &str, status: &str) -> Result<(), AppError>;
    async fn update_order_tracking(&self, order_id: &str, tracking: &str) -> Result<(), AppError>;
    async fn update_order_carrier(&self, order_id: &str, carrier: &str) -> Result<(), AppError>;
    async fn get_order_by_order_id(&self, order_id: &str) -> Result<Option<Order>, AppError>;
    async fn get_order_items(&self, order_uuid: Uuid) -> Result<Vec<OrderItem>, AppError>;
    async fn get_delivery_info(
        &self,
        user_id: Uuid,
    ) -> Result<Option<OrderDeliverySnapshot>, AppError>;
    async fn get_order_for_archive(&self, order_id: &str) -> Result<Option<Order>, AppError>;
    async fn archive_order(
        &self,
        command: ArchiveOrderCommand<'_>,
    ) -> Result<ArchiveOrderResult, AppError>;
    async fn review_payment_slip(
        &self,
        order_id: &str,
        approved: bool,
        rejection_reason: Option<&str>,
    ) -> Result<Order, AppError>;

    // Analytics
    async fn get_total_stats(&self) -> Result<(i64, Decimal), AppError>;
    async fn get_today_stats(&self, today: &str) -> Result<(i64, Decimal), AppError>;
    async fn get_month_stats(&self, month: &str) -> Result<(i64, Decimal), AppError>;
    async fn get_top_products(&self, limit: i32) -> Result<Vec<TopProduct>, AppError>;
    async fn get_revenue_trend(&self, days: i32) -> Result<Vec<RevenueTrendPoint>, AppError>;
    async fn get_order_status_breakdown(&self) -> Result<Vec<OrderStatusBreakdown>, AppError>;
    async fn get_low_stock_products(
        &self,
        threshold: i32,
        limit: i32,
    ) -> Result<Vec<LowStockProduct>, AppError>;
    async fn get_action_queue(
        &self,
        low_stock_threshold: i32,
    ) -> Result<AnalyticsActionQueue, AppError>;

    // Audit logs
    async fn log_action(
        &self,
        admin_id: Uuid,
        action: &str,
        target_type: &str,
        target_id: &str,
        details: serde_json::Value,
    ) -> Result<(), AppError>;
    async fn list_audit_logs(&self, limit: i32) -> Result<Vec<AuditLog>, AppError>;

    // 2FA
    async fn update_totp_secret(
        &self,
        user_id: Uuid,
        encrypted_secret: &str,
    ) -> Result<(), AppError>;
    async fn enable_totp(&self, user_id: Uuid) -> Result<(), AppError>;
}
