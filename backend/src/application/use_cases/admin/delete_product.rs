use uuid::Uuid;
use crate::domain::repositories::admin_repository::AdminRepository;
use crate::errors::AppError;
use redis::aio::ConnectionManager;
use crate::application::cache;

pub struct DeleteProductUseCase<R: AdminRepository> {
    repo: R,
    redis: Option<ConnectionManager>,
}

impl<R: AdminRepository> DeleteProductUseCase<R> {
    pub fn new(repo: R, redis: Option<ConnectionManager>) -> Self {
        Self { repo, redis }
    }

    pub async fn execute(&self, admin_id: Uuid, product_id: i32) -> Result<bool, AppError> {
        self.repo.delete_product(product_id).await?;
        self.repo.log_action(admin_id, "delete_product", "product", &product_id.to_string(), serde_json::json!({})).await?;

        let product_key = format!("products:id:{}", product_id);
        cache::invalidate(&self.redis, &[
            "products:all",
            "products:category:ตัวเต็มวัย",
            "products:category:ตัวอ่อน",
            "products:category:อุปกรณ์",
            "products:category:ชุดเพาะพันธุ์",
            &product_key,
        ]).await;

        Ok(true)
    }
}
