use crate::{
    application::dtos::order_dtos::OrderWithItems,
    application::use_cases::orders::{
        create_order::CreateOrderUseCase, get_order::GetOrderUseCase,
        list_orders::ListOrdersUseCase,
    },
    domain::entities::order::Order,
    errors::AppError,
    infrastructure::database::{
        app_notification_db::AppNotificationDb, delivery_db::DeliveryDb, order_db::OrderDb,
        product_db::ProductDb,
    },
    infrastructure::http::middleware::auth::AuthUser,
    infrastructure::http::schemas::{ApiResponse, CreateOrderRequest},
    infrastructure::services::storage::create_signed_storage_url,
    state::AppState,
};
use axum::{
    extract::{Path, State},
    http::HeaderMap,
    Json,
};
use std::sync::Arc;
use uuid::Uuid;

/// POST /api/v1/orders
pub async fn create_order(
    State(state): State<AppState>,
    auth: AuthUser,
    headers: HeaderMap,
    Json(req): Json<CreateOrderRequest>,
) -> Result<Json<ApiResponse<Order>>, AppError> {
    let order_repo = OrderDb::new(Arc::new(state.pool.clone()));
    let product_repo = ProductDb::new(Arc::new(state.pool.clone()));
    let delivery_repo = DeliveryDb::new(Arc::new(state.pool.clone()));
    let notif_repo = AppNotificationDb::new(Arc::new(state.pool.clone()));
    let use_case = CreateOrderUseCase::new(order_repo, product_repo, delivery_repo, notif_repo);

    let idempotency_key = headers
        .get("x-idempotency-key")
        .map(|value| {
            value
                .to_str()
                .map_err(|_| AppError::BadRequest("X-Idempotency-Key must be a UUID".to_string()))
                .and_then(|raw| {
                    Uuid::parse_str(raw).map_err(|_| {
                        AppError::BadRequest("X-Idempotency-Key must be a UUID".to_string())
                    })
                })
        })
        .transpose()?;

    let order = use_case
        .execute(
            auth.user_id,
            req.items,
            req.note,
            req.expected_total,
            idempotency_key,
            &state.redis,
        )
        .await?;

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

    let mut order_with_items = use_case.execute(&order_id, auth.user_id).await?;

    if let Some(slip_url) = order_with_items.order.transfer_slip_url.as_deref() {
        order_with_items.transfer_slip_view_url = Some(
            create_signed_storage_url(
                slip_url,
                &state.config.supabase_url,
                &state.config.supabase_service_key,
                "payment-slips",
            )
            .await?,
        );
    }

    Ok(Json(ApiResponse::success(order_with_items)))
}
