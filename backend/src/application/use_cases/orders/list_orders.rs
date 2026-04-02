use uuid::Uuid;
use crate::domain::entities::order::Order;
use crate::domain::repositories::order_repository::OrderRepository;
use crate::errors::AppError;

pub struct ListOrdersUseCase<R: OrderRepository> {
    repository: R,
}

impl<R: OrderRepository> ListOrdersUseCase<R> {
    pub fn new(repository: R) -> Self {
        Self { repository }
    }

    pub async fn execute(&self, user_id: Uuid) -> Result<Vec<Order>, AppError> {
        self.repository.list_by_user(user_id).await
    }
}
