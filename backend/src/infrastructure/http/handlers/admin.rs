use crate::{
    application::use_cases::admin::{
        AdminDeleteOrderUseCase, AdminGetOrderUseCase, AdminListOrdersUseCase,
        AdminUpdateOrderUseCase, Check2faUseCase, CreateProductUseCase, DeleteProductUseCase,
        GetAnalyticsUseCase, GetMaintenanceSnapshotUseCase, InvalidateMaintenanceCacheUseCase,
        ListAuditLogsUseCase, ReviewPaymentSlipUseCase, Setup2faUseCase, UpdateProductUseCase,
        UpdateStockUseCase, Verify2faUseCase,
    },
    application::utils::totp::verify_totp_code,
    domain::entities::audit_log::AuditLog,
    domain::entities::order::Order,
    domain::entities::product::Product,
    domain::repositories::admin_repository::AdminRepository,
    errors::AppError,
    infrastructure::database::admin_db::AdminDb,
    infrastructure::database::app_notification_db::AppNotificationDb,
    infrastructure::http::middleware::auth::AuthUser,
    infrastructure::http::schemas::{
        ApiResponse, CreateProductRequest, InvalidateMaintenanceCacheRequest, ListAuditLogsQuery,
        ReviewPaymentSlipRequest, UpdateOrderRequest, UpdateProductRequest, UpdateStockRequest,
        Verify2FaRequest,
    },
    infrastructure::services::storage::{create_signed_storage_url, upload_to_supabase_storage},
    state::AppState,
};
use axum::{
    extract::{Path, Query, State},
    Json,
};
use std::sync::Arc;

async fn verify_admin(
    state: &AppState,
    auth: &AuthUser,
    headers: &axum::http::HeaderMap,
    require_2fa: bool,
) -> Result<crate::domain::entities::profile::Profile, AppError> {
    let repo = AdminDb::new(Arc::new(state.pool.clone()));
    let profile = repo
        .get_profile(auth.user_id)
        .await?
        .ok_or(AppError::Forbidden(
            "Only admins can perform this action".to_string(),
        ))?;

    if profile.role.as_deref() != Some("admin") {
        tracing::warn!(
            "User {} is not admin (role={:?})",
            auth.user_id,
            profile.role
        );
        return Err(AppError::Forbidden(
            "Only admins can perform this action".to_string(),
        ));
    }

    if require_2fa {
        if profile.totp_enabled != Some(true) {
            tracing::warn!(
                "Admin {} attempted sensitive action without 2FA enrolled",
                auth.user_id
            );
            return Err(AppError::Forbidden(
                "2FA enrollment is mandatory for this action".to_string(),
            ));
        }

        // 1. Check Redis for active 2FA session
        let session_key = format!("admin_2fa_session:{}", auth.user_id);
        let mut session_valid = false;

        if let Some(redis_manager) = &state.redis {
            let mut conn = redis_manager.clone();

            let is_verified: Option<bool> = redis::cmd("GET")
                .arg(&session_key)
                .query_async(&mut conn)
                .await
                .unwrap_or(None);
            if is_verified == Some(true) {
                session_valid = true;
            }
        }

        if !session_valid {
            // 2. Fallback to header check if no active session
            let code = headers
                .get("x-totp-code")
                .and_then(|v| v.to_str().ok())
                .unwrap_or("");

            if code.is_empty() {
                tracing::warn!(
                    "2FA required but no session or x-totp-code found for user {}",
                    auth.user_id
                );
                return Err(AppError::Unauthorized(
                    "2FA session expired or missing. Please verify 2FA again.".to_string(),
                ));
            }

            let secret = profile.totp_secret.as_deref().unwrap_or("");
            let decrypted_secret = if !secret.is_empty() {
                let key = state.config.totp_encryption_key.clone();
                crate::application::utils::crypto::decrypt(secret, &key)
                    .map_err(|_| AppError::Internal("TOTP setup error".to_string()))?
            } else {
                "".to_string()
            };

            if !verify_totp_code(&decrypted_secret, code) {
                tracing::warn!("2FA verification failed for user {}", auth.user_id);
                return Err(AppError::Unauthorized("Invalid 2FA code".to_string()));
            }
        }
    }

    Ok(profile)
}

