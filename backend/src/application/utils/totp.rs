use totp_rs::{Algorithm, Secret, TOTP};

/// Generate a TOTP secret and QR code for admin 2FA setup.
/// Returns (secret_base32, qr_code_base64) or an error string.
pub fn generate_totp_secret(email: &str) -> Result<(String, String), String> {
    let secret = Secret::generate_secret();
    let secret_base32 = secret.to_encoded().to_string();

    let totp = TOTP::new(
        Algorithm::SHA1,
        6,
        1,
        30,
        secret.to_bytes().map_err(|e| {
            tracing::error!("Invalid TOTP secret: {}", e);
            "Invalid TOTP secret format".to_string()
        })?,
        Some("Siwabeetle Admin".to_string()),
        email.to_string(),
    )
    .map_err(|e| format!("Failed to create TOTP: {}", e))?;

    let qr_code = totp
        .get_qr_base64()
        .map_err(|e| format!("Failed to generate QR code: {}", e))?;

    Ok((secret_base32, qr_code))
}

/// Verify a TOTP code against a known secret.
/// Returns true if the code is valid for the current time window.
pub fn verify_totp_code(secret_base32: &str, code: &str) -> bool {
    let secret = Secret::Encoded(secret_base32.to_string());
    let secret_bytes = match secret.to_bytes() {
        Ok(b) => b,
        Err(_) => return false,
    };
    
    if secret_bytes.is_empty() {
        return false;
    }

    let totp = match TOTP::new(
        Algorithm::SHA1,
        6,
        1,
        30,
        secret_bytes,
        Some("Siwabeetle Admin".to_string()),
        String::new(), 
    ) {
        Ok(t) => t,
        Err(_) => return false,
    };

    let system_time = match std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH) {
        Ok(d) => d.as_secs(),
        Err(_) => return false,
    };

    totp.check(code, system_time)
}
