use async_trait::async_trait;
use sqlx::PgPool;
use std::sync::Arc;
use crate::domain::entities::product::Product;
use crate::domain::repositories::product_repository::ProductRepository;
use crate::errors::AppError;

pub struct ProductDb {
    pool: Arc<PgPool>,
}

impl ProductDb {
    pub fn new(pool: Arc<PgPool>) -> Self {
        Self { pool }
    }
}

#[async_trait]
impl ProductRepository for ProductDb {
    async fn list(&self, category: Option<String>) -> Result<Vec<Product>, AppError> {
        let products = if let Some(cat) = category {
            if cat == "all" {
                sqlx::query_as::<_, Product>("SELECT * FROM products ORDER BY id")
                    .fetch_all(&*self.pool)
                    .await?
            } else {
                sqlx::query_as::<_, Product>("SELECT * FROM products WHERE category = $1 ORDER BY id")
                    .bind(cat)
                    .fetch_all(&*self.pool)
                    .await?
            }
        } else {
            sqlx::query_as::<_, Product>("SELECT * FROM products ORDER BY id")
                .fetch_all(&*self.pool)
                .await?
        };

        Ok(products)
    }

    async fn get_by_id(&self, id: i32) -> Result<Option<Product>, AppError> {
        let product = sqlx::query_as::<_, Product>("SELECT * FROM products WHERE id = $1")
            .bind(id)
            .fetch_optional(&*self.pool)
            .await?;
        Ok(product)
    }
}
