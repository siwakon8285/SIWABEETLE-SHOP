use crate::{
    application::use_cases::products::{
        add_to_wishlist::AddToWishlistUseCase, get_wishlist::GetWishlistUseCase,
        remove_from_wishlist::RemoveFromWishlistUseCase,
    },
    domain::entities::wishlist::WishlistItem,
    errors::AppError,
    infrastructure::database::wishlist_db::WishlistDb,
    infrastructure::http::middleware::auth::AuthUser,
    infrastructure::http::schemas::{ApiResponse, WishlistRequest},
    state::AppState,
};
use axum::{
    extract::{Path, State},
    Json,
};
use std::sync::Arc;

/// GET /api/v1/wishlist
pub async fn get_wishlist(
    State(state): State<AppState>,
    auth: AuthUser,
) -> Result<Json<ApiResponse<Vec<WishlistItem>>>, AppError> {
    let repo = WishlistDb::new(Arc::new(state.pool.clone()));
    let use_case = GetWishlistUseCase::new(repo);

    let items = use_case.execute(auth.user_id, &state.redis).await?;

    Ok(Json(ApiResponse::success(items)))
}

/// POST /api/v1/wishlist
pub async fn add_to_wishlist(
    State(state): State<AppState>,
    auth: AuthUser,
    Json(req): Json<WishlistRequest>,
) -> Result<Json<ApiResponse<WishlistItem>>, AppError> {
    let repo = WishlistDb::new(Arc::new(state.pool.clone()));
    let use_case = AddToWishlistUseCase::new(repo);

    let item = use_case
        .execute(auth.user_id, req.product_id, &state.redis)
        .await?;

    Ok(Json(ApiResponse::success(item)))
}

/// DELETE /api/v1/wishlist/:product_id
pub async fn remove_from_wishlist(
    State(state): State<AppState>,
    auth: AuthUser,
    Path(product_id): Path<i32>,
) -> Result<Json<ApiResponse<bool>>, AppError> {
    let repo = WishlistDb::new(Arc::new(state.pool.clone()));
    let use_case = RemoveFromWishlistUseCase::new(repo);

    use_case
        .execute(auth.user_id, product_id, &state.redis)
        .await?;

    Ok(Json(ApiResponse::success(true)))
}
