use crate::domain::entities::order::Order;
use crate::domain::repositories::admin_repository::AdminRepository;
use crate::errors::AppError;

pub struct AdminListOrdersUseCase<R: AdminRepository> {
    repo: R,
}

impl<R: AdminRepository> AdminListOrdersUseCase<R> {
    pub fn new(repo: R) -> Self {
        Self { repo }
    }

    pub async fn execute(&self) -> Result<Vec<Order>, AppError> {
        self.repo.list_all_orders().await
    }
}
