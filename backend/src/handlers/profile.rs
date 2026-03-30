use axum::{
    extract::State,
    Json,
};
use crate::{
    state::AppState,
    errors::AppError,
    middleware::auth::AuthUser,
    models::Profile,
    schemas::ApiResponse,
};

/// GET /api/v1/profile
pub async fn get_profile(
    State(state): State<AppState>,
    auth: AuthUser,
) -> Result<Json<ApiResponse<Profile>>, AppError> {
    let profile = sqlx::query_as::<_, Profile>(
        "SELECT * FROM profiles WHERE id = $1"
    )
    .bind(auth.user_id)
    .fetch_optional(&state.pool)
    .await?
    .ok_or(AppError::NotFound("Profile not found".to_string()))?;

    Ok(Json(ApiResponse::success(profile)))
}

/// PUT /api/v1/profile
pub async fn update_profile(
    State(state): State<AppState>,
    auth: AuthUser,
    Json(req): Json<serde_json::Value>,
) -> Result<Json<ApiResponse<Profile>>, AppError> {
    // Only allow updating username and avatar
    let username = req.get("username").and_then(|v| v.as_str());
    let avatar = req.get("avatar").and_then(|v| v.as_str());

    if let Some(name) = username {
        sqlx::query("UPDATE profiles SET username = $1 WHERE id = $2")
            .bind(name)
            .bind(auth.user_id)
            .execute(&state.pool)
            .await?;
    }

    if let Some(av) = avatar {
        sqlx::query("UPDATE profiles SET avatar = $1 WHERE id = $2")
            .bind(av)
            .bind(auth.user_id)
            .execute(&state.pool)
            .await?;
    }

    let profile = sqlx::query_as::<_, Profile>("SELECT * FROM profiles WHERE id = $1")
        .bind(auth.user_id)
        .fetch_one(&state.pool)
        .await?;

    Ok(Json(ApiResponse::success(profile)))
}
