use crate::domain::entities::audit_log::AuditLog;
use crate::domain::repositories::admin_repository::AdminRepository;
use crate::errors::AppError;

pub struct ListAuditLogsUseCase<R: AdminRepository> {
    repo: R,
}

impl<R: AdminRepository> ListAuditLogsUseCase<R> {
    pub fn new(repo: R) -> Self {
        Self { repo }
    }

    pub async fn execute(&self) -> Result<Vec<AuditLog>, AppError> {
        self.repo.list_audit_logs(50).await
    }
}