/// PUT /api/v1/admin/stock/:id
pub async fn update_stock(
    State(state): State<AppState>,
    auth: AuthUser,
    headers: axum::http::HeaderMap,
    Path(id): Path<i32>,
    Json(req): Json<UpdateStockRequest>,
) -> Result<Json<ApiResponse<Product>>, AppError> {
    let _profile = verify_admin(&state, &auth, &headers, true).await?;
    let repo = AdminDb::new(Arc::new(state.pool.clone()));
    let use_case = UpdateStockUseCase::new(repo, state.redis.clone());
    let product = use_case.execute(auth.user_id, id, req.stock).await?;
    Ok(Json(ApiResponse::success(product)))
}

/// POST /api/v1/admin/products
pub async fn admin_create_product(
    State(state): State<AppState>,
    auth: AuthUser,
    headers: axum::http::HeaderMap,
    Json(req): Json<CreateProductRequest>,
) -> Result<Json<ApiResponse<Product>>, AppError> {
    let _profile = verify_admin(&state, &auth, &headers, true).await?;

    let name = req.name.trim();
    if name.is_empty() {
        return Err(AppError::BadRequest("Product name is required".to_string()));
    }
    let category = req.category.trim();
    if category.is_empty() {
        return Err(AppError::BadRequest(
            "Product category is required".to_string(),
        ));
    }
    if req.price <= 0.0 {
        return Err(AppError::BadRequest(
            "Price must be greater than zero".to_string(),
        ));
    }
    if req.stock < 0 {
        return Err(AppError::BadRequest("Stock cannot be negative".to_string()));
    }

    let image = req.image.as_deref().unwrap_or("");

    let final_image_url = if !image.is_empty() {
        upload_to_supabase_storage(
            image,
            &state.config.supabase_url,
            &state.config.supabase_service_key,
            "product-images",
        )
        .await
        .map_err(|e| {
            tracing::error!("Storage upload failed: {}", e);
            AppError::Internal("Image upload failed".into())
        })?
    } else {
        "".to_string()
    };

    let repo = AdminDb::new(Arc::new(state.pool.clone()));
    let use_case = CreateProductUseCase::new(repo, state.redis.clone());

    let cmd = crate::application::use_cases::admin::create_product::CreateProductCommand {
        admin_id: auth.user_id,
        name,
        category,
        price: req.price,
        image_url: &final_image_url,
        stock: req.stock,
        description: req.description.as_deref().unwrap_or(""),
        additional_info: req.additional_info.as_deref().unwrap_or(""),
    };

    let product = use_case.execute(cmd).await?;

    Ok(Json(ApiResponse::success(product)))
}

/// PUT /api/v1/admin/products/:id
pub async fn admin_update_product(
    State(state): State<AppState>,
    auth: AuthUser,
    headers: axum::http::HeaderMap,
    Path(id): Path<i32>,
    Json(req): Json<UpdateProductRequest>,
) -> Result<Json<ApiResponse<Product>>, AppError> {
    let _profile = verify_admin(&state, &auth, &headers, true).await?;

    if let Some(name) = req.name.as_deref() {
        if name.trim().is_empty() {
            return Err(AppError::BadRequest(
                "Product name cannot be empty".to_string(),
            ));
        }
    }
    if let Some(category) = req.category.as_deref() {
        if category.trim().is_empty() {
            return Err(AppError::BadRequest(
                "Product category cannot be empty".to_string(),
            ));
        }
    }
    if let Some(price) = req.price {
        if price <= 0.0 {
            return Err(AppError::BadRequest(
                "Price must be greater than zero".to_string(),
            ));
        }
    }
    if let Some(stock) = req.stock {
        if stock < 0 {
            return Err(AppError::BadRequest("Stock cannot be negative".to_string()));
        }
    }

    let mut updates = serde_json::Map::new();
    if let Some(name) = req.name {
        updates.insert(
            "name".to_string(),
            serde_json::Value::String(name.trim().to_string()),
        );
    }
    if let Some(category) = req.category {
        updates.insert(
            "category".to_string(),
            serde_json::Value::String(category.trim().to_string()),
        );
    }
    if let Some(price) = req.price {
        updates.insert("price".to_string(), serde_json::json!(price));
    }
    if let Some(stock) = req.stock {
        updates.insert("stock".to_string(), serde_json::json!(stock));
    }
    if let Some(description) = req.description {
        updates.insert(
            "description".to_string(),
            serde_json::Value::String(description),
        );
    }
    if let Some(additional_info) = req.additional_info {
        updates.insert(
            "additional_info".to_string(),
            serde_json::Value::String(additional_info),
        );
    }

    // Handle image upload if present
    if let Some(image) = req.image.as_deref() {
        if !image.is_empty() {
            let final_image_url = upload_to_supabase_storage(
                image,
                &state.config.supabase_url,
                &state.config.supabase_service_key,
                "product-images",
            )
            .await
            .map_err(|e| {
                tracing::error!("Storage upload failed: {}", e);
                AppError::Internal("Image upload failed".into())
            })?;
            updates.insert(
                "image".to_string(),
                serde_json::Value::String(final_image_url),
            );
        } else {
            updates.insert(
                "image".to_string(),
                serde_json::Value::String(String::new()),
            );
        }
    }

    let repo = AdminDb::new(Arc::new(state.pool.clone()));
    let use_case = UpdateProductUseCase::new(repo, state.redis.clone());
    let product = use_case
        .execute(auth.user_id, id, &serde_json::Value::Object(updates))
        .await?;

    Ok(Json(ApiResponse::success(product)))
}

