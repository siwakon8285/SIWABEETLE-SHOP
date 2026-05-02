use crate::domain::entities::notification::Notification;
use crate::errors::AppError;
use async_trait::async_trait;
use uuid::Uuid;

#[async_trait]
pub trait AppNotificationRepository: Send + Sync {
    async fn get_for_user(&self, user_id: Uuid, limit: i64) -> Result<Vec<Notification>, AppError>;
    async fn get_for_admin(&self, limit: i64) -> Result<Vec<Notification>, AppError>;
    async fn mark_as_read(&self, id: Uuid, user_id: Option<Uuid>) -> Result<(), AppError>;
    async fn mark_all_as_read(&self, user_id: Option<Uuid>) -> Result<u64, AppError>;

    // Admin notification
    async fn create_for_admin(
        &self,
        title: String,
        message: String,
        order_id: Option<Uuid>,
    ) -> Result<Notification, AppError>;

    // User notification
    async fn create_for_user(
        &self,
        user_id: Uuid,
        title: String,
        message: String,
        order_id: Option<Uuid>,
    ) -> Result<Notification, AppError>;
}
