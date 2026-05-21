use crate::{
    application::use_cases::orders::{
        delete_delivery::DeleteDeliveryUseCase,
        get_delivery::GetDeliveryUseCase,
        list_delivery::ListDeliveryUseCase,
        set_default_delivery::SetDefaultDeliveryUseCase,
        upsert_delivery::{UpsertDeliveryCommand, UpsertDeliveryUseCase},
    },
    domain::entities::delivery::DeliveryInfo,
    errors::AppError,
    infrastructure::database::delivery_db::DeliveryDb,
    infrastructure::http::middleware::auth::AuthUser,
    infrastructure::http::schemas::{ApiResponse, UpsertDeliveryRequest},
    state::AppState,
};
use axum::{
    extract::{Path, State},
    Json,
};
use std::sync::Arc;

/// GET /api/v1/delivery
pub async fn get_delivery_info(
    State(state): State<AppState>,
    auth: AuthUser,
) -> Result<Json<ApiResponse<Option<DeliveryInfo>>>, AppError> {
    let repo = DeliveryDb::new(Arc::new(state.pool.clone()));
    let use_case = GetDeliveryUseCase::new(repo);

    let info = use_case.execute(auth.user_id).await?;

    Ok(Json(ApiResponse::success(info)))
}

/// GET /api/v1/delivery/addresses
pub async fn list_delivery_addresses(
    State(state): State<AppState>,
    auth: AuthUser,
) -> Result<Json<ApiResponse<Vec<DeliveryInfo>>>, AppError> {
    let repo = DeliveryDb::new(Arc::new(state.pool.clone()));
    let use_case = ListDeliveryUseCase::new(repo);

    let addresses = use_case.execute(auth.user_id).await?;

    Ok(Json(ApiResponse::success(addresses)))
}

/// POST /api/v1/delivery
pub async fn upsert_delivery_info(
    State(state): State<AppState>,
    auth: AuthUser,
    Json(req): Json<UpsertDeliveryRequest>,
) -> Result<Json<ApiResponse<DeliveryInfo>>, AppError> {
    let repo = DeliveryDb::new(Arc::new(state.pool.clone()));
    let use_case = UpsertDeliveryUseCase::new(repo);

    let info = use_case
        .execute(
            auth.user_id,
            UpsertDeliveryCommand {
                id: req.id,
                label: req.label.as_deref(),
                full_name: &req.full_name,
                phone: &req.phone,
                address: &req.address,
                note: req.note.as_deref(),
                is_default: req.is_default.unwrap_or(false),
            },
        )
        .await?;

    Ok(Json(ApiResponse::success(info)))
}

/// PUT /api/v1/delivery/addresses/:id/default
pub async fn set_default_delivery_address(
    State(state): State<AppState>,
    auth: AuthUser,
    Path(id): Path<i32>,
) -> Result<Json<ApiResponse<DeliveryInfo>>, AppError> {
    let repo = DeliveryDb::new(Arc::new(state.pool.clone()));
    let use_case = SetDefaultDeliveryUseCase::new(repo);

    let info = use_case.execute(auth.user_id, id).await?;

    Ok(Json(ApiResponse::success(info)))
}

/// DELETE /api/v1/delivery/addresses/:id
pub async fn delete_delivery_address(
    State(state): State<AppState>,
    auth: AuthUser,
    Path(id): Path<i32>,
) -> Result<Json<ApiResponse<()>>, AppError> {
    let repo = DeliveryDb::new(Arc::new(state.pool.clone()));
    let use_case = DeleteDeliveryUseCase::new(repo);

    use_case.execute(auth.user_id, id).await?;

    Ok(Json(ApiResponse::success(())))
}
