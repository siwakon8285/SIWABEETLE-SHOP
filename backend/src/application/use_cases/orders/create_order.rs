use uuid::Uuid;
use rust_decimal::Decimal;
use crate::domain::entities::order::Order;
use crate::domain::entities::product::Product;
use crate::domain::repositories::order_repository::{OrderRepository, CreateOrderInput};
use crate::domain::repositories::product_repository::ProductRepository;
use crate::errors::AppError;
use crate::application::dtos::order_dtos::CreateOrderItemDto;

pub struct CreateOrderUseCase<O: OrderRepository, P: ProductRepository> {
    order_repo: O,
    product_repo: P,
}

impl<O: OrderRepository, P: ProductRepository> CreateOrderUseCase<O, P> {
    pub fn new(order_repo: O, product_repo: P) -> Self {
        Self { order_repo, product_repo }
    }

    pub async fn execute(&self, user_id: Uuid, items: Vec<CreateOrderItemDto>, note: Option<String>, redis: &Option<redis::aio::ConnectionManager>) -> Result<Order, AppError> {
        if items.is_empty() {
            return Err(AppError::BadRequest("Order must contain at least one item".to_string()));
        }

        let order_id_str = Uuid::new_v4().to_string();
        let mut db_items: Vec<(Product, i32)> = Vec::with_capacity(items.len());
        let mut subtotal = Decimal::ZERO;

        for item in items {
            if item.quantity <= 0 {
                return Err(AppError::BadRequest("Quantity must be greater than zero".to_string()));
            }

            let product = self.product_repo.get_by_id(item.product_id).await?
                .ok_or_else(|| AppError::NotFound(format!("Product {} not found", item.product_id)))?;

            subtotal += product.price * Decimal::from(item.quantity);
            db_items.push((product, item.quantity));
        }

        let shipping = Decimal::from(100);
        let total = subtotal + shipping;
        let note_ref = note.as_deref();

        let input = CreateOrderInput {
            order_id_str: &order_id_str,
            user_id,
            items: &db_items,
            subtotal,
            shipping,
            total,
            note: note_ref,
        };

        let order = self.order_repo.create_order_with_items(input).await?;
        
        let cache_key = format!("orders:{}", user_id);
        crate::application::cache::invalidate(redis, &[&cache_key]).await;

        Ok(order)
    }
}
