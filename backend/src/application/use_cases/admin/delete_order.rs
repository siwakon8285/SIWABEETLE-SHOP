use uuid::Uuid;
use crate::domain::repositories::admin_repository::AdminRepository;
use crate::errors::AppError;

pub struct AdminDeleteOrderUseCase<R: AdminRepository> {
    repo: R,
}

impl<R: AdminRepository> AdminDeleteOrderUseCase<R> {
    pub fn new(repo: R) -> Self {
        Self { repo }
    }

    pub async fn execute(&self, admin_id: Uuid, order_id: &str) -> Result<(), AppError> {
        self.repo.delete_order(admin_id, order_id).await
    }
}
