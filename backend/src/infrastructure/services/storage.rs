use crate::errors::AppError;
use serde::Deserialize;

pub async fn upload_to_supabase_storage(
    base64_data: &str,
    supabase_url: &str,
    service_key: &str,
    bucket: &str,
) -> Result<String, String> {
    if base64_data.starts_with("http") {
        return Ok(base64_data.to_string());
    }

    if base64_data.is_empty() {
        return Ok(String::new());
    }

    let parts: Vec<&str> = base64_data.splitn(2, ',').collect();
    if parts.len() != 2 {
        return Err("Invalid image data format".to_string());
    }

    let header = parts[0];
    let b64_content = parts[1];

    let content_type = if header.contains("image/jpeg") {
        "image/jpeg"
    } else if header.contains("image/png") {
        "image/png"
    } else if header.contains("image/webp") {
        "image/webp"
    } else {
        return Err("Unsupported image content type".to_string());
    };

    let extension = match content_type {
        "image/jpeg" => "jpg",
        "image/png" => "png",
        "image/webp" => "webp",
        _ => "jpg",
    };

    use base64::Engine;
    let decoded = base64::engine::general_purpose::STANDARD
        .decode(b64_content)
        .map_err(|error| format!("Invalid base64 image data: {}", error))?;

    let filename = format!("{}.{}", uuid::Uuid::new_v4(), extension);
    let upload_url = format!("{}/storage/v1/object/{}/{}", supabase_url, bucket, filename);

    let res = reqwest::Client::new()
        .post(&upload_url)
        .header("Authorization", format!("Bearer {}", service_key))
        .header("Content-Type", content_type)
        .body(decoded)
        .send()
        .await
        .map_err(|error| format!("Supabase Storage request failed: {}", error))?;

    if res.status().is_success() {
        Ok(format!(
            "{}/storage/v1/object/public/{}/{}",
            supabase_url, bucket, filename
        ))
    } else {
        Err(format!("Supabase Storage returned {}", res.status()))
    }
}

fn extract_storage_object_path(public_url: &str, bucket: &str) -> Option<String> {
    let marker = format!("/storage/v1/object/public/{}/", bucket);
    let (_, object_path) = public_url.split_once(&marker)?;
    object_path
        .split('?')
        .next()
        .filter(|path| !path.is_empty())
        .map(ToString::to_string)
}

#[derive(Debug, Deserialize)]
struct SignedStorageUrlResponse {
    #[serde(rename = "signedURL", alias = "signedUrl")]
    signed_url: String,
}

pub async fn create_signed_storage_url(
    public_url: &str,
    supabase_url: &str,
    service_key: &str,
    bucket: &str,
) -> Result<String, AppError> {
    let object_path = extract_storage_object_path(public_url, bucket).ok_or_else(|| {
        tracing::error!("Payment slip URL is not a valid Supabase Storage public URL");
        AppError::Internal("Payment slip view URL failed".to_string())
    })?;

    let supabase_base_url = supabase_url.trim_end_matches('/');
    let sign_url = format!(
        "{}/storage/v1/object/sign/{}/{}",
        supabase_base_url, bucket, object_path
    );

    let res = reqwest::Client::new()
        .post(&sign_url)
        .header("Authorization", format!("Bearer {}", service_key))
        .header("apikey", service_key)
        .json(&serde_json::json!({ "expiresIn": 600 }))
        .send()
        .await
        .map_err(|error| {
            tracing::error!("Payment slip signed URL request failed: {}", error);
            AppError::Internal("Payment slip view URL failed".to_string())
        })?;

    if !res.status().is_success() {
        tracing::error!("Payment slip signed URL returned {}", res.status());
        return Err(AppError::Internal(
            "Payment slip view URL failed".to_string(),
        ));
    }

    let signed: SignedStorageUrlResponse = res.json().await.map_err(|error| {
        tracing::error!("Payment slip signed URL response parse failed: {}", error);
        AppError::Internal("Payment slip view URL failed".to_string())
    })?;

    if signed.signed_url.starts_with("http") {
        Ok(signed.signed_url)
    } else if signed.signed_url.starts_with("/storage/v1/") {
        Ok(format!("{}{}", supabase_base_url, signed.signed_url))
    } else if signed.signed_url.starts_with('/') {
        Ok(format!(
            "{}/storage/v1{}",
            supabase_base_url, signed.signed_url
        ))
    } else {
        Ok(format!(
            "{}/storage/v1/{}",
            supabase_base_url, signed.signed_url
        ))
    }
}
