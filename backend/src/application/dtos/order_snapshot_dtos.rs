use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct OrderDeliverySnapshot {
    pub full_name: String,
    pub phone: String,
    pub address: String,
    pub note: Option<String>,
}
