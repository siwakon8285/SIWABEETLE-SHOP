use crate::domain::entities::delivery::DeliveryInfo;
use crate::domain::repositories::delivery_repository::{DeliveryRepository, DeliveryUpsertData};
use crate::errors::AppError;
use async_trait::async_trait;
use sqlx::PgPool;
use std::sync::Arc;
use uuid::Uuid;

pub struct DeliveryDb {
    pool: Arc<PgPool>,
}

impl DeliveryDb {
    pub fn new(pool: Arc<PgPool>) -> Self {
        Self { pool }
    }
}

#[async_trait]
impl DeliveryRepository for DeliveryDb {
    async fn get_by_user(&self, user_id: Uuid) -> Result<Option<DeliveryInfo>, AppError> {
        let info = sqlx::query_as::<_, DeliveryInfo>(
            "SELECT *
             FROM delivery_info
             WHERE user_id = $1
             ORDER BY is_default DESC, updated_at DESC NULLS LAST, id DESC
             LIMIT 1",
        )
        .bind(user_id)
        .fetch_optional(&*self.pool)
        .await?;

        Ok(info)
    }

    async fn list_by_user(&self, user_id: Uuid) -> Result<Vec<DeliveryInfo>, AppError> {
        let addresses = sqlx::query_as::<_, DeliveryInfo>(
            "SELECT *
             FROM delivery_info
             WHERE user_id = $1
             ORDER BY is_default DESC, updated_at DESC NULLS LAST, id DESC",
        )
        .bind(user_id)
        .fetch_all(&*self.pool)
        .await?;

        Ok(addresses)
    }

    async fn upsert(
        &self,
        user_id: Uuid,
        data: DeliveryUpsertData,
    ) -> Result<DeliveryInfo, AppError> {
        let mut tx = self.pool.begin().await?;
        let address_count: i64 =
            sqlx::query_scalar("SELECT COUNT(*) FROM delivery_info WHERE user_id = $1")
                .bind(user_id)
                .fetch_one(&mut *tx)
                .await?;
        let should_be_default = data.is_default || address_count == 0;

        if should_be_default {
            sqlx::query("UPDATE delivery_info SET is_default = false WHERE user_id = $1")
                .bind(user_id)
                .execute(&mut *tx)
                .await?;
        }

        let mut info = if let Some(id) = data.id {
            sqlx::query_as::<_, DeliveryInfo>(
                "UPDATE delivery_info
                 SET label = $3,
                     full_name = $4,
                     phone = $5,
                     address = $6,
                     note = $7,
                     is_default = $8,
                     updated_at = NOW()
                 WHERE id = $1 AND user_id = $2
                 RETURNING *",
            )
            .bind(id)
            .bind(user_id)
            .bind(&data.label)
            .bind(&data.full_name)
            .bind(&data.phone)
            .bind(&data.address)
            .bind(data.note.as_deref())
            .bind(should_be_default)
            .fetch_optional(&mut *tx)
            .await?
            .ok_or_else(|| AppError::NotFound("ไม่พบที่อยู่จัดส่งนี้".to_string()))?
        } else {
            sqlx::query_as::<_, DeliveryInfo>(
                "INSERT INTO delivery_info (user_id, label, full_name, phone, address, note, is_default)
                 VALUES ($1, $2, $3, $4, $5, $6, $7)
                 RETURNING *"
            )
            .bind(user_id)
            .bind(&data.label)
            .bind(&data.full_name)
            .bind(&data.phone)
            .bind(&data.address)
            .bind(data.note.as_deref())
            .bind(should_be_default)
            .fetch_one(&mut *tx)
            .await?
        };

        if !should_be_default {
            sqlx::query(
                "UPDATE delivery_info
                 SET is_default = true, updated_at = NOW()
                 WHERE id = (
                     SELECT id
                     FROM delivery_info
                     WHERE user_id = $1
                     ORDER BY is_default DESC, updated_at DESC NULLS LAST, id DESC
                     LIMIT 1
                 )
                 AND NOT EXISTS (
                     SELECT 1
                     FROM delivery_info
                     WHERE user_id = $1 AND is_default = true
                 )",
            )
            .bind(user_id)
            .execute(&mut *tx)
            .await?;

            info = sqlx::query_as::<_, DeliveryInfo>(
                "SELECT * FROM delivery_info WHERE id = $1 AND user_id = $2",
            )
            .bind(info.id)
            .bind(user_id)
            .fetch_one(&mut *tx)
            .await?;
        }

        tx.commit().await?;

        Ok(info)
    }

    async fn set_default(&self, user_id: Uuid, delivery_id: i32) -> Result<DeliveryInfo, AppError> {
        let mut tx = self.pool.begin().await?;
        let exists: Option<i32> =
            sqlx::query_scalar("SELECT id FROM delivery_info WHERE id = $1 AND user_id = $2")
                .bind(delivery_id)
                .bind(user_id)
                .fetch_optional(&mut *tx)
                .await?;

        if exists.is_none() {
            return Err(AppError::NotFound("ไม่พบที่อยู่จัดส่งนี้".to_string()));
        }

        sqlx::query("UPDATE delivery_info SET is_default = false WHERE user_id = $1")
            .bind(user_id)
            .execute(&mut *tx)
            .await?;

        let info = sqlx::query_as::<_, DeliveryInfo>(
            "UPDATE delivery_info
             SET is_default = true, updated_at = NOW()
             WHERE id = $1 AND user_id = $2
             RETURNING *",
        )
        .bind(delivery_id)
        .bind(user_id)
        .fetch_one(&mut *tx)
        .await?;

        tx.commit().await?;
        Ok(info)
    }

    async fn delete(&self, user_id: Uuid, delivery_id: i32) -> Result<(), AppError> {
        let mut tx = self.pool.begin().await?;
        let deleted_default: Option<bool> = sqlx::query_scalar(
            "DELETE FROM delivery_info
             WHERE id = $1 AND user_id = $2
             RETURNING is_default",
        )
        .bind(delivery_id)
        .bind(user_id)
        .fetch_optional(&mut *tx)
        .await?;

        let Some(was_default) = deleted_default else {
            return Err(AppError::NotFound("ไม่พบที่อยู่จัดส่งนี้".to_string()));
        };

        if was_default {
            sqlx::query(
                "UPDATE delivery_info
                 SET is_default = true, updated_at = NOW()
                 WHERE id = (
                     SELECT id
                     FROM delivery_info
                     WHERE user_id = $1
                     ORDER BY updated_at DESC NULLS LAST, id DESC
                     LIMIT 1
                 )",
            )
            .bind(user_id)
            .execute(&mut *tx)
            .await?;
        }

        tx.commit().await?;
        Ok(())
    }
}
