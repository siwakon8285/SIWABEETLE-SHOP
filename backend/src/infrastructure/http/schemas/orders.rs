use serde::Deserialize;
use crate::application::dtos::order_dtos::CreateOrderItemDto;

#[derive(Debug, Deserialize)]
pub struct CreateOrderRequest {
    pub items: Vec<CreateOrderItemDto>,
    pub note: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct UpdateOrderRequest {
    pub status: Option<String>,
    pub tracking_number: Option<String>,
    pub carrier: Option<String>,
}
