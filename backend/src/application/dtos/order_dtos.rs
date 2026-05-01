use crate::domain::entities::order::{Order, OrderItem};
use serde::{Deserialize, Serialize};

#[derive(Debug, Serialize, Deserialize)]
pub struct OrderWithItems {
    #[serde(flatten)]
    pub order: Order,
    pub items: Vec<OrderItem>,
    pub transfer_slip_view_url: Option<String>,
}

#[derive(Debug, Deserialize, Serialize, Clone)]
pub struct CreateOrderItemDto {
    pub product_id: i32,
    pub quantity: i32,
}
