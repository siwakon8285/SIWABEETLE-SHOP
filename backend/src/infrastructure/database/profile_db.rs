use crate::domain::entities::profile::Profile;
use crate::domain::repositories::profile_repository::ProfileRepository;
use crate::errors::AppError;
use async_trait::async_trait;
use sqlx::PgPool;
use std::sync::Arc;
use uuid::Uuid;

pub struct ProfileDb {
    pool: Arc<PgPool>,
}

impl ProfileDb {
    pub fn new(pool: Arc<PgPool>) -> Self {
        Self { pool }
    }
}

#[async_trait]
impl ProfileRepository for ProfileDb {
    async fn get_by_id(&self, id: Uuid) -> Result<Option<Profile>, AppError> {
        let profile = sqlx::query_as::<_, Profile>("SELECT * FROM profiles WHERE id = $1")
            .bind(id)
            .fetch_optional(&*self.pool)
            .await?;
        Ok(profile)
    }

    async fn update(
        &self,
        id: Uuid,
        username: Option<String>,
        avatar: Option<String>,
    ) -> Result<Profile, AppError> {
        let profile = sqlx::query_as::<_, Profile>(
            "UPDATE profiles SET 
                username = COALESCE($1, username), 
                avatar = COALESCE($2, avatar),
                updated_at = NOW()
             WHERE id = $3 
             RETURNING *",
        )
        .bind(username)
        .bind(avatar)
        .bind(id)
        .fetch_optional(&*self.pool)
        .await?
        .ok_or_else(|| AppError::NotFound("Profile not found for update".to_string()))?;

        Ok(profile)
    }
}
