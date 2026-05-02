use crate::domain::repositories::app_notification_repo::AppNotificationRepository;
use crate::errors::AppError;
use std::sync::Arc;
use uuid::Uuid;

pub struct MarkAllNotificationsReadUseCase {
    repo: Arc<dyn AppNotificationRepository>,
}

impl MarkAllNotificationsReadUseCase {
    pub fn new(repo: Arc<dyn AppNotificationRepository>) -> Self {
        Self { repo }
    }

    pub async fn execute(&self, user_id: Option<Uuid>) -> Result<u64, AppError> {
        self.repo.mark_all_as_read(user_id).await
    }
}
