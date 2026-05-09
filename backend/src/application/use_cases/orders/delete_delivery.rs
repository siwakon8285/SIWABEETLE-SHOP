use crate::domain::repositories::delivery_repository::DeliveryRepository;
use crate::errors::AppError;
use uuid::Uuid;

pub struct DeleteDeliveryUseCase<R: DeliveryRepository> {
    repository: R,
}

impl<R: DeliveryRepository> DeleteDeliveryUseCase<R> {
    pub fn new(repository: R) -> Self {
        Self { repository }
    }

    pub async fn execute(&self, user_id: Uuid, delivery_id: i32) -> Result<(), AppError> {
        self.repository.delete(user_id, delivery_id).await
    }
}
