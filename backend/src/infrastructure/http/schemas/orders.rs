use crate::application::dtos::order_dtos::CreateOrderItemDto;
use rust_decimal::Decimal;
use serde::Deserialize;

#[derive(Debug, Deserialize)]
pub struct CreateOrderRequest {
    pub items: Vec<CreateOrderItemDto>,
    pub note: Option<String>,
    pub expected_total: Option<Decimal>,
}

#[derive(Debug, Deserialize)]
pub struct UpdateOrderRequest {
    pub status: Option<String>,
    pub tracking_number: Option<String>,
    pub carrier: Option<String>,
}
