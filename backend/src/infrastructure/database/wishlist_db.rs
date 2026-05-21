use crate::domain::entities::wishlist::WishlistItem;
use crate::domain::repositories::wishlist_repository::WishlistRepository;
use crate::errors::AppError;
use async_trait::async_trait;
use sqlx::PgPool;
use std::sync::Arc;
use uuid::Uuid;

pub struct WishlistDb {
    pool: Arc<PgPool>,
}

impl WishlistDb {
    pub fn new(pool: Arc<PgPool>) -> Self {
        Self { pool }
    }
}

#[async_trait]
impl WishlistRepository for WishlistDb {
    async fn list_by_user(&self, user_id: Uuid) -> Result<Vec<WishlistItem>, AppError> {
        let items = sqlx::query_as::<_, WishlistItem>(
            "SELECT * FROM wishlist WHERE user_id = $1 ORDER BY created_at DESC",
        )
        .bind(user_id)
        .fetch_all(&*self.pool)
        .await?;
        Ok(items)
    }

    async fn add(&self, user_id: Uuid, product_id: i32) -> Result<Option<WishlistItem>, AppError> {
        let item = sqlx::query_as::<_, WishlistItem>(
            "INSERT INTO wishlist (user_id, product_id)
             VALUES ($1, $2)
             ON CONFLICT (user_id, product_id) DO NOTHING
             RETURNING *",
        )
        .bind(user_id)
        .bind(product_id)
        .fetch_optional(&*self.pool)
        .await?;
        Ok(item)
    }

    async fn remove(&self, user_id: Uuid, product_id: i32) -> Result<(), AppError> {
        sqlx::query("DELETE FROM wishlist WHERE user_id = $1 AND product_id = $2")
            .bind(user_id)
            .bind(product_id)
            .execute(&*self.pool)
            .await?;
        Ok(())
    }
}
