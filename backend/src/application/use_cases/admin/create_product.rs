use uuid::Uuid;
use rust_decimal::Decimal;
use crate::domain::entities::product::Product;
use crate::domain::repositories::admin_repository::{AdminRepository, CreateProductInput};
use crate::errors::AppError;
use redis::aio::ConnectionManager;
use crate::application::cache;

pub struct CreateProductCommand<'a> {
    pub admin_id: Uuid,
    pub name: &'a str,
    pub category: &'a str,
    pub price: f64,
    pub image_url: &'a str,
    pub stock: i32,
    pub description: &'a str,
    pub additional_info: &'a str,
}

pub struct CreateProductUseCase<R: AdminRepository> {
    repo: R,
    redis: Option<ConnectionManager>,
}

impl<R: AdminRepository> CreateProductUseCase<R> {
    pub fn new(repo: R, redis: Option<ConnectionManager>) -> Self {
        Self { repo, redis }
    }

    pub async fn execute(&self, cmd: CreateProductCommand<'_>) -> Result<Product, AppError> {
        let decimal_price = Decimal::try_from(cmd.price)
            .map_err(|_| AppError::BadRequest("Invalid price format".to_string()))?;
        if decimal_price <= Decimal::ZERO {
            return Err(AppError::BadRequest("Price must be greater than zero".to_string()));
        }

        let input = CreateProductInput {
            name: cmd.name,
            category: cmd.category,
            price: decimal_price,
            image: cmd.image_url,
            stock: cmd.stock,
            description: cmd.description,
            additional_info: cmd.additional_info,
        };

        let product = self.repo.create_product(input).await?;

        self.repo.log_action(cmd.admin_id, "create_product", "product", &product.id.to_string(), serde_json::json!({"name": cmd.name})).await?;

        cache::invalidate(&self.redis, &[
            "products:all",
            "products:category:ตัวเต็มวัย",
            "products:category:ตัวอ่อน",
            "products:category:อุปกรณ์",
            "products:category:ชุดเพาะพันธุ์",
        ]).await;

        Ok(product)
    }
}
