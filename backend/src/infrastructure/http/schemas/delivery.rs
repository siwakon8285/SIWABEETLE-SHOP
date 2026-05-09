use serde::Deserialize;

#[derive(Debug, Deserialize)]
pub struct UpsertDeliveryRequest {
    pub id: Option<i32>,
    pub label: Option<String>,
    pub full_name: String,
    pub phone: String,
    pub address: String,
    pub note: Option<String>,
    pub is_default: Option<bool>,
}
