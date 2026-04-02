use async_trait::async_trait;
use crate::domain::entities::product::Product;
use crate::errors::AppError;

#[async_trait]
pub trait ProductRepository: Send + Sync {
    async fn list(&self, category: Option<String>) -> Result<Vec<Product>, AppError>;
    async fn get_by_id(&self, id: i32) -> Result<Option<Product>, AppError>;
}
