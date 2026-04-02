use uuid::Uuid;
use rust_decimal::Decimal;
use crate::domain::entities::product::Product;
use crate::domain::repositories::admin_repository::AdminRepository;
use crate::errors::AppError;

pub struct CreateProductUseCase<R: AdminRepository> {
    repo: R,
}

impl<R: AdminRepository> CreateProductUseCase<R> {
    pub fn new(repo: R) -> Self {
        Self { repo }
    }

    pub async fn execute(
        &self,
        admin_id: Uuid,
        name: &str,
        category: &str,
        price: f64,
        image_url: &str,
        stock: i32,
        description: &str,
        additional_info: &str,
    ) -> Result<Product, AppError> {
        let decimal_price = Decimal::try_from(price).unwrap_or_default();

        let product = self.repo.create_product(
            name, category, decimal_price, image_url, stock, description, additional_info
        ).await?;

        self.repo.log_action(admin_id, "create_product", "product", &product.id.to_string(), serde_json::json!({"name": name})).await?;

        Ok(product)
    }
}
