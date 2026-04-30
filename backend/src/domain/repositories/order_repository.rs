use crate::domain::entities::order::{Order, OrderItem};
use crate::domain::entities::product::Product;
use crate::errors::AppError;
use async_trait::async_trait;
use rust_decimal::Decimal;
use uuid::Uuid;

pub struct CreateOrderInput<'a> {
    pub order_id_str: &'a str,
    pub user_id: Uuid,
    pub items: &'a [(Product, i32)],
    pub subtotal: Decimal,
    pub shipping: Decimal,
    pub total: Decimal,
    pub note: Option<&'a str>,
    pub snapshot_name: &'a str,
    pub snapshot_phone: &'a str,
    pub snapshot_address: &'a str,
    pub snapshot_note: Option<&'a str>,
}

#[async_trait]
pub trait OrderRepository: Send + Sync {
    async fn create_order_with_items(&self, input: CreateOrderInput<'_>)
        -> Result<Order, AppError>;

    async fn list_by_user(&self, user_id: Uuid) -> Result<Vec<Order>, AppError>;

    async fn get_order_with_items(
        &self,
        order_id: &str,
        user_id: Uuid,
    ) -> Result<Option<(Order, Vec<OrderItem>)>, AppError>;

    async fn update_status(&self, order_id: Uuid, new_status: &str) -> Result<(), AppError>;

    async fn update_payment_slip(&self, order_id: Uuid, slip_url: &str) -> Result<(), AppError>;
}
