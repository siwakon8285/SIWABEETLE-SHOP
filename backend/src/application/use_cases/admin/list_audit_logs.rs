use crate::domain::entities::audit_log::AuditLog;
use crate::domain::repositories::admin_repository::AdminRepository;
use crate::errors::AppError;

const DEFAULT_AUDIT_LOG_LIMIT: i32 = 50;
const MAX_AUDIT_LOG_LIMIT: i32 = 200;

pub struct ListAuditLogsUseCase<R: AdminRepository> {
    repo: R,
}

impl<R: AdminRepository> ListAuditLogsUseCase<R> {
    pub fn new(repo: R) -> Self {
        Self { repo }
    }

    pub async fn execute(&self, limit: Option<i32>) -> Result<Vec<AuditLog>, AppError> {
        self.repo.list_audit_logs(normalize_limit(limit)).await
    }
}

fn normalize_limit(limit: Option<i32>) -> i32 {
    match limit {
        Some(value) if value > 0 => value.min(MAX_AUDIT_LOG_LIMIT),
        _ => DEFAULT_AUDIT_LOG_LIMIT,
    }
}

#[cfg(test)]
mod tests {
    use super::{normalize_limit, DEFAULT_AUDIT_LOG_LIMIT, MAX_AUDIT_LOG_LIMIT};

    #[test]
    fn normalize_limit_uses_default_for_missing_or_invalid_values() {
        assert_eq!(normalize_limit(None), DEFAULT_AUDIT_LOG_LIMIT);
        assert_eq!(normalize_limit(Some(0)), DEFAULT_AUDIT_LOG_LIMIT);
        assert_eq!(normalize_limit(Some(-10)), DEFAULT_AUDIT_LOG_LIMIT);
    }

    #[test]
    fn normalize_limit_clamps_large_values() {
        assert_eq!(normalize_limit(Some(75)), 75);
        assert_eq!(normalize_limit(Some(999)), MAX_AUDIT_LOG_LIMIT);
    }
}
