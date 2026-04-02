use async_trait::async_trait;
use sqlx::PgPool;
use std::sync::Arc;
use uuid::Uuid;
use crate::domain::entities::delivery::DeliveryInfo;
use crate::domain::repositories::delivery_repository::DeliveryRepository;
use crate::errors::AppError;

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
            "SELECT * FROM delivery_info WHERE user_id = $1"
        )
        .bind(user_id)
        .fetch_optional(&*self.pool)
        .await?;
        
        Ok(info)
    }

    async fn upsert(
        &self, 
        user_id: Uuid, 
        full_name: &str, 
        phone: &str, 
        address: &str, 
        note: Option<&str>
    ) -> Result<DeliveryInfo, AppError> {
        let info = sqlx::query_as::<_, DeliveryInfo>(
            "INSERT INTO delivery_info (user_id, full_name, phone, address, note)
             VALUES ($1, $2, $3, $4, $5)
             ON CONFLICT (user_id)
             DO UPDATE SET full_name = $2, phone = $3, address = $4, note = $5, updated_at = NOW()
             RETURNING *"
        )
        .bind(user_id)
        .bind(full_name)
        .bind(phone)
        .bind(address)
        .bind(note)
        .fetch_one(&*self.pool)
        .await?;

        Ok(info)
    }
}
