use uuid::Uuid;
use rust_decimal::Decimal;
use crate::domain::entities::product::Product;
use crate::domain::repositories::admin_repository::AdminRepository;
use crate::errors::AppError;
use redis::aio::ConnectionManager;
use crate::application::cache;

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
        if let Some(name) = updates.get("name").and_then(|v| v.as_str()) {
            self.repo.update_product_field(product_id, "name", name).await?;
        }
        if let Some(category) = updates.get("category").and_then(|v| v.as_str()) {
            self.repo.update_product_field(product_id, "category", category).await?;
        }
        if let Some(price) = updates.get("price").and_then(|v| v.as_f64()) {
            self.repo.update_product_price(product_id, Decimal::try_from(price).unwrap_or_default()).await?;
        }
        if let Some(image) = updates.get("image").and_then(|v| v.as_str()) {
            self.repo.update_product_field(product_id, "image", image).await?;
        }
        if let Some(stock) = updates.get("stock").and_then(|v| v.as_i64()) {
            self.repo.update_product_stock(product_id, stock as i32).await?;
        }
        if let Some(desc) = updates.get("description").and_then(|v| v.as_str()) {
            self.repo.update_product_field(product_id, "description", desc).await?;
        }
        if let Some(add_info) = updates.get("additional_info").and_then(|v| v.as_str()) {
            self.repo.update_product_field(product_id, "additional_info", add_info).await?;
        }

        let product = self.repo.get_product_by_id(product_id).await?
            .ok_or_else(|| AppError::NotFound("Product not found".to_string()))?;

        self.repo.log_action(admin_id, "update_product", "product", &product_id.to_string(), serde_json::json!({"updates": "partial_update"})).await?;

        let product_key = format!("products:id:{}", product_id);
        cache::invalidate(&self.redis, &[
            "products:all",
            "products:category:ตัวเต็มวัย",
            "products:category:ตัวอ่อน",
            "products:category:อุปกรณ์",
            "products:category:ชุดเพาะพันธุ์",
            &product_key,
        ]).await;

        Ok(product)
    }
}
