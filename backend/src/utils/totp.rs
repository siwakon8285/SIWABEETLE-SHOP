use totp_rs::{Algorithm, Secret, TOTP};

pub fn generate_totp_secret(email: &str) -> (String, String) {
    let secret = Secret::generate_secret();
    let secret_base32 = secret.to_encoded().to_string();

    let totp = TOTP::new(
        Algorithm::SHA1,
        6,
        1,
        30,
        secret.to_bytes().unwrap_or_default(),
        Some("Siwabeetle Admin".to_string()),
        email.to_string(),
    )
    .unwrap();

    let qr_code = totp.get_qr_base64().unwrap();
    (secret_base32, qr_code)
}

pub fn verify_totp_code(secret_base32: &str, code: &str) -> bool {
    let secret = Secret::Encoded(secret_base32.to_string());
    let secret_bytes = match secret.to_bytes() {
        Ok(b) => b,
        Err(_) => return false,
    };
    
    if secret_bytes.is_empty() {
        return false;
    }

    let totp = TOTP::new(
        Algorithm::SHA1,
        6,
        1,
        30,
        secret_bytes,
        Some("Siwabeetle Admin".to_string()),
        "".to_string(), 
    )
    .unwrap();

    let system_time = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .unwrap()
        .as_secs();

    totp.check(code, system_time)
}
