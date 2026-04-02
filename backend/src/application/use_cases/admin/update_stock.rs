use uuid::Uuid;
use crate::domain::entities::product::Product;
use crate::domain::repositories::admin_repository::AdminRepository;
use crate::errors::AppError;

pub struct UpdateStockUseCase<R: AdminRepository> {
    repo: R,
}

impl<R: AdminRepository> UpdateStockUseCase<R> {
    pub fn new(repo: R) -> Self {
        Self { repo }
    }

    pub async fn execute(&self, admin_id: Uuid, product_id: i32, stock: i32) -> Result<Product, AppError> {
        let product = self.repo.update_stock(product_id, stock).await?
            .ok_or_else(|| AppError::NotFound("Product not found".to_string()))?;

        self.repo.log_action(admin_id, "update_stock", "product", &product_id.to_string(), serde_json::json!({"new_stock": stock})).await?;

        Ok(product)
    }
}
