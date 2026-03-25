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

#[derive(Debug, Deserialize)]
pub struct ProductQuery {
    pub category: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct UpdateStockRequest {
    pub stock: i32,
}

#[derive(Debug, Deserialize)]
#[allow(dead_code)]
pub struct UpdateProductStatusRequest {
    pub is_featured: Option<bool>,
    pub is_new: Option<bool>,
    pub is_bestseller: Option<bool>,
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

#[derive(Debug, Serialize)]
pub struct OrderWithItems {
    #[serde(flatten)]
    pub order: Order,
    pub items: Vec<OrderItem>,
}

#[derive(Debug, Deserialize)]
pub struct CreateOrderRequest {
    pub items: Vec<CreateOrderItemRequest>,
    pub note: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct CreateOrderItemRequest {
    pub product_id: i32,
    pub product_name: String,
    pub price: rust_decimal::Decimal,
    pub quantity: i32,
}

#[derive(Debug, Deserialize)]
pub struct UpdateOrderRequest {
    pub status: Option<String>,
    pub tracking_number: Option<String>,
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

#[derive(Debug, Deserialize)]
pub struct UpsertDeliveryRequest {
    pub full_name: String,
    pub phone: String,
    pub address: String,
    pub note: Option<String>,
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

#[derive(Debug, Deserialize)]
pub struct WishlistRequest {
    pub product_id: i32,
}

// ==========================================
// Stock Notification
// ==========================================

#[derive(Debug, Deserialize)]
pub struct StockNotificationRequest {
    pub email: String,
    pub product_id: i32,
}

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
// API Response
// ==========================================

#[derive(Debug, Serialize)]
pub struct ApiResponse<T: Serialize> {
    pub success: bool,
    pub data: Option<T>,
    pub message: Option<String>,
}

impl<T: Serialize> ApiResponse<T> {
    pub fn success(data: T) -> Self {
        Self {
            success: true,
            data: Some(data),
            message: None,
        }
    }

    #[allow(dead_code)]
    pub fn error(message: &str) -> Self {
        Self {
            success: false,
            data: None,
            message: Some(message.to_string()),
        }
    }
}

// ==========================================
// Analytics
// ==========================================

#[derive(Debug, Serialize)]
pub struct Analytics {
    pub total_revenue: rust_decimal::Decimal,
    pub today_revenue: rust_decimal::Decimal,
    pub month_revenue: rust_decimal::Decimal,
    pub total_orders: i64,
    pub today_orders: i64,
    pub month_orders: i64,
    pub top_products: Vec<TopProduct>,
}

#[derive(Debug, Serialize)]
pub struct TopProduct {
    pub name: String,
    pub qty: i64,
    pub revenue: rust_decimal::Decimal,
}

// ==========================================
// Payment Models
// ==========================================

#[derive(Debug, Deserialize)]
pub struct GenerateQrRequest {
    pub amount: f64,
}

#[derive(Debug, Serialize)]
pub struct GenerateQrResponse {
    pub qr_image_url: String,
    pub charge_id: String,
}

#[derive(Debug, Deserialize)]
pub struct OmiseWebhookPayload {
    pub key: String,
    pub data: serde_json::Value,
}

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

