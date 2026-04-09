use serde::{Deserialize, Serialize};

#[derive(Debug, Deserialize)]
pub struct Verify2FaRequest {
    pub code: String,
}

#[derive(Debug, Serialize)]
pub struct Analytics {
    pub total_revenue: rust_decimal::Decimal,
    pub today_revenue: rust_decimal::Decimal,
    pub month_revenue: rust_decimal::Decimal,
    pub total_orders: i64,
    pub today_orders: i64,
    pub month_orders: i64,
    pub top_products: Vec<TopProduct>,
}

#[derive(Debug, Serialize)]
pub struct TopProduct {
    pub name: String,
    pub qty: i64,
    pub revenue: rust_decimal::Decimal,
}

#[derive(Debug, Serialize)]
pub struct AdminOrderDetails {
    #[serde(flatten)]
    pub order: crate::domain::entities::order::Order,
    pub items: Vec<crate::domain::entities::order::OrderItem>,
    pub user: Option<crate::domain::entities::profile::Profile>,
    pub delivery: Option<crate::domain::entities::delivery::DeliveryInfo>,
}
