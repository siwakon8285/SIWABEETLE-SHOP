use crate::application::cache;
use crate::domain::entities::product::Product;
use crate::domain::repositories::product_repository::ProductRepository;
use crate::errors::AppError;
use redis::aio::ConnectionManager;

pub struct GetProductUseCase<R: ProductRepository> {
    repository: R,
    redis: Option<ConnectionManager>,
}

impl<R: ProductRepository> GetProductUseCase<R> {
    pub fn new(repository: R, redis: Option<ConnectionManager>) -> Self {
        Self { repository, redis }
    }

    pub async fn execute(&self, id: i32) -> Result<Product, AppError> {
        let cache_key = format!("products:id:{}", id);

        if let Some(cached) = cache::get_cached::<Product>(&self.redis, &cache_key).await {
            tracing::debug!("Cache HIT: {}", cache_key);
            return Ok(cached);
        }

        tracing::debug!("Cache MISS: {}", cache_key);
        let product = self
            .repository
            .get_by_id(id)
            .await?
            .ok_or_else(|| AppError::NotFound("Product not found".to_string()))?;

        let _ = cache::set_cached(&self.redis, &cache_key, &product, 300).await;
        Ok(product)
    }
}
