use serde::{Deserialize, Serialize};
use sqlx::FromRow;
use chrono::{DateTime, Utc};

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct Product {
    pub id: i32,
    pub name: String,
    pub category: String,
    pub price: rust_decimal::Decimal,
    pub image: String,
    pub stock: i32,
    pub description: Option<String>,
    pub additional_info: Option<String>,
    pub is_featured: Option<bool>,
    pub is_new: Option<bool>,
    pub is_bestseller: Option<bool>,
    pub gallery_images: Option<Vec<String>>,
    pub created_at: Option<DateTime<Utc>>,
    pub updated_at: Option<DateTime<Utc>>,
}
