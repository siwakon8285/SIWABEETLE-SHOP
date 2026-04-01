use serde::{Deserialize, Serialize};
use sqlx::FromRow;
use chrono::{DateTime, Utc};
use uuid::Uuid;

// ==========================================
// Product Model
// ==========================================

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



// ==========================================
// User / Profile Model
// ==========================================

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct Profile {
    pub id: Uuid,
    pub username: String,
    pub email: Option<String>,
    pub avatar: Option<String>,
    pub role: Option<String>,
    #[serde(skip_serializing)]
    pub totp_secret: Option<String>,
    pub totp_enabled: Option<bool>,
    pub created_at: Option<DateTime<Utc>>,
    pub updated_at: Option<DateTime<Utc>>,
}

// ==========================================
// Order Model
// ==========================================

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
    pub note: Option<String>,
    pub omise_charge_id: Option<String>,
    pub omise_qr_image_url: Option<String>,
    pub payment_amount: Option<rust_decimal::Decimal>,
    pub paid_at: Option<DateTime<Utc>>,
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



// ==========================================
// Delivery Info
// ==========================================

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct DeliveryInfo {
    pub id: i32,
    pub user_id: Uuid,
    pub full_name: String,
    pub phone: String,
    pub address: String,
    pub note: Option<String>,
    pub updated_at: Option<DateTime<Utc>>,
}



// ==========================================
// Wishlist
// ==========================================

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct WishlistItem {
    pub id: i32,
    pub user_id: Uuid,
    pub product_id: i32,
    pub created_at: Option<DateTime<Utc>>,
}



// ==========================================
// Stock Notification
// ==========================================



// ==========================================
// Auth Claims
// ==========================================

#[derive(Debug, Serialize, Deserialize)]
pub struct Claims {
    pub sub: String, // user UUID
    pub email: Option<String>,
    pub role: Option<String>,
    pub exp: usize,
    pub iat: usize,
}





// ==========================================
// Payment Models
// ==========================================

// ==========================================
// Audit Logs
// ==========================================

#[derive(Debug, Serialize, Deserialize, FromRow)]
pub struct AuditLog {
    pub id: i64,
    pub admin_id: Uuid,
    pub action: String,
    pub target_type: String,
    pub target_id: String,
    pub details: Option<serde_json::Value>,
    pub ip_address: Option<String>,
    pub created_at: Option<DateTime<Utc>>,
}

