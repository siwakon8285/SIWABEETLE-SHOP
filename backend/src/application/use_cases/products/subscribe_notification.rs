use crate::domain::repositories::notification_repository::NotificationRepository;
use crate::errors::AppError;

pub struct SubscribeNotificationUseCase<R: NotificationRepository> {
    repository: R,
}

impl<R: NotificationRepository> SubscribeNotificationUseCase<R> {
    pub fn new(repository: R) -> Self {
        Self { repository }
    }

    pub async fn execute(&self, email: String, product_id: i32) -> Result<(), AppError> {
        self.repository.subscribe_stock(email, product_id).await
    }
}
