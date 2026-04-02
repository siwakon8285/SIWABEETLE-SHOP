use uuid::Uuid;
use crate::domain::entities::wishlist::WishlistItem;
use crate::domain::repositories::wishlist_repository::WishlistRepository;
use crate::errors::AppError;

pub struct GetWishlistUseCase<R: WishlistRepository> {
    repository: R,
}

impl<R: WishlistRepository> GetWishlistUseCase<R> {
    pub fn new(repository: R) -> Self {
        Self { repository }
    }

    pub async fn execute(&self, user_id: Uuid) -> Result<Vec<WishlistItem>, AppError> {
        self.repository.list_by_user(user_id).await
    }
}
