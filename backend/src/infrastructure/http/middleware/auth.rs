use axum::{
    extract::FromRequestParts,
    http::{request::Parts, StatusCode},
};
use jsonwebtoken::{decode, decode_header, DecodingKey, Validation, Algorithm};
use uuid::Uuid;
use redis::AsyncCommands;
use std::sync::Mutex;
use std::time::{Duration, Instant};

use crate::domain::entities::profile::Claims;

use crate::AppState;

/// In-memory JWKS cache entry with expiry
struct JwksCacheEntry {
    key: DecodingKey,
    fetched_at: Instant,
}

/// Two-tier JWKS cache: in-memory (fast) + Redis (shared across instances)
static JWKS_CACHE: Mutex<Option<JwksCacheEntry>> = Mutex::new(None);
const JWKS_TTL: Duration = Duration::from_secs(3600); // 1 hour
const JWKS_REDIS_KEY: &str = "jwks:supabase";

/// Fetch the JWKS key with two-tier caching: Memory → Redis → Supabase HTTP
async fn get_jwks_key(supabase_url: &str, redis: &Option<redis::aio::ConnectionManager>) -> Result<DecodingKey, StatusCode> {
    // Tier 1: Check in-memory cache (no I/O, sub-microsecond)
    {
        let cache = JWKS_CACHE.lock().unwrap_or_else(|e| e.into_inner());
        if let Some(entry) = cache.as_ref() {
            if entry.fetched_at.elapsed() < JWKS_TTL {
                return Ok(entry.key.clone());
            }
            tracing::debug!("JWKS in-memory cache expired");
        }
    }

    // Tier 2: Check Redis cache (shared between instances, skipped if Redis unavailable)
    let cached_jwk: Option<String> = if let Some(redis) = redis.as_ref() {
        let mut conn = redis.clone();
        conn.get(JWKS_REDIS_KEY).await.ok()
    } else {
        None
    };

    let jwk_value: serde_json::Value = if let Some(ref json_str) = cached_jwk {
        tracing::debug!("JWKS Cache HIT (Redis)");
        serde_json::from_str(json_str).map_err(|e| {
            tracing::error!("Failed to parse cached JWK from Redis: {:?}", e);
            StatusCode::INTERNAL_SERVER_ERROR
        })?
    } else {
        // Tier 3: Fetch from Supabase (HTTP call)
        tracing::info!("JWKS Cache MISS — fetching from Supabase");
        let jwks_url = format!("{}/auth/v1/.well-known/jwks.json", supabase_url);

        let client = reqwest::Client::new();
        let resp = client.get(&jwks_url).send().await.map_err(|e| {
            tracing::error!("Failed to fetch JWKS: {:?}", e);
            StatusCode::INTERNAL_SERVER_ERROR
        })?;

        let jwks: serde_json::Value = resp.json().await.map_err(|e| {
            tracing::error!("Failed to parse JWKS response: {:?}", e);
            StatusCode::INTERNAL_SERVER_ERROR
        })?;

        let key_value = jwks["keys"].as_array()
            .and_then(|keys| keys.first())
            .ok_or_else(|| {
                tracing::error!("No keys found in JWKS");
                StatusCode::INTERNAL_SERVER_ERROR
            })?
            .clone();

        // Store in Redis with 1-hour TTL (if available)
        if let Some(redis) = redis.as_ref() {
            if let Ok(json_str) = serde_json::to_string(&key_value) {
                let mut conn = redis.clone();
                let _: Result<(), _> = conn.set_ex(JWKS_REDIS_KEY, &json_str, 3600u64).await;
                tracing::debug!("JWKS stored in Redis cache (TTL=1h)");
            }
        }

        key_value
    };

    // Parse JWK → DecodingKey
    let jwk: jsonwebtoken::jwk::Jwk = serde_json::from_value(jwk_value).map_err(|e| {
        tracing::error!("Failed to parse JWK: {:?}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    let decoding_key = DecodingKey::from_jwk(&jwk).map_err(|e| {
        tracing::error!("Failed to create DecodingKey from JWK: {:?}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    // Update in-memory cache
    {
        let mut cache = JWKS_CACHE.lock().unwrap_or_else(|e| e.into_inner());
        *cache = Some(JwksCacheEntry {
            key: decoding_key.clone(),
            fetched_at: Instant::now(),
        });
    }

    tracing::info!("JWKS key refreshed and cached");
    Ok(decoding_key)
}

/// Extracted authenticated user from JWT token
#[derive(Debug, Clone)]
#[allow(dead_code)]
pub struct AuthUser {
    pub user_id: Uuid,
    pub email: Option<String>,
    pub role: Option<String>,
}

impl FromRequestParts<AppState> for AuthUser
{
    type Rejection = StatusCode;

    fn from_request_parts<'life0, 'life1, 'async_trait>(
        parts: &'life0 mut Parts,
        state: &'life1 AppState,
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
                // Asymmetric algorithms - use JWKS public key (cached in Memory + Redis)
                Algorithm::ES256 | Algorithm::ES384 => {
                    let key = get_jwks_key(&state.config.supabase_url, &state.redis).await?;
                    decode::<Claims>(token, &key, &validation)
                }
                // Symmetric algorithms - use JWT secret
                Algorithm::HS256 | Algorithm::HS384 | Algorithm::HS512 => {
                    let jwt_secret = &state.config.supabase_jwt_secret;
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

impl FromRequestParts<AppState> for OptionalAuth
{
    type Rejection = StatusCode;

    fn from_request_parts<'life0, 'life1, 'async_trait>(
        parts: &'life0 mut Parts,
        state: &'life1 AppState,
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
