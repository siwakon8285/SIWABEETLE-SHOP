use uuid::Uuid;
use crate::domain::repositories::wishlist_repository::WishlistRepository;
use crate::errors::AppError;

pub struct RemoveFromWishlistUseCase<R: WishlistRepository> {
    repository: R,
}

impl<R: WishlistRepository> RemoveFromWishlistUseCase<R> {
    pub fn new(repository: R) -> Self {
        Self { repository }
    }

    pub async fn execute(&self, user_id: Uuid, product_id: i32) -> Result<(), AppError> {
        self.repository.remove(user_id, product_id).await
    }
}
