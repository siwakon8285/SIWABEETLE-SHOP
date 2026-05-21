use crate::{
    application::use_cases::profile::{
        get_profile::GetProfileUseCase,
        update_profile::{UpdateProfileInput, UpdateProfileUseCase},
    },
    domain::entities::profile::Profile,
    errors::AppError,
    infrastructure::database::profile_db::ProfileDb,
    infrastructure::http::middleware::auth::AuthUser,
    infrastructure::http::schemas::ApiResponse,
    state::AppState,
};
use axum::{extract::State, Json};
use std::sync::Arc;

/// GET /api/v1/profile
pub async fn get_profile(
    State(state): State<AppState>,
    auth: AuthUser,
) -> Result<Json<ApiResponse<Profile>>, AppError> {
    let repo = ProfileDb::new(Arc::new(state.pool.clone()));
    let use_case = GetProfileUseCase::new(repo);

    let profile = use_case.execute(auth.user_id).await?;

    Ok(Json(ApiResponse::success(profile)))
}

/// PUT /api/v1/profile
pub async fn update_profile(
    State(state): State<AppState>,
    auth: AuthUser,
    Json(req): Json<serde_json::Value>,
) -> Result<Json<ApiResponse<Profile>>, AppError> {
    let input = UpdateProfileInput {
        username: req
            .get("username")
            .and_then(|v| v.as_str())
            .map(String::from),
        avatar: req.get("avatar").and_then(|v| v.as_str()).map(String::from),
    };

    let repo = ProfileDb::new(Arc::new(state.pool.clone()));
    let use_case = UpdateProfileUseCase::new(repo);

    let profile = use_case.execute(auth.user_id, input).await?;

    Ok(Json(ApiResponse::success(profile)))
}
