use crate::domain::entities::notification::Notification;
use crate::domain::repositories::app_notification_repo::AppNotificationRepository;
use crate::errors::AppError;
use async_trait::async_trait;
use sqlx::PgPool;
use std::sync::Arc;
use uuid::Uuid;

pub struct AppNotificationDb {
    pool: Arc<PgPool>,
}

impl AppNotificationDb {
    pub fn new(pool: Arc<PgPool>) -> Self {
        Self { pool }
    }
}

#[async_trait]
impl AppNotificationRepository for AppNotificationDb {
    async fn get_for_user(&self, user_id: Uuid, limit: i64) -> Result<Vec<Notification>, AppError> {
        let notifications = sqlx::query_as::<_, Notification>(
            "SELECT id, user_id, title, message, order_id, is_read, created_at
             FROM notifications
             WHERE user_id = $1
             ORDER BY created_at DESC
             LIMIT $2",
        )
        .bind(user_id)
        .bind(limit)
        .fetch_all(&*self.pool)
        .await
        .map_err(AppError::Database)?;

        Ok(notifications)
    }

    async fn get_for_admin(&self, limit: i64) -> Result<Vec<Notification>, AppError> {
        let notifications = sqlx::query_as::<_, Notification>(
            "SELECT id, user_id, title, message, order_id, is_read, created_at
             FROM notifications
             WHERE user_id IS NULL
             ORDER BY created_at DESC
             LIMIT $1",
        )
        .bind(limit)
        .fetch_all(&*self.pool)
        .await
        .map_err(AppError::Database)?;

        Ok(notifications)
    }

    async fn mark_as_read(&self, id: Uuid, user_id: Option<Uuid>) -> Result<(), AppError> {
        let result = if let Some(uid) = user_id {
            sqlx::query("UPDATE notifications SET is_read = true WHERE id = $1 AND user_id = $2")
                .bind(id)
                .bind(uid)
                .execute(&*self.pool)
                .await
                .map_err(AppError::Database)?
        } else {
            sqlx::query("UPDATE notifications SET is_read = true WHERE id = $1 AND user_id IS NULL")
                .bind(id)
                .execute(&*self.pool)
                .await
                .map_err(AppError::Database)?
        };

        if result.rows_affected() == 0 {
            return Err(AppError::NotFound("Notification not found".to_string()));
        }
        Ok(())
    }

    async fn mark_all_as_read(&self, user_id: Option<Uuid>) -> Result<u64, AppError> {
        let result = if let Some(uid) = user_id {
            sqlx::query(
                "UPDATE notifications SET is_read = true WHERE user_id = $1 AND is_read = false",
            )
            .bind(uid)
            .execute(&*self.pool)
            .await
            .map_err(AppError::Database)?
        } else {
            sqlx::query(
                "UPDATE notifications SET is_read = true WHERE user_id IS NULL AND is_read = false",
            )
            .execute(&*self.pool)
            .await
            .map_err(AppError::Database)?
        };

        Ok(result.rows_affected())
    }

    async fn create_for_admin(
        &self,
        title: String,
        message: String,
        order_id: Option<Uuid>,
    ) -> Result<Notification, AppError> {
        let notification = sqlx::query_as::<_, Notification>(
            "INSERT INTO notifications (user_id, title, message, order_id)
             VALUES ($1, $2, $3, $4)
             RETURNING id, user_id, title, message, order_id, is_read, created_at",
        )
        .bind(Option::<Uuid>::None)
        .bind(&title)
        .bind(&message)
        .bind(order_id)
        .fetch_one(&*self.pool)
        .await
        .map_err(AppError::Database)?;

        Ok(notification)
    }
    async fn create_for_user(
        &self,
        user_id: Uuid,
        title: String,
        message: String,
        order_id: Option<Uuid>,
    ) -> Result<Notification, AppError> {
        let notification = sqlx::query_as::<_, Notification>(
            "INSERT INTO notifications (user_id, title, message, order_id)
             VALUES ($1, $2, $3, $4)
             RETURNING id, user_id, title, message, order_id, is_read, created_at",
        )
        .bind(user_id)
        .bind(&title)
        .bind(&message)
        .bind(order_id)
        .fetch_one(&*self.pool)
        .await
        .map_err(AppError::Database)?;

        Ok(notification)
    }
}
