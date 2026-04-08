use crate::domain::entities::notification::Notification;
use crate::domain::repositories::app_notification_repo::AppNotificationRepository;
use crate::errors::AppError;
use std::sync::Arc;
use uuid::Uuid;

pub struct GetNotificationsUseCase {
    repo: Arc<dyn AppNotificationRepository>,
}

impl GetNotificationsUseCase {
    pub fn new(repo: Arc<dyn AppNotificationRepository>) -> Self {
        Self { repo }
    }

    pub async fn execute(&self, user_id: Option<Uuid>, limit: i64) -> Result<Vec<Notification>, AppError> {
        if let Some(uid) = user_id {
            self.repo.get_for_user(uid, limit).await
        } else {
            self.repo.get_for_admin(limit).await
        }
    }
}
