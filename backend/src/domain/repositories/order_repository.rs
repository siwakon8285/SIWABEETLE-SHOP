use async_trait::async_trait;
use uuid::Uuid;
use rust_decimal::Decimal;
use crate::domain::entities::order::{Order, OrderItem};
use crate::domain::entities::product::Product;
use crate::errors::AppError;

#[async_trait]
pub trait OrderRepository: Send + Sync {
    async fn create_order_with_items(
        &self, 
        order_id_str: &str, 
        user_id: Uuid, 
        items: &[(Product, i32)], 
        subtotal: Decimal, 
        shipping: Decimal, 
        total: Decimal, 
        note: Option<&str>
    ) -> Result<Order, AppError>;
    
    async fn list_by_user(&self, user_id: Uuid) -> Result<Vec<Order>, AppError>;
    
    async fn get_order_with_items(&self, order_id: &str, user_id: Uuid) -> Result<Option<(Order, Vec<OrderItem>)>, AppError>;
    
    async fn update_payment_info(
        &self, 
        order_id: Uuid, 
        charge_id: &str, 
        qr_image_url: &str, 
        payment_amount: Decimal
    ) -> Result<(), AppError>;
    
    async fn get_order_by_charge_id(&self, charge_id: &str) -> Result<Option<Order>, AppError>;
    
    async fn mark_order_as_paid(&self, order_id: Uuid) -> Result<(), AppError>;
}
