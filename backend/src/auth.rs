use axum::{
    extract::FromRequestParts,
    http::{request::Parts, StatusCode},
};
use jsonwebtoken::{decode, decode_header, DecodingKey, Validation, Algorithm};
use uuid::Uuid;
use tokio::sync::OnceCell;

use crate::models::Claims;

/// Cached JWKS decoding key for ES256 verification
static JWKS_DECODING_KEY: OnceCell<DecodingKey> = OnceCell::const_new();

/// Fetch the JWKS from Supabase and extract the ES256 public key
async fn get_jwks_key() -> Result<&'static DecodingKey, StatusCode> {
    JWKS_DECODING_KEY.get_or_try_init(|| async {
        let supabase_url = std::env::var("SUPABASE_URL")
            .unwrap_or_else(|_| {
                std::env::var("NEXT_PUBLIC_SUPABASE_URL")
                    .unwrap_or_else(|_| "https://hkfviknxdxdolmqdfzaw.supabase.co".to_string())
            });

        let jwks_url = format!("{}/auth/v1/.well-known/jwks.json", supabase_url);
        tracing::info!("Fetching JWKS from: {}", jwks_url);

        let client = reqwest::Client::new();
        let resp = client.get(&jwks_url).send().await.map_err(|e| {
            tracing::error!("Failed to fetch JWKS: {:?}", e);
            StatusCode::INTERNAL_SERVER_ERROR
        })?;

        let jwks: serde_json::Value = resp.json().await.map_err(|e| {
            tracing::error!("Failed to parse JWKS response: {:?}", e);
            StatusCode::INTERNAL_SERVER_ERROR
        })?;

        tracing::debug!("JWKS response: {:?}", jwks);

        // Get the first key from JWKS
        let key = jwks["keys"].as_array()
            .and_then(|keys| keys.first())
            .ok_or_else(|| {
                tracing::error!("No keys found in JWKS");
                StatusCode::INTERNAL_SERVER_ERROR
            })?;

        let jwk: jsonwebtoken::jwk::Jwk = serde_json::from_value(key.clone()).map_err(|e| {
            tracing::error!("Failed to parse JWK: {:?}", e);
            StatusCode::INTERNAL_SERVER_ERROR
        })?;

        let decoding_key = DecodingKey::from_jwk(&jwk).map_err(|e| {
            tracing::error!("Failed to create DecodingKey from JWK: {:?}", e);
            StatusCode::INTERNAL_SERVER_ERROR
        })?;

        tracing::info!("Successfully loaded ES256 public key from JWKS");
        Ok(decoding_key)
    }).await
}

/// Extracted authenticated user from JWT token
#[derive(Debug, Clone)]
#[allow(dead_code)]
pub struct AuthUser {
    pub user_id: Uuid,
    pub email: Option<String>,
    pub role: Option<String>,
}

impl<S> FromRequestParts<S> for AuthUser
where
    S: Send + Sync,
{
    type Rejection = StatusCode;

    fn from_request_parts<'life0, 'life1, 'async_trait>(
        parts: &'life0 mut Parts,
        _state: &'life1 S,
    ) -> std::pin::Pin<Box<dyn std::future::Future<Output = Result<Self, Self::Rejection>> + Send + 'async_trait>>
    where
        'life0: 'async_trait,
        'life1: 'async_trait,
        Self: 'async_trait,
    {
        Box::pin(async move {
            // Extract Bearer token from Authorization header
            let auth_header = parts
                .headers
                .get("authorization")
                .and_then(|v| v.to_str().ok())
                .ok_or(StatusCode::UNAUTHORIZED)?;

            let token = auth_header
                .strip_prefix("Bearer ")
                .ok_or(StatusCode::UNAUTHORIZED)?;

            // Decode the JWT header to detect the algorithm
            let header = decode_header(token).map_err(|e| {
                tracing::warn!("JWT header decode failed: {:?}", e);
                StatusCode::UNAUTHORIZED
            })?;

            let algorithm = header.alg;

            // Build validation
            let mut validation = Validation::new(algorithm);
            validation.set_audience(&["authenticated"]);

            // Decode and validate based on algorithm
            let token_data = match algorithm {
                // Asymmetric algorithms - use JWKS public key
                Algorithm::ES256 | Algorithm::ES384 => {
                    let key = get_jwks_key().await?;
                    decode::<Claims>(token, key, &validation)
                }
                // Symmetric algorithms - use JWT secret
                Algorithm::HS256 | Algorithm::HS384 | Algorithm::HS512 => {
                    let jwt_secret = std::env::var("SUPABASE_JWT_SECRET")
                        .unwrap_or_else(|_| "super-secret-jwt-token-with-at-least-32-characters-long".to_string());
                    let key = DecodingKey::from_secret(jwt_secret.as_bytes());
                    decode::<Claims>(token, &key, &validation)
                }
                _ => {
                    tracing::warn!("Unsupported JWT algorithm: {:?}", algorithm);
                    return Err(StatusCode::UNAUTHORIZED);
                }
            }
            .map_err(|e| {
                tracing::warn!("JWT validation failed (alg={:?}): {:?}", algorithm, e);
                StatusCode::UNAUTHORIZED
            })?;

            let user_id = Uuid::parse_str(&token_data.claims.sub)
                .map_err(|_| StatusCode::UNAUTHORIZED)?;

            Ok(AuthUser {
                user_id,
                email: token_data.claims.email,
                role: token_data.claims.role,
            })
        })
    }
}

/// Optional auth - doesn't fail if no token present
#[derive(Debug, Clone)]
#[allow(dead_code)]
pub struct OptionalAuth(pub Option<AuthUser>);

impl<S> FromRequestParts<S> for OptionalAuth
where
    S: Send + Sync,
{
    type Rejection = StatusCode;

    fn from_request_parts<'life0, 'life1, 'async_trait>(
        parts: &'life0 mut Parts,
        state: &'life1 S,
    ) -> std::pin::Pin<Box<dyn std::future::Future<Output = Result<Self, Self::Rejection>> + Send + 'async_trait>>
    where
        'life0: 'async_trait,
        'life1: 'async_trait,
        Self: 'async_trait,
    {
        Box::pin(async move {
            match AuthUser::from_request_parts(parts, state).await {
                Ok(user) => Ok(OptionalAuth(Some(user))),
                Err(_) => Ok(OptionalAuth(None)),
            }
        })
    }
}
