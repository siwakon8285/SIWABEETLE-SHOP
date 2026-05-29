use crate::application::dtos::order_snapshot_dtos::OrderDeliverySnapshot;
use crate::domain::entities::{
    order::{Order, OrderItem},
    profile::Profile,
};
use serde::{Deserialize, Serialize};

#[derive(Debug, Serialize, Deserialize)]
pub struct Analytics {
    pub total_revenue: rust_decimal::Decimal,
    pub today_revenue: rust_decimal::Decimal,
    pub month_revenue: rust_decimal::Decimal,
    pub total_orders: i64,
    pub today_orders: i64,
    pub month_orders: i64,
    pub top_products: Vec<TopProduct>,
    pub revenue_trend: Vec<RevenueTrendPoint>,
    pub status_breakdown: Vec<OrderStatusBreakdown>,
    pub low_stock_products: Vec<LowStockProduct>,
    pub action_queue: AnalyticsActionQueue,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct TopProduct {
    pub name: String,
    pub qty: i64,
    pub revenue: rust_decimal::Decimal,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct RevenueTrendPoint {
    pub date: String,
    pub orders: i64,
    pub revenue: rust_decimal::Decimal,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct OrderStatusBreakdown {
    pub status: String,
    pub count: i64,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct LowStockProduct {
    pub id: i32,
    pub name: String,
    pub category: String,
    pub stock: i32,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct AnalyticsActionQueue {
    pub pending_payment: i64,
    pub pending_confirmation: i64,
    pub preparing: i64,
    pub low_stock: i64,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum MaintenanceCacheTarget {
    Products,
    Orders,
}

impl MaintenanceCacheTarget {
    pub fn as_str(self) -> &'static str {
        match self {
            Self::Products => "products",
            Self::Orders => "orders",
        }
    }

    pub fn cache_prefix(self) -> &'static str {
        match self {
            Self::Products => "products:",
            Self::Orders => "orders:",
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct MaintenanceSystemStatus {
    pub status: String,
    pub db: String,
    pub redis: String,
    pub backend_version: String,
    pub uptime_seconds: u64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct MaintenanceDataCounts {
    pub orders_by_status: Vec<OrderStatusBreakdown>,
    pub archived_orders: i64,
    pub zero_stock_products: i64,
    pub unread_notifications: i64,
    pub pending_slips: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct MaintenanceCacheStatus {
    pub redis: String,
    pub product_cache_prefix: String,
    pub order_cache_prefix: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct MaintenanceSnapshot {
    pub system: MaintenanceSystemStatus,
    pub data: MaintenanceDataCounts,
    pub cache: MaintenanceCacheStatus,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct MaintenanceCacheInvalidation {
    pub cache_type: String,
    pub redis: String,
    pub invalidated_keys: u64,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct AdminOrderDetails {
    #[serde(flatten)]
    pub order: Order,
    pub items: Vec<OrderItem>,
    pub user: Option<Profile>,
    pub delivery: Option<OrderDeliverySnapshot>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub transfer_slip_view_url: Option<String>,
}
