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
}

#[derive(Debug, Serialize, Deserialize)]
pub struct TopProduct {
    pub name: String,
    pub qty: i64,
    pub revenue: rust_decimal::Decimal,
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
