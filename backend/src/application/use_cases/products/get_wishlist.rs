use crate::domain::entities::wishlist::WishlistItem;
use crate::domain::repositories::wishlist_repository::WishlistRepository;
use crate::errors::AppError;
use uuid::Uuid;

pub struct GetWishlistUseCase<R: WishlistRepository> {
    repository: R,
}

impl<R: WishlistRepository> GetWishlistUseCase<R> {
    pub fn new(repository: R) -> Self {
        Self { repository }
    }

    pub async fn execute(
        &self,
        user_id: Uuid,
        redis: &Option<redis::aio::ConnectionManager>,
    ) -> Result<Vec<WishlistItem>, AppError> {
        let cache_key = format!("wishlist:{}", user_id);

        if let Some(cached) =
            crate::application::cache::get_cached::<Vec<WishlistItem>>(redis, &cache_key).await
        {
            tracing::info!("Cache hit for wishlist user_id: {}", user_id);
            return Ok(cached);
        }

        let wishlist = self.repository.list_by_user(user_id).await?;

        let _ = crate::application::cache::set_cached(redis, &cache_key, &wishlist, 300).await;

        Ok(wishlist)
    }
}
