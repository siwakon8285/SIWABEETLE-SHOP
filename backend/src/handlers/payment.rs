use axum::{
    extract::State,
    Json,
};
use rust_decimal::prelude::ToPrimitive;

use crate::{
    errors::AppError,
    middleware::auth::AuthUser,
    models::Order,
    schemas::{ApiResponse, GenerateQrRequest, GenerateQrResponse},
    state::AppState,
};

/// POST /api/v1/payment/promptpay
pub async fn generate_promptpay(
    State(state): State<AppState>,
    auth: AuthUser,
    Json(req): Json<GenerateQrRequest>,
) -> Result<Json<ApiResponse<GenerateQrResponse>>, AppError> {
    let secret_key = state.config.omise_secret_key.clone();

    if secret_key.is_empty() {
        tracing::error!("OMISE_SECRET_KEY is not configured");
        return Err(AppError::Internal("OMISE_SECRET_KEY is not configured".to_string()));
    }

    let order = sqlx::query_as::<_, Order>(
        "SELECT * FROM orders WHERE order_id = $1 AND user_id = $2"
    )
    .bind(&req.order_id)
    .bind(auth.user_id)
    .fetch_optional(&state.pool)
    .await?
    .ok_or(AppError::NotFound("Order not found".to_string()))?;

    if order.status != "pending_payment" {
        return Err(AppError::Conflict("Payment is only available for pending orders".to_string()));
    }

    if let (Some(existing_charge_id), Some(existing_qr_image_url)) =
        (order.omise_charge_id.clone(), order.omise_qr_image_url.clone())
    {
        return Ok(Json(ApiResponse::success(GenerateQrResponse {
            order_id: order.order_id,
            qr_image_url: existing_qr_image_url,
            charge_id: existing_charge_id,
        })));
    }

    let amount_satang = (order.total * rust_decimal::Decimal::from(100))
        .round()
        .to_i64()
        .ok_or(AppError::BadRequest("Invalid order total".to_string()))?;

    let client = reqwest::Client::new();

    let source_res = client
        .post("https://api.omise.co/sources")
        .basic_auth(&secret_key, None::<&str>)
        .json(&serde_json::json!({
            "type": "promptpay",
            "amount": amount_satang,
            "currency": "THB"
        }))
        .send()
        .await
        .map_err(|e| {
            tracing::error!("Error calling Omise Source API: {:?}", e);
            AppError::Internal("Error calling Omise Source API".to_string())
        })?;

    if !source_res.status().is_success() {
        let err_text = source_res.text().await.unwrap_or_default();
        tracing::error!("Omise Source API Error: {}", err_text);
        return Err(AppError::BadRequest("Failed to create Omise source".to_string()));
    }

    let source_data: serde_json::Value = source_res
        .json()
        .await
        .map_err(|_| AppError::Internal("Failed to parse source response".to_string()))?;
    let source_id = source_data["id"].as_str().unwrap_or_default();

    if source_id.is_empty() {
        return Err(AppError::Internal("Omise source response was incomplete".to_string()));
    }

    let charge_res = client
        .post("https://api.omise.co/charges")
        .basic_auth(&secret_key, None::<&str>)
        .json(&serde_json::json!({
            "amount": amount_satang,
            "currency": "THB",
            "source": source_id
        }))
        .send()
        .await
        .map_err(|e| {
            tracing::error!("Error calling Omise Charge API: {:?}", e);
            AppError::Internal("Error calling Omise Charge API".to_string())
        })?;

    if !charge_res.status().is_success() {
        let err_text = charge_res.text().await.unwrap_or_default();
        tracing::error!("Omise Charge API Error: {}", err_text);
        return Err(AppError::BadRequest("Failed to create Omise charge".to_string()));
    }

    let charge_data: serde_json::Value = charge_res
        .json()
        .await
        .map_err(|_| AppError::Internal("Failed to parse charge response".to_string()))?;
    let charge_id = charge_data["id"].as_str().unwrap_or_default().to_string();
    let qr_image_url = charge_data["source"]["scannable_code"]["image"]["download_uri"]
        .as_str()
        .unwrap_or_default()
        .to_string();

    if charge_id.is_empty() || qr_image_url.is_empty() {
        tracing::error!("Omise charge response missing required payment fields");
        return Err(AppError::Internal("Omise charge response was incomplete".to_string()));
    }

    sqlx::query(
        "UPDATE orders
         SET omise_charge_id = $1, omise_qr_image_url = $2, payment_amount = $3
         WHERE id = $4"
    )
    .bind(&charge_id)
    .bind(&qr_image_url)
    .bind(order.total)
    .bind(order.id)
    .execute(&state.pool)
    .await?;

    Ok(Json(ApiResponse::success(GenerateQrResponse {
        order_id: order.order_id,
        qr_image_url,
        charge_id,
    })))
}
