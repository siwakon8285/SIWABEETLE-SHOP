use crate::domain::repositories::admin_repository::AdminRepository;
use crate::errors::AppError;

pub struct AdminDeleteOrderUseCase<R: AdminRepository> {
    repo: R,
}

impl<R: AdminRepository> AdminDeleteOrderUseCase<R> {
    pub fn new(repo: R) -> Self {
        Self { repo }
    }

    pub async fn execute(&self, order_id: &str) -> Result<(), AppError> {
        self.repo.delete_order(order_id).await
    }
}
