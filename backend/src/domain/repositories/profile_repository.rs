use crate::domain::entities::profile::Profile;
use crate::errors::AppError;
use async_trait::async_trait;
use uuid::Uuid;

#[async_trait]
pub trait ProfileRepository: Send + Sync {
    async fn get_by_id(&self, id: Uuid) -> Result<Option<Profile>, AppError>;
    async fn update(
        &self,
        id: Uuid,
        username: Option<String>,
        avatar: Option<String>,
    ) -> Result<Profile, AppError>;
}
