use crate::application::dtos::admin_dtos::MaintenanceDataCounts;
use crate::errors::AppError;
use async_trait::async_trait;
use uuid::Uuid;

#[async_trait]
pub trait MaintenanceRepository: Send + Sync {
    async fn get_maintenance_counts(&self) -> Result<MaintenanceDataCounts, AppError>;

    async fn log_maintenance_action(
        &self,
        admin_id: Uuid,
        action: &str,
        target_id: &str,
        details: serde_json::Value,
    ) -> Result<(), AppError>;
}
