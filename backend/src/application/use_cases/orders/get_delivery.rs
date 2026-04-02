use uuid::Uuid;
use crate::domain::entities::delivery::DeliveryInfo;
use crate::domain::repositories::delivery_repository::DeliveryRepository;
use crate::errors::AppError;

pub struct GetDeliveryUseCase<R: DeliveryRepository> {
    repository: R,
}

impl<R: DeliveryRepository> GetDeliveryUseCase<R> {
    pub fn new(repository: R) -> Self {
        Self { repository }
    }

    pub async fn execute(&self, user_id: Uuid) -> Result<Option<DeliveryInfo>, AppError> {
        self.repository.get_by_user(user_id).await
    }
}
