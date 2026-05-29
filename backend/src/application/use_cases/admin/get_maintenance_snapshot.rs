use crate::application::dtos::admin_dtos::{
    MaintenanceCacheStatus, MaintenanceSnapshot, MaintenanceSystemStatus,
};
use crate::domain::repositories::maintenance_repository::MaintenanceRepository;
use crate::errors::AppError;
use redis::aio::ConnectionManager;

pub struct GetMaintenanceSnapshotUseCase<R: MaintenanceRepository> {
    repo: R,
    redis: Option<ConnectionManager>,
    backend_version: &'static str,
    uptime_seconds: u64,
}

impl<R: MaintenanceRepository> GetMaintenanceSnapshotUseCase<R> {
    pub fn new(
        repo: R,
        redis: Option<ConnectionManager>,
        backend_version: &'static str,
        uptime_seconds: u64,
    ) -> Self {
        Self {
            repo,
            redis,
            backend_version,
            uptime_seconds,
        }
    }

    pub async fn execute(&self) -> Result<MaintenanceSnapshot, AppError> {
        let data = self.repo.get_maintenance_counts().await?;
        let redis = redis_status(&self.redis).await;

        Ok(MaintenanceSnapshot {
            system: MaintenanceSystemStatus {
                status: "ready".to_string(),
                db: "ok".to_string(),
                redis: redis.to_string(),
                backend_version: self.backend_version.to_string(),
                uptime_seconds: self.uptime_seconds,
            },
            data,
            cache: MaintenanceCacheStatus {
                redis: redis.to_string(),
                product_cache_prefix: "products:".to_string(),
                order_cache_prefix: "orders:".to_string(),
            },
        })
    }
}

async fn redis_status(redis: &Option<ConnectionManager>) -> &'static str {
    let Some(redis) = redis.as_ref() else {
        return "unavailable";
    };

    let mut conn = redis.clone();
    let ping: redis::RedisResult<String> = redis::cmd("PING").query_async(&mut conn).await;
    if ping.is_ok() {
        "ok"
    } else {
        "unavailable"
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::application::dtos::admin_dtos::{MaintenanceDataCounts, OrderStatusBreakdown};
    use async_trait::async_trait;
    use std::sync::Mutex;
    use uuid::Uuid;

    struct MockMaintenanceRepository {
        counts: Mutex<Option<Result<MaintenanceDataCounts, AppError>>>,
    }

    #[async_trait]
    impl MaintenanceRepository for MockMaintenanceRepository {
        async fn get_maintenance_counts(&self) -> Result<MaintenanceDataCounts, AppError> {
            self.counts
                .lock()
                .expect("counts mutex poisoned")
                .take()
                .expect("counts should be configured")
        }

        async fn log_maintenance_action(
            &self,
            _admin_id: Uuid,
            _action: &str,
            _target_id: &str,
            _details: serde_json::Value,
        ) -> Result<(), AppError> {
            Ok(())
        }
    }

    #[tokio::test]
    async fn execute_returns_public_safe_status_and_counts() {
        let repo = MockMaintenanceRepository {
            counts: Mutex::new(Some(Ok(MaintenanceDataCounts {
                orders_by_status: vec![OrderStatusBreakdown {
                    status: "pending_payment".to_string(),
                    count: 2,
                }],
                archived_orders: 1,
                zero_stock_products: 3,
                unread_notifications: 4,
                pending_slips: 5,
            }))),
        };
        let use_case = GetMaintenanceSnapshotUseCase::new(repo, None, "0.1.0", 42);

        let snapshot = use_case.execute().await.expect("snapshot should load");

        assert_eq!(snapshot.system.status, "ready");
        assert_eq!(snapshot.system.db, "ok");
        assert_eq!(snapshot.system.redis, "unavailable");
        assert_eq!(snapshot.system.backend_version, "0.1.0");
        assert_eq!(snapshot.system.uptime_seconds, 42);
        assert_eq!(snapshot.data.archived_orders, 1);
        assert_eq!(snapshot.data.pending_slips, 5);
    }
}
