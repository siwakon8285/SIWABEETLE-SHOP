use aes_gcm::{
    aead::{Aead, KeyInit, OsRng},
    Aes256Gcm, Key, Nonce,
};
use base64::{engine::general_purpose::STANDARD as BASE64, Engine};
use hex::decode;
use rand::RngCore;

/// Encrypts plaintext using AES-256-GCM with a securely generated random nonce.
/// Returns a base64 string combining the nonce and ciphertext.
pub fn encrypt(plaintext: &str, hex_key: &str) -> Result<String, String> {
    let key_bytes = decode(hex_key).map_err(|e| format!("Invalid hex key: {}", e))?;
    if key_bytes.len() != 32 {
        return Err("Encryption key must be exactly 32 bytes (64 hex characters)".to_string());
    }
    
    let key = Key::<Aes256Gcm>::from_slice(&key_bytes);
    let cipher = Aes256Gcm::new(key);
    
    // Generate a random 96-bit (12-byte) nonce
    let mut nonce_bytes = [0u8; 12];
    OsRng.fill_bytes(&mut nonce_bytes);
    let nonce = Nonce::from_slice(&nonce_bytes);
    
    // Encrypt the plaintext
    let ciphertext = cipher
        .encrypt(nonce, plaintext.as_bytes())
        .map_err(|e| format!("Encryption failed: {}", e))?;
        
    // Combine nonce and ciphertext: [12 bytes nonce][ciphertext]
    let mut combined = Vec::with_capacity(nonce_bytes.len() + ciphertext.len());
    combined.extend_from_slice(&nonce_bytes);
    combined.extend_from_slice(&ciphertext);
    
    // Return as Base64 encoded string
    Ok(BASE64.encode(combined))
}

/// Decrypts a base64 encoded string containing the nonce and ciphertext using AES-256-GCM.
pub fn decrypt(encrypted_base64: &str, hex_key: &str) -> Result<String, String> {
    let combined = BASE64
        .decode(encrypted_base64)
        .map_err(|e| format!("Invalid base64: {}", e))?;
        
    if combined.len() < 12 {
        return Err("Encrypted data is too short to contain a nonce".to_string());
    }
    
    let key_bytes = decode(hex_key).map_err(|e| format!("Invalid hex key: {}", e))?;
    if key_bytes.len() != 32 {
        return Err("Encryption key must be exactly 32 bytes (64 hex characters)".to_string());
    }
    
    let key = Key::<Aes256Gcm>::from_slice(&key_bytes);
    let cipher = Aes256Gcm::new(key);
    
    // Extract nonce (first 12 bytes) and ciphertext
    let (nonce_bytes, ciphertext) = combined.split_at(12);
    let nonce = Nonce::from_slice(nonce_bytes);
    
    // Decrypt the ciphertext
    let plaintext_bytes = cipher
        .decrypt(nonce, ciphertext)
        .map_err(|e| format!("Decryption failed: {}", e))?;
        
    String::from_utf8(plaintext_bytes).map_err(|e| format!("Invalid UTF-8 in decrypted data: {}", e))
}
