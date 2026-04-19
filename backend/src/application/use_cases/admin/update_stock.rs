use uuid::Uuid;
use crate::domain::entities::product::Product;
use crate::domain::repositories::admin_repository::AdminRepository;
use crate::errors::AppError;
use redis::aio::ConnectionManager;
use crate::application::cache;

pub struct UpdateStockUseCase<R: AdminRepository> {
    repo: R,
    redis: Option<ConnectionManager>,
}

impl<R: AdminRepository> UpdateStockUseCase<R> {
    pub fn new(repo: R, redis: Option<ConnectionManager>) -> Self {
        Self { repo, redis }
    }

    pub async fn execute(&self, admin_id: Uuid, product_id: i32, stock: i32) -> Result<Product, AppError> {
        let product = self.repo.update_stock(product_id, stock).await?
            .ok_or_else(|| AppError::NotFound("Product not found".to_string()))?;

        self.repo.log_action(admin_id, "update_stock", "product", &product_id.to_string(), serde_json::json!({"new_stock": stock})).await?;

        let product_key = format!("products:id:{}", product_id);
        cache::invalidate(&self.redis, &[
            "products:all",
            "products:category:ตัวเต็มวัย",
            "products:category:ตัวอ่อน",
            "products:category:อุปกรณ์",
            "products:category:ชุดเพาะพันธุ์",
            &product_key,
        ]).await;

        Ok(product)
    }
}
