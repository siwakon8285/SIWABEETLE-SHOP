use crate::application::cache;
use crate::domain::repositories::admin_repository::AdminRepository;
use crate::errors::AppError;
use redis::aio::ConnectionManager;
use uuid::Uuid;

pub struct AdminDeleteOrderUseCase<R: AdminRepository> {
    repo: R,
    redis: Option<ConnectionManager>,
}

impl<R: AdminRepository> AdminDeleteOrderUseCase<R> {
    pub fn new(repo: R, redis: Option<ConnectionManager>) -> Self {
        Self { repo, redis }
    }

    pub async fn execute(&self, admin_id: Uuid, order_id: &str) -> Result<(), AppError> {
        let order = self
            .repo
            .get_order_by_order_id(order_id)
            .await?
            .ok_or_else(|| AppError::NotFound("Order not found".to_string()))?;

        let should_restock = matches!(
            order.status.as_str(),
            "pending_payment" | "pending_confirmation" | "confirmed" | "preparing"
        );

        let product_keys = if should_restock {
            self.repo
                .get_order_items(order.id)
                .await?
                .into_iter()
                .filter_map(|item| {
                    item.product_id
                        .map(|product_id| format!("products:id:{product_id}"))
                })
                .collect::<Vec<_>>()
        } else {
            Vec::new()
        };

        self.repo.delete_order(admin_id, order_id).await?;

        if let Some(user_id) = order.user_id {
            let user_orders_key = format!("orders:{user_id}");
            cache::invalidate(&self.redis, &[&user_orders_key]).await;
        }

        if should_restock {
            let mut keys = vec![
                "products:all".to_string(),
                "products:category:adult".to_string(),
                "products:category:larva".to_string(),
                "products:category:set".to_string(),
                "products:category:accessory".to_string(),
            ];
            keys.extend(product_keys);
            let key_refs = keys.iter().map(String::as_str).collect::<Vec<_>>();
            cache::invalidate(&self.redis, &key_refs).await;
        }

        Ok(())
    }
}
