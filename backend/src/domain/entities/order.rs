use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};
use sqlx::FromRow;
use uuid::Uuid;

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct Order {
    pub id: Uuid,
    pub order_id: String,
    pub user_id: Option<Uuid>,
    pub subtotal: rust_decimal::Decimal,
    pub shipping: rust_decimal::Decimal,
    pub total: rust_decimal::Decimal,
    pub status: String,
    pub tracking_number: Option<String>,
    pub carrier: Option<String>,
    pub note: Option<String>,
    pub payment_amount: Option<rust_decimal::Decimal>,
    pub paid_at: Option<DateTime<Utc>>,
    pub transfer_slip_url: Option<String>,
    pub transfer_slip_uploaded_at: Option<DateTime<Utc>>,
    pub payment_rejection_reason: Option<String>,
    pub snapshot_name: Option<String>,
    pub snapshot_phone: Option<String>,
    pub snapshot_address: Option<String>,
    pub snapshot_note: Option<String>,
    pub archived_at: Option<DateTime<Utc>>,
    pub archived_by: Option<Uuid>,
    pub archive_reason: Option<String>,
    pub stock_restored_at: Option<DateTime<Utc>>,
    pub created_at: Option<DateTime<Utc>>,
    pub updated_at: Option<DateTime<Utc>>,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct OrderItem {
    pub id: i32,
    pub order_id: Uuid,
    pub product_id: Option<i32>,
    pub product_name: String,
    pub price: rust_decimal::Decimal,
    pub quantity: i32,
    pub subtotal: rust_decimal::Decimal,
}
