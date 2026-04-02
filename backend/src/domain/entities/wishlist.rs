use serde::{Deserialize, Serialize};
use sqlx::FromRow;
use chrono::{DateTime, Utc};
use uuid::Uuid;

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct WishlistItem {
    pub id: i32,
    pub user_id: Uuid,
    pub product_id: i32,
    pub created_at: Option<DateTime<Utc>>,
}
