use axum::{
    extract::State,
    Json,
};
use std::sync::Arc;
use crate::{
    state::AppState,
    errors::AppError,
    infrastructure::http::middleware::auth::AuthUser,
    domain::entities::delivery::DeliveryInfo,
    infrastructure::http::schemas::{ApiResponse, UpsertDeliveryRequest},
    infrastructure::database::delivery_db::DeliveryDb,
    application::use_cases::orders::{
        get_delivery::GetDeliveryUseCase,
        upsert_delivery::UpsertDeliveryUseCase,
    },
};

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

/// POST /api/v1/delivery
pub async fn upsert_delivery_info(
    State(state): State<AppState>,
    auth: AuthUser,
    Json(req): Json<UpsertDeliveryRequest>,
) -> Result<Json<ApiResponse<DeliveryInfo>>, AppError> {
    let repo = DeliveryDb::new(Arc::new(state.pool.clone()));
    let use_case = UpsertDeliveryUseCase::new(repo);

    let info = use_case
        .execute(auth.user_id, &req.full_name, &req.phone, &req.address, req.note.as_deref())
        .await?;

    Ok(Json(ApiResponse::success(info)))
}
