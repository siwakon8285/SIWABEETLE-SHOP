use crate::domain::entities::product::Product;
use crate::domain::repositories::product_repository::ProductRepository;
use crate::errors::AppError;
use redis::aio::ConnectionManager;
use crate::application::cache;

pub struct ListProductsUseCase<R: ProductRepository> {
    repository: R,
    redis: Option<ConnectionManager>,
}

impl<R: ProductRepository> ListProductsUseCase<R> {
    pub fn new(repository: R, redis: Option<ConnectionManager>) -> Self {
        Self { repository, redis }
    }

    pub async fn execute(&self, category: Option<String>) -> Result<Vec<Product>, AppError> {
        let cache_key = match &category {
            Some(cat) => format!("products:category:{}", cat),
            None => "products:all".to_string(),
        };

        if let Some(cached) = cache::get_cached::<Vec<Product>>(&self.redis, &cache_key).await {
            tracing::debug!("Cache HIT: {}", cache_key);
            return Ok(cached);
        }

        tracing::debug!("Cache MISS: {}", cache_key);
        let products = self.repository.list(category).await?;

        let _ = cache::set_cached(&self.redis, &cache_key, &products, 300).await;
        Ok(products)
    }
}
