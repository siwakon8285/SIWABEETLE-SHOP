use crate::domain::entities::delivery::DeliveryInfo;
use crate::domain::repositories::delivery_repository::DeliveryRepository;
use crate::errors::AppError;
use uuid::Uuid;

pub struct SetDefaultDeliveryUseCase<R: DeliveryRepository> {
    repository: R,
}

impl<R: DeliveryRepository> SetDefaultDeliveryUseCase<R> {
    pub fn new(repository: R) -> Self {
        Self { repository }
    }

    pub async fn execute(&self, user_id: Uuid, delivery_id: i32) -> Result<DeliveryInfo, AppError> {
        self.repository.set_default(user_id, delivery_id).await
    }
}
