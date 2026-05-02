use axum::{
    extract::{Path, State},
    http::StatusCode,
    response::IntoResponse,
    Json,
};
use std::sync::Arc;
use uuid::Uuid;

use crate::{
    application::use_cases::products::subscribe_notification::SubscribeNotificationUseCase,
    errors::AppError,
    infrastructure::database::app_notification_db::AppNotificationDb,
    infrastructure::database::notification_db::NotificationDb,
    infrastructure::http::middleware::auth::AuthUser,
    infrastructure::http::schemas::{ApiResponse, StockNotificationRequest},
    state::AppState,
};

/// POST /api/v1/notifications/stock
pub async fn subscribe_stock_notification(
    State(state): State<AppState>,
    Json(req): Json<StockNotificationRequest>,
) -> Result<Json<ApiResponse<bool>>, AppError> {
    let repo = NotificationDb::new(Arc::new(state.pool.clone()));
    let use_case = SubscribeNotificationUseCase::new(repo);

    use_case.execute(req.email, req.product_id).await?;

    Ok(Json(ApiResponse::success(true)))
}

/// GET /api/v1/notifications
pub async fn get_app_notifications(
    State(state): State<AppState>,
    auth: AuthUser,
) -> Result<impl IntoResponse, AppError> {
    let repo = AppNotificationDb::new(Arc::new(state.pool.clone()));
    let uc =
        crate::application::use_cases::notifications::GetNotificationsUseCase::new(Arc::new(repo));

    let profile_repo =
        crate::infrastructure::database::profile_db::ProfileDb::new(Arc::new(state.pool.clone()));
    let profile_uc =
        crate::application::use_cases::profile::get_profile::GetProfileUseCase::new(profile_repo);
    let profile = profile_uc.execute(auth.user_id).await?;
    let role = profile.role.unwrap_or_else(|| "user".to_string());
    let target_user_id = if role == "admin" {
        None
    } else {
        Some(auth.user_id)
    };

    let notifications = uc.execute(target_user_id, 50).await?;

    Ok((StatusCode::OK, Json(ApiResponse::success(notifications))))
}

/// PUT /api/v1/notifications/:id/read
pub async fn mark_app_notification_read(
    State(state): State<AppState>,
    auth: AuthUser,
    Path(id): Path<Uuid>,
) -> Result<impl IntoResponse, AppError> {
    let repo = AppNotificationDb::new(Arc::new(state.pool.clone()));
    let uc = crate::application::use_cases::notifications::MarkNotificationReadUseCase::new(
        Arc::new(repo),
    );

    let profile_repo =
        crate::infrastructure::database::profile_db::ProfileDb::new(Arc::new(state.pool.clone()));
    let profile_uc =
        crate::application::use_cases::profile::get_profile::GetProfileUseCase::new(profile_repo);
    let profile = profile_uc.execute(auth.user_id).await?;
    let role = profile.role.unwrap_or_else(|| "user".to_string());
    let target_user_id = if role == "admin" {
        None
    } else {
        Some(auth.user_id)
    };

    uc.execute(id, target_user_id).await?;

    Ok((StatusCode::OK, Json(ApiResponse::success(true))))
}

/// PUT /api/v1/notifications/read-all
pub async fn mark_all_app_notifications_read(
    State(state): State<AppState>,
    auth: AuthUser,
) -> Result<impl IntoResponse, AppError> {
    let repo = AppNotificationDb::new(Arc::new(state.pool.clone()));
    let uc = crate::application::use_cases::notifications::MarkAllNotificationsReadUseCase::new(
        Arc::new(repo),
    );

    let profile_repo =
        crate::infrastructure::database::profile_db::ProfileDb::new(Arc::new(state.pool.clone()));
    let profile_uc =
        crate::application::use_cases::profile::get_profile::GetProfileUseCase::new(profile_repo);
    let profile = profile_uc.execute(auth.user_id).await?;
    let role = profile.role.unwrap_or_else(|| "user".to_string());
    let target_user_id = if role == "admin" {
        None
    } else {
        Some(auth.user_id)
    };

    let updated_count = uc.execute(target_user_id).await?;

    Ok((StatusCode::OK, Json(ApiResponse::success(updated_count))))
}
