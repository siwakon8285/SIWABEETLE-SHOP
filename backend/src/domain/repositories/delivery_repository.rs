use crate::domain::entities::delivery::DeliveryInfo;
use crate::errors::AppError;
use async_trait::async_trait;
use uuid::Uuid;

#[derive(Debug, Clone)]
pub struct DeliveryUpsertData {
    pub id: Option<i32>,
    pub label: String,
    pub full_name: String,
    pub phone: String,
    pub address: String,
    pub note: Option<String>,
    pub is_default: bool,
}

#[async_trait]
pub trait DeliveryRepository: Send + Sync {
    async fn get_by_user(&self, user_id: Uuid) -> Result<Option<DeliveryInfo>, AppError>;
    async fn list_by_user(&self, user_id: Uuid) -> Result<Vec<DeliveryInfo>, AppError>;
    async fn upsert(
        &self,
        user_id: Uuid,
        data: DeliveryUpsertData,
    ) -> Result<DeliveryInfo, AppError>;
    async fn set_default(&self, user_id: Uuid, delivery_id: i32) -> Result<DeliveryInfo, AppError>;
    async fn delete(&self, user_id: Uuid, delivery_id: i32) -> Result<(), AppError>;
}
