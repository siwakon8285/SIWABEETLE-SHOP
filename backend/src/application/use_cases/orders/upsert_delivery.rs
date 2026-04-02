use uuid::Uuid;
use crate::domain::entities::delivery::DeliveryInfo;
use crate::domain::repositories::delivery_repository::DeliveryRepository;
use crate::errors::AppError;

pub struct UpsertDeliveryUseCase<R: DeliveryRepository> {
    repository: R,
}

impl<R: DeliveryRepository> UpsertDeliveryUseCase<R> {
    pub fn new(repository: R) -> Self {
        Self { repository }
    }

    pub async fn execute(
        &self, 
        user_id: Uuid, 
        full_name: &str, 
        phone: &str, 
        address: &str, 
        note: Option<&str>
    ) -> Result<DeliveryInfo, AppError> {
        self.repository.upsert(user_id, full_name, phone, address, note).await
    }
}
