use axum::{
    extract::{Path, State},
    Json,
};
use crate::{
    state::AppState,
    errors::AppError,
    middleware::auth::AuthUser,
    models::WishlistItem,
    schemas::{ApiResponse, WishlistRequest},
};

/// GET /api/v1/wishlist
pub async fn get_wishlist(
    State(state): State<AppState>,
    auth: AuthUser,
) -> Result<Json<ApiResponse<Vec<WishlistItem>>>, AppError> {
    let items = sqlx::query_as::<_, WishlistItem>(
        "SELECT * FROM wishlist WHERE user_id = $1 ORDER BY created_at DESC"
    )
    .bind(auth.user_id)
    .fetch_all(&state.pool)
    .await?;

    Ok(Json(ApiResponse::success(items)))
}

/// POST /api/v1/wishlist
pub async fn add_to_wishlist(
    State(state): State<AppState>,
    auth: AuthUser,
    Json(req): Json<WishlistRequest>,
) -> Result<Json<ApiResponse<WishlistItem>>, AppError> {
    let item = sqlx::query_as::<_, WishlistItem>(
        "INSERT INTO wishlist (user_id, product_id)
         VALUES ($1, $2)
         ON CONFLICT (user_id, product_id) DO NOTHING
         RETURNING *"
    )
    .bind(auth.user_id)
    .bind(req.product_id)
    .fetch_optional(&state.pool)
    .await?;

    match item {
        Some(i) => Ok(Json(ApiResponse::success(i))),
        None => Err(AppError::Conflict("Item already in wishlist".to_string())),
    }
}

/// DELETE /api/v1/wishlist/:product_id
pub async fn remove_from_wishlist(
    State(state): State<AppState>,
    auth: AuthUser,
    Path(product_id): Path<i32>,
) -> Result<Json<ApiResponse<bool>>, AppError> {
    sqlx::query("DELETE FROM wishlist WHERE user_id = $1 AND product_id = $2")
        .bind(auth.user_id)
        .bind(product_id)
        .execute(&state.pool)
        .await?;

    Ok(Json(ApiResponse::success(true)))
}
