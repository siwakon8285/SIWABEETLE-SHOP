use axum::{
    extract::{Path, Query, State},
    Json,
};
use crate::{
    state::AppState,
    errors::AppError,
    models::Product,
    schemas::{ApiResponse, ProductQuery},
};

/// GET /api/v1/products?category=adult
pub async fn list_products(
    State(state): State<AppState>,
    Query(params): Query<ProductQuery>,
) -> Result<Json<ApiResponse<Vec<Product>>>, AppError> {
    let products = if let Some(cat) = &params.category {
        if cat == "all" {
            sqlx::query_as::<_, Product>("SELECT * FROM products ORDER BY id")
                .fetch_all(&state.pool)
                .await?
        } else {
            sqlx::query_as::<_, Product>("SELECT * FROM products WHERE category = $1 ORDER BY id")
                .bind(cat)
                .fetch_all(&state.pool)
                .await?
        }
    } else {
        sqlx::query_as::<_, Product>("SELECT * FROM products ORDER BY id")
            .fetch_all(&state.pool)
            .await?
    };

    Ok(Json(ApiResponse::success(products)))
}

/// GET /api/v1/products/:id
pub async fn get_product(
    State(state): State<AppState>,
    Path(id): Path<i32>,
) -> Result<Json<ApiResponse<Product>>, AppError> {
    let product = sqlx::query_as::<_, Product>("SELECT * FROM products WHERE id = $1")
        .bind(id)
        .fetch_optional(&state.pool)
        .await?;

    match product {
        Some(p) => Ok(Json(ApiResponse::success(p))),
        None => Err(AppError::NotFound("Product not found".to_string())),
    }
}
