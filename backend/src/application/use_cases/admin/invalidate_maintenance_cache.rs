use crate::application::cache;
use crate::application::dtos::admin_dtos::{
    MaintenanceCacheInvalidation, MaintenanceCacheTarget,
};
use crate::domain::repositories::maintenance_repository::MaintenanceRepository;
use crate::errors::AppError;
use redis::aio::ConnectionManager;
use uuid::Uuid;

pub struct InvalidateMaintenanceCacheUseCase<R: MaintenanceRepository> {
    repo: R,
    redis: Option<ConnectionManager>,
}

impl<R: MaintenanceRepository> InvalidateMaintenanceCacheUseCase<R> {
    pub fn new(repo: R, redis: Option<ConnectionManager>) -> Self {
        Self { repo, redis }
    }

    pub async fn execute(
        &self,
        admin_id: Uuid,
        cache_type: MaintenanceCacheTarget,
    ) -> Result<MaintenanceCacheInvalidation, AppError> {
        let invalidated_keys = cache::invalidate_prefix(&self.redis, cache_type.cache_prefix()).await?;
        let redis_status = if self.redis.is_some() { "ok" } else { "unavailable" };

        self.repo
            .log_maintenance_action(
                admin_id,
                "invalidate_cache",
                cache_type.as_str(),
                serde_json::json!({
                    "cache_type": cache_type.as_str(),
                    "invalidated_keys": invalidated_keys,
                    "redis": redis_status,
                }),
            )
            .await?;

        Ok(MaintenanceCacheInvalidation {
            cache_type: cache_type.as_str().to_string(),
            redis: redis_status.to_string(),
            invalidated_keys,
        })
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use async_trait::async_trait;
    use std::sync::Mutex;

    struct MockMaintenanceRepository {
        actions: Mutex<Vec<(Uuid, String, String, serde_json::Value)>>,
    }

    #[async_trait]
    impl MaintenanceRepository for MockMaintenanceRepository {
        async fn get_maintenance_counts(
            &self,
        ) -> Result<crate::application::dtos::admin_dtos::MaintenanceDataCounts, AppError> {
            Err(AppError::Internal("unused mock method".to_string()))
        }

        async fn log_maintenance_action(
            &self,
            admin_id: Uuid,
            action: &str,
            target_id: &str,
            details: serde_json::Value,
        ) -> Result<(), AppError> {
            self.actions
                .lock()
                .expect("actions mutex poisoned")
                .push((
                    admin_id,
                    action.to_string(),
                    target_id.to_string(),
                    details,
                ));
            Ok(())
        }
    }

    #[tokio::test]
    async fn execute_succeeds_without_redis_and_writes_audit_log() {
        let admin_id = Uuid::new_v4();
        let repo = MockMaintenanceRepository {
            actions: Mutex::new(Vec::new()),
        };
        let use_case = InvalidateMaintenanceCacheUseCase::new(repo, None);

        let result = use_case
            .execute(admin_id, MaintenanceCacheTarget::Products)
            .await
            .expect("cache invalidation should degrade without redis");

        assert_eq!(result.cache_type, "products");
        assert_eq!(result.redis, "unavailable");
        assert_eq!(result.invalidated_keys, 0);

        let actions = use_case.repo.actions.lock().expect("actions mutex poisoned");
        assert_eq!(actions.len(), 1);
        assert_eq!(actions[0].0, admin_id);
        assert_eq!(actions[0].1, "invalidate_cache");
        assert_eq!(actions[0].2, "products");
    }
}
