use crate::domain::entities::order::Order;
use crate::domain::repositories::order_repository::OrderRepository;
use crate::errors::AppError;
use uuid::Uuid;

pub struct ListOrdersUseCase<R: OrderRepository> {
    repository: R,
}

impl<R: OrderRepository> ListOrdersUseCase<R> {
    pub fn new(repository: R) -> Self {
        Self { repository }
    }

    pub async fn execute(
        &self,
        user_id: Uuid,
        redis: &Option<redis::aio::ConnectionManager>,
    ) -> Result<Vec<Order>, AppError> {
        let cache_key = format!("orders:{}", user_id);

        if let Some(cached) =
            crate::application::cache::get_cached::<Vec<Order>>(redis, &cache_key).await
        {
            tracing::info!("Cache hit for orders user_id: {}", user_id);
            return Ok(cached);
        }

        let orders = self.repository.list_by_user(user_id).await?;

        let _ = crate::application::cache::set_cached(redis, &cache_key, &orders, 300).await;

        Ok(orders)
    }
}
