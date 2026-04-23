use axum::{
    extract::{Path, State},
    Json,
};
use std::sync::Arc;
use crate::{
    state::AppState,
    errors::AppError,
    infrastructure::http::middleware::auth::AuthUser,
    domain::entities::order::Order,
    infrastructure::http::schemas::{ApiResponse, CreateOrderRequest},
    application::dtos::order_dtos::OrderWithItems,
    infrastructure::database::{delivery_db::DeliveryDb, order_db::OrderDb, product_db::ProductDb},
    application::use_cases::orders::{
        create_order::CreateOrderUseCase,
        list_orders::ListOrdersUseCase,
        get_order::GetOrderUseCase,
    },
};

/// POST /api/v1/orders
pub async fn create_order(
    State(state): State<AppState>,
    auth: AuthUser,
    Json(req): Json<CreateOrderRequest>,
) -> Result<Json<ApiResponse<Order>>, AppError> {
    let order_repo = OrderDb::new(Arc::new(state.pool.clone()));
    let product_repo = ProductDb::new(Arc::new(state.pool.clone()));
    let delivery_repo = DeliveryDb::new(Arc::new(state.pool.clone()));
    let use_case = CreateOrderUseCase::new(order_repo, product_repo, delivery_repo);

    let order = use_case.execute(auth.user_id, req.items, req.note, &state.redis).await?;

    Ok(Json(ApiResponse::success(order)))
}

/// GET /api/v1/orders
pub async fn list_user_orders(
    State(state): State<AppState>,
    auth: AuthUser,
) -> Result<Json<ApiResponse<Vec<Order>>>, AppError> {
    let repo = OrderDb::new(Arc::new(state.pool.clone()));
    let use_case = ListOrdersUseCase::new(repo);

    let orders = use_case.execute(auth.user_id, &state.redis).await?;

    Ok(Json(ApiResponse::success(orders)))
}

/// GET /api/v1/orders/:order_id
pub async fn get_order(
    State(state): State<AppState>,
    auth: AuthUser,
    Path(order_id): Path<String>,
) -> Result<Json<ApiResponse<OrderWithItems>>, AppError> {
    let repo = OrderDb::new(Arc::new(state.pool.clone()));
    let use_case = GetOrderUseCase::new(repo);

    let order_with_items = use_case.execute(&order_id, auth.user_id).await?;

    Ok(Json(ApiResponse::success(order_with_items)))
}
