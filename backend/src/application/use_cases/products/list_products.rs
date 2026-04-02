use crate::domain::entities::product::Product;
use crate::domain::repositories::product_repository::ProductRepository;
use crate::errors::AppError;

pub struct ListProductsUseCase<R: ProductRepository> {
    repository: R,
}

impl<R: ProductRepository> ListProductsUseCase<R> {
    pub fn new(repository: R) -> Self {
        Self { repository }
    }

    pub async fn execute(&self, category: Option<String>) -> Result<Vec<Product>, AppError> {
        self.repository.list(category).await
    }
}
