use async_trait::async_trait;
use sqlx::PgPool;
use std::sync::Arc;
use crate::domain::repositories::notification_repository::NotificationRepository;
use crate::errors::AppError;

pub struct NotificationDb {
    pool: Arc<PgPool>,
}

impl NotificationDb {
    pub fn new(pool: Arc<PgPool>) -> Self {
        Self { pool }
    }
}

#[async_trait]
impl NotificationRepository for NotificationDb {
    async fn subscribe_stock(&self, email: String, product_id: i32) -> Result<(), AppError> {
        sqlx::query(
            "INSERT INTO stock_notifications (email, product_id) VALUES ($1, $2)"
        )
        .bind(email)
        .bind(product_id)
        .execute(&*self.pool)
        .await?;
        Ok(())
    }
}
