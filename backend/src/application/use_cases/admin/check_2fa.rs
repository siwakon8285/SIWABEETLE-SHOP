// ตรวจสอบรหัส TOTP 6 หลักว่าถูกต้องหรือไม่ — ไม่เปลี่ยนแปลงสถานะ (ไม่ enable/disable)
// ใช้เป็น Gate ก่อนเข้าเมนูแอดมิน (จัดการสินค้า, ประวัติสั่งซื้อ, ติดตามสินค้า)
use crate::application::utils::crypto;
use crate::application::utils::totp::verify_totp_code;
use crate::errors::AppError;

pub struct Check2faUseCase;

impl Check2faUseCase {
    /// ตรวจสอบรหัส TOTP — return true ถ้าถูก, Err ถ้าผิด
    pub fn execute(
        code: &str,
        encrypted_totp_secret: &str,
        encryption_key: &str,
    ) -> Result<bool, AppError> {
        // ต้องมี TOTP secret ก่อน
        if encrypted_totp_secret.is_empty() {
            return Err(AppError::BadRequest("2FA not configured".to_string()));
        }

        // ถอดรหัส TOTP secret
        let decrypted_secret =
            crypto::decrypt(encrypted_totp_secret, encryption_key).map_err(|_| {
                tracing::error!("Failed to decrypt TOTP secret");
                AppError::Internal("Encryption key error".to_string())
            })?;

        // ตรวจสอบรหัส 6 หลัก
        if verify_totp_code(&decrypted_secret, code) {
            Ok(true)
        } else {
            Err(AppError::Unauthorized("Invalid 2FA code".to_string()))
        }
    }
}
