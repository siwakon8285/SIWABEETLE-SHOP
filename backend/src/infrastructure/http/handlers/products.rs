use crate::{
    application::use_cases::products::{
        get_product::GetProductUseCase, list_products::ListProductsUseCase,
    },
    domain::entities::product::Product,
    errors::AppError,
    infrastructure::database::product_db::ProductDb,
    infrastructure::http::schemas::{ApiResponse, ProductQuery},
    state::AppState,
};
use axum::{
    extract::{Path, Query, State},
    Json,
};
use std::sync::Arc;

/// GET /api/v1/products?category=adult
pub async fn list_products(
    State(state): State<AppState>,
    Query(params): Query<ProductQuery>,
) -> Result<Json<ApiResponse<Vec<Product>>>, AppError> {
    let repo = ProductDb::new(Arc::new(state.pool.clone()));
    let use_case = ListProductsUseCase::new(repo, state.redis.clone());

    let products = use_case.execute(params.category).await?;

    Ok(Json(ApiResponse::success(products)))
}

/// GET /api/v1/products/:id
pub async fn get_product(
    State(state): State<AppState>,
    Path(id): Path<i32>,
) -> Result<Json<ApiResponse<Product>>, AppError> {
    let repo = ProductDb::new(Arc::new(state.pool.clone()));
    let use_case = GetProductUseCase::new(repo, state.redis.clone());

    let product = use_case.execute(id).await?;

    Ok(Json(ApiResponse::success(product)))
}
