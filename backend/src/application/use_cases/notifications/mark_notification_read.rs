use crate::domain::repositories::app_notification_repo::AppNotificationRepository;
use crate::errors::AppError;
use std::sync::Arc;
use uuid::Uuid;

pub struct MarkNotificationReadUseCase {
    repo: Arc<dyn AppNotificationRepository>,
}

impl MarkNotificationReadUseCase {
    pub fn new(repo: Arc<dyn AppNotificationRepository>) -> Self {
        Self { repo }
    }

    pub async fn execute(&self, id: Uuid, user_id: Option<Uuid>) -> Result<(), AppError> {
        self.repo.mark_as_read(id, user_id).await
    }
}
