use crate::application::dtos::auth_dtos::Setup2FaResponse;
use crate::application::utils::crypto;
use crate::application::utils::totp::generate_totp_secret;
use crate::domain::repositories::admin_repository::AdminRepository;
use crate::errors::AppError;
use uuid::Uuid;

pub struct Setup2faUseCase<R: AdminRepository> {
    repo: R,
}

impl<R: AdminRepository> Setup2faUseCase<R> {
    pub fn new(repo: R) -> Self {
        Self { repo }
    }

    pub async fn execute(
        &self,
        user_id: Uuid,
        email: &str,
        encryption_key: &str,
    ) -> Result<Setup2FaResponse, AppError> {
        let (secret, qr_base64) = generate_totp_secret(email)
            .map_err(|_| AppError::Internal("Failed to generate TOTP secret".to_string()))?;

        let encrypted_secret = crypto::encrypt(&secret, encryption_key)
            .map_err(|_| AppError::Internal("Failed to encrypt secret".to_string()))?;

        self.repo
            .update_totp_secret(user_id, &encrypted_secret)
            .await?;
        self.repo
            .log_action(
                user_id,
                "2fa_re_setup",
                "admin",
                &user_id.to_string(),
                serde_json::json!({}),
            )
            .await?;

        Ok(Setup2FaResponse { qr_base64, secret })
    }
}
