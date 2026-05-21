use crate::domain::entities::wishlist::WishlistItem;
use crate::errors::AppError;
use async_trait::async_trait;
use uuid::Uuid;

#[async_trait]
pub trait WishlistRepository: Send + Sync {
    async fn list_by_user(&self, user_id: Uuid) -> Result<Vec<WishlistItem>, AppError>;
    async fn add(&self, user_id: Uuid, product_id: i32) -> Result<Option<WishlistItem>, AppError>;
    async fn remove(&self, user_id: Uuid, product_id: i32) -> Result<(), AppError>;
}
