use serde::Deserialize;

#[derive(Debug, Deserialize)]
pub struct UpsertDeliveryRequest {
    pub full_name: String,
    pub phone: String,
    pub address: String,
    pub note: Option<String>,
}
