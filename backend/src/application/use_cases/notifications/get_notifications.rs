use crate::domain::entities::notification::Notification;
use crate::domain::repositories::app_notification_repo::AppNotificationRepository;
use crate::errors::AppError;
use std::sync::Arc;
use uuid::Uuid;

const DEFAULT_LIMIT: i64 = 50;
const MAX_LIMIT: i64 = 100;

pub struct GetNotificationsUseCase {
    repo: Arc<dyn AppNotificationRepository>,
}

impl GetNotificationsUseCase {
    pub fn new(repo: Arc<dyn AppNotificationRepository>) -> Self {
        Self { repo }
    }

    pub async fn execute(
        &self,
        user_id: Option<Uuid>,
        limit: i64,
    ) -> Result<Vec<Notification>, AppError> {
        let limit = if limit <= 0 {
            DEFAULT_LIMIT
        } else {
            limit.min(MAX_LIMIT)
        };

        if let Some(uid) = user_id {
            self.repo.get_for_user(uid, limit).await
        } else {
            self.repo.get_for_admin(limit).await
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::domain::entities::notification::Notification;
    use async_trait::async_trait;
    use chrono::Utc;
    use std::sync::Mutex;

    struct MockNotificationRepository {
        last_limit: Mutex<Option<i64>>,
    }

    #[async_trait]
    impl AppNotificationRepository for MockNotificationRepository {
        async fn get_for_user(
            &self,
            user_id: Uuid,
            limit: i64,
        ) -> Result<Vec<Notification>, AppError> {
            *self.last_limit.lock().expect("limit mutex poisoned") = Some(limit);
            Ok(vec![notification(Some(user_id))])
        }

        async fn get_for_admin(&self, limit: i64) -> Result<Vec<Notification>, AppError> {
            *self.last_limit.lock().expect("limit mutex poisoned") = Some(limit);
            Ok(vec![notification(None)])
        }

        async fn mark_as_read(&self, _id: Uuid, _user_id: Option<Uuid>) -> Result<(), AppError> {
            Err(AppError::Internal("unused mock method".to_string()))
        }

        async fn mark_all_as_read(&self, _user_id: Option<Uuid>) -> Result<u64, AppError> {
            Err(AppError::Internal("unused mock method".to_string()))
        }

        async fn create_for_admin(
            &self,
            _title: String,
            _message: String,
            _order_id: Option<Uuid>,
        ) -> Result<Notification, AppError> {
            Err(AppError::Internal("unused mock method".to_string()))
        }

        async fn create_for_user(
            &self,
            _user_id: Uuid,
            _title: String,
            _message: String,
            _order_id: Option<Uuid>,
        ) -> Result<Notification, AppError> {
            Err(AppError::Internal("unused mock method".to_string()))
        }
    }

    fn notification(user_id: Option<Uuid>) -> Notification {
        Notification {
            id: Uuid::new_v4(),
            user_id,
            title: "Title".to_string(),
            message: "Message".to_string(),
            order_id: None,
            is_read: false,
            created_at: Utc::now(),
        }
    }

    #[tokio::test]
    async fn execute_clamps_large_limit() {
        let repo = Arc::new(MockNotificationRepository {
            last_limit: Mutex::new(None),
        });
        let use_case = GetNotificationsUseCase::new(repo.clone());

        use_case
            .execute(Some(Uuid::new_v4()), 1_000)
            .await
            .expect("notifications should load");

        assert_eq!(
            *repo.last_limit.lock().expect("limit mutex poisoned"),
            Some(100)
        );
    }

    #[tokio::test]
    async fn execute_uses_default_limit_for_invalid_limit() {
        let repo = Arc::new(MockNotificationRepository {
            last_limit: Mutex::new(None),
        });
        let use_case = GetNotificationsUseCase::new(repo.clone());

        use_case
            .execute(None, 0)
            .await
            .expect("notifications should load");

        assert_eq!(
            *repo.last_limit.lock().expect("limit mutex poisoned"),
            Some(50)
        );
    }
}
