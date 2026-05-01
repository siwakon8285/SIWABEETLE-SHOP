use super::product_validation::{
    decimal_from_price, validate_category, validate_required_text, validate_stock,
};
use crate::application::cache;
use crate::domain::entities::product::Product;
use crate::domain::repositories::admin_repository::{AdminRepository, CreateProductInput};
use crate::errors::AppError;
use redis::aio::ConnectionManager;
use uuid::Uuid;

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
        let name = validate_required_text(cmd.name, "Product name")?;
        let category = validate_category(cmd.category)?;
        let decimal_price = decimal_from_price(cmd.price)?;
        validate_stock(cmd.stock)?;

        let input = CreateProductInput {
            name,
            category,
            price: decimal_price,
            image: cmd.image_url,
            stock: cmd.stock,
            description: cmd.description,
            additional_info: cmd.additional_info,
        };

        let product = self.repo.create_product(input).await?;

        self.repo
            .log_action(
                cmd.admin_id,
                "create_product",
                "product",
                &product.id.to_string(),
                serde_json::json!({"name": cmd.name}),
            )
            .await?;

        cache::invalidate(
            &self.redis,
            &[
                "products:all",
                "products:category:adult",
                "products:category:larva",
                "products:category:set",
                "products:category:accessory",
            ],
        )
        .await;

        Ok(product)
    }
}
