use axum::{
    extract::State,
    Json,
};
use crate::{
    state::AppState,
    errors::AppError,
    middleware::auth::AuthUser,
    models::DeliveryInfo,
    schemas::{ApiResponse, UpsertDeliveryRequest},
};

/// GET /api/v1/delivery
pub async fn get_delivery_info(
    State(state): State<AppState>,
    auth: AuthUser,
) -> Result<Json<ApiResponse<Option<DeliveryInfo>>>, AppError> {
    let info = sqlx::query_as::<_, DeliveryInfo>(
        "SELECT * FROM delivery_info WHERE user_id = $1"
    )
    .bind(auth.user_id)
    .fetch_optional(&state.pool)
    .await?;

    Ok(Json(ApiResponse::success(info)))
}

/// POST /api/v1/delivery
pub async fn upsert_delivery_info(
    State(state): State<AppState>,
    auth: AuthUser,
    Json(req): Json<UpsertDeliveryRequest>,
) -> Result<Json<ApiResponse<DeliveryInfo>>, AppError> {
    let info = sqlx::query_as::<_, DeliveryInfo>(
        "INSERT INTO delivery_info (user_id, full_name, phone, address, note)
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (user_id)
         DO UPDATE SET full_name = $2, phone = $3, address = $4, note = $5, updated_at = NOW()
         RETURNING *"
    )
    .bind(auth.user_id)
    .bind(&req.full_name)
    .bind(&req.phone)
    .bind(&req.address)
    .bind(&req.note)
    .fetch_one(&state.pool)
    .await?;

    Ok(Json(ApiResponse::success(info)))
}
