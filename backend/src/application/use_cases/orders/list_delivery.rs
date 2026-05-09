use crate::domain::entities::delivery::DeliveryInfo;
use crate::domain::repositories::delivery_repository::DeliveryRepository;
use crate::errors::AppError;
use uuid::Uuid;

pub struct ListDeliveryUseCase<R: DeliveryRepository> {
    repository: R,
}

impl<R: DeliveryRepository> ListDeliveryUseCase<R> {
    pub fn new(repository: R) -> Self {
        Self { repository }
    }

    pub async fn execute(&self, user_id: Uuid) -> Result<Vec<DeliveryInfo>, AppError> {
        self.repository.list_by_user(user_id).await
    }
}