/// DELETE /api/v1/admin/products/:id
pub async fn admin_delete_product(
    State(state): State<AppState>,
    auth: AuthUser,
    headers: axum::http::HeaderMap,
    Path(id): Path<i32>,
) -> Result<Json<ApiResponse<bool>>, AppError> {
    let _profile = verify_admin(&state, &auth, &headers, true).await?;
    let repo = AdminDb::new(Arc::new(state.pool.clone()));
    let use_case = DeleteProductUseCase::new(repo, state.redis.clone());
    let result = use_case.execute(auth.user_id, id).await?;
    Ok(Json(ApiResponse::success(result)))
}

/// GET /api/v1/admin/orders
pub async fn admin_list_orders(
    State(state): State<AppState>,
    auth: AuthUser,
    headers: axum::http::HeaderMap,
) -> Result<Json<ApiResponse<Vec<Order>>>, AppError> {
    let _profile = verify_admin(&state, &auth, &headers, true).await?;
    let repo = AdminDb::new(Arc::new(state.pool.clone()));
    let use_case = AdminListOrdersUseCase::new(repo);
    let orders = use_case.execute().await?;
    Ok(Json(ApiResponse::success(orders)))
}

/// GET /api/v1/admin/orders/:order_id
pub async fn admin_get_order(
    State(state): State<AppState>,
    auth: AuthUser,
    headers: axum::http::HeaderMap,
    Path(order_id): Path<String>,
) -> Result<Json<ApiResponse<crate::application::dtos::admin_dtos::AdminOrderDetails>>, AppError> {
    let _profile = verify_admin(&state, &auth, &headers, true).await?;
    let repo = AdminDb::new(Arc::new(state.pool.clone()));
    let use_case = AdminGetOrderUseCase::new(repo);
    let mut order_details = use_case.execute(&order_id).await?;

    if let Some(slip_url) = order_details.order.transfer_slip_url.as_deref() {
        order_details.transfer_slip_view_url = Some(
            create_signed_storage_url(
                slip_url,
                &state.config.supabase_url,
                &state.config.supabase_service_key,
                "payment-slips",
            )
            .await?,
        );
    }

    Ok(Json(ApiResponse::success(order_details)))
}

/// DELETE /api/v1/admin/orders/:order_id
pub async fn admin_delete_order(
    State(state): State<AppState>,
    auth: AuthUser,
    headers: axum::http::HeaderMap,
    Path(order_id): Path<String>,
) -> Result<Json<ApiResponse<bool>>, AppError> {
    let _profile = verify_admin(&state, &auth, &headers, true).await?;
    let repo = AdminDb::new(Arc::new(state.pool.clone()));
    let use_case = AdminDeleteOrderUseCase::new(repo, state.redis.clone());
    use_case.execute(auth.user_id, &order_id).await?;
    Ok(Json(ApiResponse::success(true)))
}

/// PUT /api/v1/admin/orders/:order_id
pub async fn admin_update_order(
    State(state): State<AppState>,
    auth: AuthUser,
    headers: axum::http::HeaderMap,
    Path(order_id): Path<String>,
    Json(req): Json<UpdateOrderRequest>,
) -> Result<Json<ApiResponse<Order>>, AppError> {
    let _profile = verify_admin(&state, &auth, &headers, true).await?;
    let repo = AdminDb::new(Arc::new(state.pool.clone()));
    let notif_repo = AppNotificationDb::new(Arc::new(state.pool.clone()));
    let use_case = AdminUpdateOrderUseCase::new(repo, notif_repo);
    let order = use_case
        .execute(
            auth.user_id,
            &order_id,
            req.status.as_deref(),
            req.tracking_number.as_deref(),
            req.carrier.as_deref(),
            &state.redis,
        )
        .await?;
    Ok(Json(ApiResponse::success(order)))
}

