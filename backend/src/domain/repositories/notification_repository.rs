use crate::errors::AppError;
use async_trait::async_trait;

#[async_trait]
pub trait NotificationRepository: Send + Sync {
    async fn subscribe_stock(&self, email: String, product_id: i32) -> Result<(), AppError>;
}
