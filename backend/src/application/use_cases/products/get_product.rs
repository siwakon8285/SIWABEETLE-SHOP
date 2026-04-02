use crate::domain::entities::product::Product;
use crate::domain::repositories::product_repository::ProductRepository;
use crate::errors::AppError;

pub struct GetProductUseCase<R: ProductRepository> {
    repository: R,
}

impl<R: ProductRepository> GetProductUseCase<R> {
    pub fn new(repository: R) -> Self {
        Self { repository }
    }

    pub async fn execute(&self, id: i32) -> Result<Product, AppError> {
        self.repository
            .get_by_id(id)
            .await?
            .ok_or_else(|| AppError::NotFound("Product not found".to_string()))
    }
}
