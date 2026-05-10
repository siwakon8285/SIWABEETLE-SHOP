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

#[derive(Debug, Serialize, Deserialize)]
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
