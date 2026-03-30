use axum::{
    extract::State,
    http::StatusCode,
    Json,
};
use crate::{
    state::AppState,
    schemas::OmiseWebhookPayload,
};

/// POST /api/v1/webhooks/omise
pub async fn omise_webhook(
    State(state): State<AppState>,
    Json(payload): Json<OmiseWebhookPayload>,
) -> Result<StatusCode, StatusCode> {
    if payload.key == "charge.complete" {
        let charge_id = payload.data["id"].as_str().unwrap_or_default();
        let status = payload.data["status"].as_str().unwrap_or_default();
        let paid = payload.data["paid"].as_bool().unwrap_or(false);

        if status == "successful" && paid {
            let note_str = format!("%Charge ID: {}%", charge_id);
            
            // Mark the order as paid if found
            let _ = sqlx::query(
                "UPDATE orders SET status = 'paid' WHERE note LIKE $1 AND status = 'pending_payment'"
            )
            .bind(&note_str)
            .execute(&state.pool)
            .await;
        }
    }

    // Always return 200 OK to Omise so it doesn't retry infinitely
    Ok(StatusCode::OK)
}
