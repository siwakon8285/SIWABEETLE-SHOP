use async_trait::async_trait;
use uuid::Uuid;
use crate::domain::entities::delivery::DeliveryInfo;
use crate::errors::AppError;

#[async_trait]
pub trait DeliveryRepository: Send + Sync {
    async fn get_by_user(&self, user_id: Uuid) -> Result<Option<DeliveryInfo>, AppError>;
    async fn upsert(
        &self, 
        user_id: Uuid, 
        full_name: &str, 
        phone: &str, 
        address: &str, 
        note: Option<&str>
    ) -> Result<DeliveryInfo, AppError>;
}
