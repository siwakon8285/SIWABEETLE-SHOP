use crate::domain::entities::wishlist::WishlistItem;
use crate::domain::repositories::wishlist_repository::WishlistRepository;
use crate::errors::AppError;
use uuid::Uuid;

pub struct AddToWishlistUseCase<R: WishlistRepository> {
    repository: R,
}

impl<R: WishlistRepository> AddToWishlistUseCase<R> {
    pub fn new(repository: R) -> Self {
        Self { repository }
    }

    pub async fn execute(
        &self,
        user_id: Uuid,
        product_id: i32,
        redis: &Option<redis::aio::ConnectionManager>,
    ) -> Result<WishlistItem, AppError> {
        let result = self
            .repository
            .add(user_id, product_id)
            .await?
            .ok_or_else(|| AppError::Conflict("Item already in wishlist".to_string()));

        let cache_key = format!("wishlist:{}", user_id);
        crate::application::cache::invalidate(redis, &[&cache_key]).await;

        result
    }
}
