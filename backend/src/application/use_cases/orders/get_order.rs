use crate::application::dtos::order_dtos::OrderWithItems;
use crate::domain::repositories::order_repository::OrderRepository;
use crate::errors::AppError;
use uuid::Uuid;

pub struct GetOrderUseCase<R: OrderRepository> {
    repository: R,
}

impl<R: OrderRepository> GetOrderUseCase<R> {
    pub fn new(repository: R) -> Self {
        Self { repository }
    }

    pub async fn execute(
        &self,
        order_id_str: &str,
        user_id: Uuid,
    ) -> Result<OrderWithItems, AppError> {
        let (order, items) = self
            .repository
            .get_order_with_items(order_id_str, user_id)
            .await?
            .ok_or_else(|| AppError::NotFound("Order not found".to_string()))?;

        Ok(OrderWithItems {
            order,
            items,
            transfer_slip_view_url: None,
        })
    }
}
