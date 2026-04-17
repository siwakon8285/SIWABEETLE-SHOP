use serde::{Deserialize, Serialize};
use crate::domain::entities::order::{Order, OrderItem};

#[derive(Debug, Serialize, Deserialize)]
pub struct OrderWithItems {
    #[serde(flatten)]
    pub order: Order,
    pub items: Vec<OrderItem>,
}

#[derive(Debug, Deserialize, Serialize, Clone)]
pub struct CreateOrderItemDto {
    pub product_id: i32,
    pub quantity: i32,
}
