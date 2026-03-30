use axum::{
    extract::State,
    Json,
};
use crate::{
    state::AppState,
    errors::AppError,
    schemas::{ApiResponse, GenerateQrRequest, GenerateQrResponse},
};

/// POST /api/v1/payment/promptpay
pub async fn generate_promptpay(
    State(state): State<AppState>,
    Json(req): Json<GenerateQrRequest>,
) -> Result<Json<ApiResponse<GenerateQrResponse>>, AppError> {
    let secret_key = state.config.omise_secret_key.clone();

    if secret_key.is_empty() {
        tracing::error!("OMISE_SECRET_KEY is not configured");
        return Err(AppError::Internal("OMISE_SECRET_KEY is not configured".to_string()));
    }

    // Amount in satang (THB * 100)
    let amount_satang = (req.amount * 100.0).round() as i64;

    let client = reqwest::Client::new();

    // 1. Create Source
    let source_url = "https://api.omise.co/sources";
    let source_body = serde_json::json!({
        "type": "promptpay",
        "amount": amount_satang,
        "currency": "THB"
    });

    let source_res = client
        .post(source_url)
        .basic_auth(&secret_key, None::<&str>) // Omise uses secret key as username, empty password
        .json(&source_body)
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

    let source_data: serde_json::Value = source_res.json().await.map_err(|_| AppError::Internal("Failed to parse source response".to_string()))?;
    let source_id = source_data["id"].as_str().unwrap_or_default();

    // 2. Create Charge
    let charge_url = "https://api.omise.co/charges";
    let charge_body = serde_json::json!({
        "amount": amount_satang,
        "currency": "THB",
        "source": source_id
    });

    let charge_res = client
        .post(charge_url)
        .basic_auth(&secret_key, None::<&str>)
        .json(&charge_body)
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

    let charge_data: serde_json::Value = charge_res.json().await.map_err(|_| AppError::Internal("Failed to parse charge response".to_string()))?;
    let charge_id = charge_data["id"].as_str().unwrap_or_default().to_string();
    let qr_image_url = charge_data["source"]["scannable_code"]["image"]["download_uri"]
        .as_str()
        .unwrap_or_default()
        .to_string();

    Ok(Json(ApiResponse::success(GenerateQrResponse {
        qr_image_url,
        charge_id,
    })))
}
