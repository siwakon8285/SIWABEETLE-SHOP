use serde::Deserialize;

#[derive(Debug, Deserialize)]
pub struct StockNotificationRequest {
    pub email: String,
    pub product_id: i32,
}