/// PUT /api/v1/admin/orders/:order_id/payment-review
pub async fn admin_review_payment_slip(
    State(state): State<AppState>,
    auth: AuthUser,
    headers: axum::http::HeaderMap,
    Path(order_id): Path<String>,
    Json(req): Json<ReviewPaymentSlipRequest>,
) -> Result<Json<ApiResponse<Order>>, AppError> {
    let _profile = verify_admin(&state, &auth, &headers, true).await?;

    let repo = AdminDb::new(Arc::new(state.pool.clone()));
    let notif_repo = AppNotificationDb::new(Arc::new(state.pool.clone()));
    let use_case = ReviewPaymentSlipUseCase::new(repo, notif_repo);

    let order = use_case
        .execute(
            auth.user_id,
            &order_id,
            req.approved,
            req.rejection_reason.as_deref(),
            &state.redis,
        )
        .await?;

    Ok(Json(ApiResponse::success(order)))
}

/// GET /api/v1/admin/analytics
pub async fn admin_analytics(
    State(state): State<AppState>,
    auth: AuthUser,
    headers: axum::http::HeaderMap,
) -> Result<Json<ApiResponse<crate::application::dtos::admin_dtos::Analytics>>, AppError> {
    let _profile = verify_admin(&state, &auth, &headers, true).await?;
    let repo = AdminDb::new(Arc::new(state.pool.clone()));
    let use_case = GetAnalyticsUseCase::new(repo);
    let analytics = use_case.execute().await?;
    Ok(Json(ApiResponse::success(analytics)))
}

/// GET /api/v1/admin/audit-logs
pub async fn admin_list_audit_logs(
    State(state): State<AppState>,
    Query(query): Query<ListAuditLogsQuery>,
    auth: AuthUser,
    headers: axum::http::HeaderMap,
) -> Result<Json<ApiResponse<Vec<AuditLog>>>, AppError> {
    let _profile = verify_admin(&state, &auth, &headers, true).await?;
    let repo = AdminDb::new(Arc::new(state.pool.clone()));
    let use_case = ListAuditLogsUseCase::new(repo);
    let logs = use_case.execute(query.limit).await?;
    Ok(Json(ApiResponse::success(logs)))
}

/// GET /api/v1/admin/maintenance
pub async fn admin_maintenance_snapshot(
    State(state): State<AppState>,
    auth: AuthUser,
    headers: axum::http::HeaderMap,
) -> Result<
    Json<ApiResponse<crate::application::dtos::admin_dtos::MaintenanceSnapshot>>,
    AppError,
> {
    let _profile = verify_admin(&state, &auth, &headers, true).await?;
    let repo = AdminDb::new(Arc::new(state.pool.clone()));
    let uptime_seconds = state.started_at.elapsed().as_secs();
    let use_case = GetMaintenanceSnapshotUseCase::new(
        repo,
        state.redis.clone(),
        env!("CARGO_PKG_VERSION"),
        uptime_seconds,
    );
    let snapshot = use_case.execute().await?;
    Ok(Json(ApiResponse::success(snapshot)))
}

/// POST /api/v1/admin/maintenance/cache/invalidate
pub async fn admin_invalidate_maintenance_cache(
    State(state): State<AppState>,
    auth: AuthUser,
    headers: axum::http::HeaderMap,
    Json(req): Json<InvalidateMaintenanceCacheRequest>,
) -> Result<
    Json<ApiResponse<crate::application::dtos::admin_dtos::MaintenanceCacheInvalidation>>,
    AppError,
> {
    let _profile = verify_admin(&state, &auth, &headers, true).await?;
    let repo = AdminDb::new(Arc::new(state.pool.clone()));
    let use_case = InvalidateMaintenanceCacheUseCase::new(repo, state.redis.clone());
    let result = use_case.execute(auth.user_id, req.cache_type).await?;
    Ok(Json(ApiResponse::success(result)))
}

