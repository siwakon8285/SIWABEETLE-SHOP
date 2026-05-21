use super::product_validation::{
    decimal_from_price, validate_category, validate_required_text, validate_stock,
};
use crate::application::cache;
use crate::domain::entities::product::Product;
use crate::domain::repositories::admin_repository::AdminRepository;
use crate::errors::AppError;
use redis::aio::ConnectionManager;
use uuid::Uuid;

pub struct UpdateProductUseCase<R: AdminRepository> {
    repo: R,
    redis: Option<ConnectionManager>,
}

impl<R: AdminRepository> UpdateProductUseCase<R> {
    pub fn new(repo: R, redis: Option<ConnectionManager>) -> Self {
        Self { repo, redis }
    }

    pub async fn execute(
        &self,
        admin_id: Uuid,
        product_id: i32,
        updates: &serde_json::Value,
    ) -> Result<Product, AppError> {
        if let Some(value) = updates.get("name") {
            let name = value
                .as_str()
                .ok_or_else(|| AppError::BadRequest("Product name must be text".to_string()))?;
            let name = validate_required_text(name, "Product name")?;
            self.repo
                .update_product_field(product_id, "name", name)
                .await?;
        }
        if let Some(value) = updates.get("category") {
            let category = value
                .as_str()
                .ok_or_else(|| AppError::BadRequest("Product category must be text".to_string()))?;
            let category = validate_category(category)?;
            self.repo
                .update_product_field(product_id, "category", category)
                .await?;
        }
        if let Some(value) = updates.get("price") {
            let price = value.as_f64().ok_or_else(|| {
                AppError::BadRequest("Product price must be a number".to_string())
            })?;
            let price = decimal_from_price(price)?;
            self.repo.update_product_price(product_id, price).await?;
        }
        if let Some(value) = updates.get("image") {
            let image = value
                .as_str()
                .ok_or_else(|| AppError::BadRequest("Product image must be text".to_string()))?;
            self.repo
                .update_product_field(product_id, "image", image)
                .await?;
        }
        if let Some(value) = updates.get("stock") {
            let stock = value.as_i64().ok_or_else(|| {
                AppError::BadRequest("Product stock must be an integer".to_string())
            })?;
            let stock = i32::try_from(stock)
                .map_err(|_| AppError::BadRequest("Stock is too high".to_string()))?;
            validate_stock(stock)?;
            self.repo
                .update_product_stock(admin_id, product_id, stock)
                .await?;
        }
        if let Some(value) = updates.get("description") {
            let desc = value.as_str().ok_or_else(|| {
                AppError::BadRequest("Product description must be text".to_string())
            })?;
            self.repo
                .update_product_field(product_id, "description", desc)
                .await?;
        }
        if let Some(value) = updates.get("additional_info") {
            let add_info = value.as_str().ok_or_else(|| {
                AppError::BadRequest("Product additional info must be text".to_string())
            })?;
            self.repo
                .update_product_field(product_id, "additional_info", add_info)
                .await?;
        }

        let product = self
            .repo
            .get_product_by_id(product_id)
            .await?
            .ok_or_else(|| AppError::NotFound("Product not found".to_string()))?;

        self.repo
            .log_action(
                admin_id,
                "update_product",
                "product",
                &product_id.to_string(),
                serde_json::json!({"updates": "partial_update"}),
            )
            .await?;

        let product_key = format!("products:id:{}", product_id);
        cache::invalidate(
            &self.redis,
            &[
                "products:all",
                "products:category:adult",
                "products:category:larva",
                "products:category:set",
                "products:category:accessory",
                &product_key,
            ],
        )
        .await;

        Ok(product)
    }
}
