use crate::application::utils::crypto;
use crate::application::utils::totp::verify_totp_code;
use crate::domain::repositories::admin_repository::AdminRepository;
use crate::errors::AppError;
use uuid::Uuid;

pub struct Verify2faUseCase<R: AdminRepository> {
    repo: R,
}

impl<R: AdminRepository> Verify2faUseCase<R> {
    pub fn new(repo: R) -> Self {
        Self { repo }
    }

    pub async fn execute(
        &self,
        user_id: Uuid,
        code: &str,
        encrypted_totp_secret: &str,
        encryption_key: &str,
    ) -> Result<bool, AppError> {
        if encrypted_totp_secret.is_empty() {
            return Err(AppError::BadRequest("2FA not configured".to_string()));
        }

        let decrypted_secret = crypto::decrypt(encrypted_totp_secret, encryption_key)
            .map_err(|_| AppError::Internal("Encryption key error".to_string()))?;

        if verify_totp_code(&decrypted_secret, code) {
            self.repo.enable_totp(user_id).await?;
            self.repo
                .log_action(
                    user_id,
                    "2fa_enabled",
                    "admin",
                    &user_id.to_string(),
                    serde_json::json!({}),
                )
                .await?;
            Ok(true)
        } else {
            Err(AppError::Unauthorized("Invalid 2FA code".to_string()))
        }
    }
}
