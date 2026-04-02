use uuid::Uuid;
use crate::domain::repositories::admin_repository::AdminRepository;
use crate::errors::AppError;

pub struct DeleteProductUseCase<R: AdminRepository> {
    repo: R,
}

impl<R: AdminRepository> DeleteProductUseCase<R> {
    pub fn new(repo: R) -> Self {
        Self { repo }
    }

    pub async fn execute(&self, admin_id: Uuid, product_id: i32) -> Result<bool, AppError> {
        self.repo.delete_product(product_id).await?;
        self.repo.log_action(admin_id, "delete_product", "product", &product_id.to_string(), serde_json::json!({})).await?;
        Ok(true)
    }
}
