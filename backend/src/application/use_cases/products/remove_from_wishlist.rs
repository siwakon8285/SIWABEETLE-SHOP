use crate::domain::repositories::wishlist_repository::WishlistRepository;
use crate::errors::AppError;
use uuid::Uuid;

pub struct RemoveFromWishlistUseCase<R: WishlistRepository> {
    repository: R,
}

impl<R: WishlistRepository> RemoveFromWishlistUseCase<R> {
    pub fn new(repository: R) -> Self {
        Self { repository }
    }

    pub async fn execute(
        &self,
        user_id: Uuid,
        product_id: i32,
        redis: &Option<redis::aio::ConnectionManager>,
    ) -> Result<(), AppError> {
        self.repository.remove(user_id, product_id).await?;

        let cache_key = format!("wishlist:{}", user_id);
        crate::application::cache::invalidate(redis, &[&cache_key]).await;

        Ok(())
    }
}
