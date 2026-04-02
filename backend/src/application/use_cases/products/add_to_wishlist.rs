use uuid::Uuid;
use crate::domain::entities::wishlist::WishlistItem;
use crate::domain::repositories::wishlist_repository::WishlistRepository;
use crate::errors::AppError;

pub struct AddToWishlistUseCase<R: WishlistRepository> {
    repository: R,
}

impl<R: WishlistRepository> AddToWishlistUseCase<R> {
    pub fn new(repository: R) -> Self {
        Self { repository }
    }

    pub async fn execute(&self, user_id: Uuid, product_id: i32) -> Result<WishlistItem, AppError> {
        self.repository
            .add(user_id, product_id)
            .await?
            .ok_or_else(|| AppError::Conflict("Item already in wishlist".to_string()))
    }
}