/// POST /api/v1/admin/2fa/setup
pub async fn admin_2fa_setup(
    State(state): State<AppState>,
    auth: AuthUser,
    headers: axum::http::HeaderMap,
) -> Result<Json<ApiResponse<crate::application::dtos::auth_dtos::Setup2FaResponse>>, AppError> {
    let profile = verify_admin(&state, &auth, &headers, false).await?;

    // ถ้า 2FA เปิดอยู่แล้ว ต้อง verify ก่อน re-setup
    if profile.totp_enabled == Some(true) {
        let code = headers
            .get("x-totp-code")
            .and_then(|v| v.to_str().ok())
            .unwrap_or("");

        let secret = profile.totp_secret.as_deref().unwrap_or("");
        let decrypted_secret = if !secret.is_empty() {
            let key = state.config.totp_encryption_key.clone();
            crate::application::utils::crypto::decrypt(secret, &key)
                .map_err(|_| AppError::Internal("Encryption key error".to_string()))?
        } else {
            "".to_string()
        };

        if code.is_empty() || !verify_totp_code(&decrypted_secret, code) {
            return Err(AppError::Unauthorized("Invalid 2FA code".to_string()));
        }
    }

    let email = profile
        .email
        .unwrap_or_else(|| "admin@siwabeetle".to_string());
    let repo = AdminDb::new(Arc::new(state.pool.clone()));
    let use_case = Setup2faUseCase::new(repo);
    let result = use_case
        .execute(auth.user_id, &email, &state.config.totp_encryption_key)
        .await?;

    Ok(Json(ApiResponse::success(result)))
}

/// POST /api/v1/admin/2fa/verify
pub async fn admin_2fa_verify(
    State(state): State<AppState>,
    auth: AuthUser,
    _headers: axum::http::HeaderMap,
    Json(req): Json<Verify2FaRequest>,
) -> Result<Json<ApiResponse<bool>>, AppError> {
    let profile = verify_admin(&state, &auth, &_headers, false).await?;

    let secret = profile.totp_secret.as_deref().unwrap_or("");
    let repo = AdminDb::new(Arc::new(state.pool.clone()));
    let use_case = Verify2faUseCase::new(repo);
    let result = use_case
        .execute(
            auth.user_id,
            &req.code,
            secret,
            &state.config.totp_encryption_key,
        )
        .await?;

    Ok(Json(ApiResponse::success(result)))
}

/// POST /api/v1/admin/2fa/check
/// ตรวจสอบรหัส TOTP 6 หลักว่าถูกต้อง — ไม่เปลี่ยนแปลงสถานะ (ไม่ enable/disable)
/// ใช้เป็น Gate ก่อนเข้าเมนูแอดมิน (จัดการสินค้า, ประวัติสั่งซื้อ, ติดตามสินค้า)
pub async fn admin_2fa_check(
    State(state): State<AppState>,
    auth: AuthUser,
    _headers: axum::http::HeaderMap,
    Json(req): Json<Verify2FaRequest>,
) -> Result<Json<ApiResponse<bool>>, AppError> {
    // ตรวจสอบว่าเป็น admin จริง (ไม่ต้อง verify 2FA ที่ header)
    let profile = verify_admin(&state, &auth, &_headers, false).await?;

    // ดึง encrypted TOTP secret
    let secret = profile.totp_secret.as_deref().unwrap_or("");

    // ตรวจสอบรหัส 6 หลัก
    let result = Check2faUseCase::execute(&req.code, secret, &state.config.totp_encryption_key)?;

    // ถ้าผ่านให้สร้าง Redis Session 30 นาที
    if result {
        if let Some(redis_manager) = &state.redis {
            let mut conn = redis_manager.clone();

            let session_key = format!("admin_2fa_session:{}", auth.user_id);
            // SETEX 1800 (30 นาที)
            let _: () = redis::cmd("SETEX")
                .arg(&session_key)
                .arg(1800)
                .arg(true)
                .query_async(&mut conn)
                .await
                .map_err(|e| {
                    tracing::error!("Failed to save 2FA session: {}", e);
                    AppError::Internal("Failed to establish 2FA session".to_string())
                })?;
        }
    }

    Ok(Json(ApiResponse::success(result)))
}

/// POST /api/v1/admin/2fa/logout
/// ลบ 2FA Session จาก Redis
pub async fn admin_2fa_logout(
    State(state): State<AppState>,
    auth: AuthUser,
    _headers: axum::http::HeaderMap,
) -> Result<Json<ApiResponse<bool>>, AppError> {
    if let Some(redis_manager) = &state.redis {
        let mut conn = redis_manager.clone();
        let session_key = format!("admin_2fa_session:{}", auth.user_id);
        let _: () = redis::cmd("DEL")
            .arg(&session_key)
            .query_async(&mut conn)
            .await
            .unwrap_or(());
    }
    Ok(Json(ApiResponse::success(true)))
}
