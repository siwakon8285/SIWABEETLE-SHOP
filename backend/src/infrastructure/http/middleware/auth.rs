use axum::{
    extract::FromRequestParts,
    http::{request::Parts, StatusCode},
};
use jsonwebtoken::{decode, decode_header, Algorithm, DecodingKey, Validation};
use redis::AsyncCommands;
use std::sync::Mutex;
use std::time::{Duration, Instant};
use uuid::Uuid;

use crate::domain::entities::profile::Claims;
use crate::AppState;

struct JwksCacheEntry {
    jwks: serde_json::Value,
    fetched_at: Instant,
}

static JWKS_CACHE: Mutex<Option<JwksCacheEntry>> = Mutex::new(None);
const JWKS_TTL: Duration = Duration::from_secs(3600);
const JWKS_REDIS_KEY: &str = "jwks:supabase";

async fn get_jwks_key(
    supabase_url: &str,
    redis: &Option<redis::aio::ConnectionManager>,
    kid: &str,
) -> Result<DecodingKey, StatusCode> {
    {
        let cache = JWKS_CACHE.lock().unwrap_or_else(|e| e.into_inner());
        if let Some(entry) = cache.as_ref() {
            if entry.fetched_at.elapsed() < JWKS_TTL {
                return find_jwks_key(&entry.jwks, kid);
            }
            tracing::debug!("JWKS in-memory cache expired");
        }
    }

    let cached_jwks: Option<String> = if let Some(redis) = redis.as_ref() {
        let mut conn = redis.clone();
        conn.get(JWKS_REDIS_KEY).await.ok()
    } else {
        None
    };

    let jwks: serde_json::Value = if let Some(json_str) = cached_jwks {
        tracing::debug!("JWKS cache hit (Redis)");
        serde_json::from_str(&json_str).map_err(|error| {
            tracing::error!("Failed to parse cached JWKS from Redis: {:?}", error);
            StatusCode::INTERNAL_SERVER_ERROR
        })?
    } else {
        tracing::info!("JWKS cache miss, fetching from Supabase");
        let jwks_url = format!("{}/auth/v1/.well-known/jwks.json", supabase_url);

        let client = reqwest::Client::new();
        let response = client
            .get(&jwks_url)
            .send()
            .await
            .map_err(|error| {
                tracing::error!("Failed to fetch JWKS: {:?}", error);
                StatusCode::INTERNAL_SERVER_ERROR
            })?
            .error_for_status()
            .map_err(|error| {
                tracing::error!("JWKS endpoint returned an error: {:?}", error);
                StatusCode::INTERNAL_SERVER_ERROR
            })?;

        let jwks: serde_json::Value = response.json().await.map_err(|error| {
            tracing::error!("Failed to parse JWKS response: {:?}", error);
            StatusCode::INTERNAL_SERVER_ERROR
        })?;

        if let Some(redis) = redis.as_ref() {
            if let Ok(json_str) = serde_json::to_string(&jwks) {
                let mut conn = redis.clone();
                let _: Result<(), _> = conn.set_ex(JWKS_REDIS_KEY, &json_str, 3600u64).await;
                tracing::debug!("JWKS stored in Redis cache (TTL=1h)");
            }
        }

        jwks
    };

    {
        let mut cache = JWKS_CACHE.lock().unwrap_or_else(|e| e.into_inner());
        *cache = Some(JwksCacheEntry {
            jwks: jwks.clone(),
            fetched_at: Instant::now(),
        });
    }

    find_jwks_key(&jwks, kid)
}

fn find_jwks_key(jwks: &serde_json::Value, kid: &str) -> Result<DecodingKey, StatusCode> {
    let key_value = jwks["keys"]
        .as_array()
        .and_then(|keys| {
            keys.iter().find(|key| {
                key.get("kid")
                    .and_then(|value| value.as_str())
                    .map(|value| value == kid)
                    .unwrap_or(false)
            })
        })
        .ok_or_else(|| {
            tracing::warn!("No JWKS key found for kid={}", kid);
            StatusCode::UNAUTHORIZED
        })?
        .clone();

    let jwk: jsonwebtoken::jwk::Jwk = serde_json::from_value(key_value).map_err(|error| {
        tracing::error!("Failed to parse JWK: {:?}", error);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    DecodingKey::from_jwk(&jwk).map_err(|error| {
        tracing::error!("Failed to create decoding key from JWK: {:?}", error);
        StatusCode::INTERNAL_SERVER_ERROR
    })
}

#[derive(Debug, Clone)]
#[allow(dead_code)]
pub struct AuthUser {
    pub user_id: Uuid,
    pub email: Option<String>,
    pub role: Option<String>,
}

impl FromRequestParts<AppState> for AuthUser {
    type Rejection = StatusCode;

    fn from_request_parts<'life0, 'life1, 'async_trait>(
        parts: &'life0 mut Parts,
        state: &'life1 AppState,
    ) -> std::pin::Pin<
        Box<dyn std::future::Future<Output = Result<Self, Self::Rejection>> + Send + 'async_trait>,
    >
    where
        'life0: 'async_trait,
        'life1: 'async_trait,
        Self: 'async_trait,
    {
        Box::pin(async move {
            let auth_header = parts
                .headers
                .get("authorization")
                .and_then(|value| value.to_str().ok())
                .ok_or(StatusCode::UNAUTHORIZED)?;

            let token = auth_header
                .strip_prefix("Bearer ")
                .ok_or(StatusCode::UNAUTHORIZED)?;

            let header = decode_header(token).map_err(|error| {
                tracing::warn!("JWT header decode failed: {:?}", error);
                StatusCode::UNAUTHORIZED
            })?;

            let algorithm = header.alg;
            let mut validation = Validation::new(algorithm);
            validation.set_audience(&["authenticated"]);

            let token_data = match algorithm {
                Algorithm::ES256 | Algorithm::ES384 => {
                    let kid = header.kid.as_deref().ok_or_else(|| {
                        tracing::warn!("Missing kid in asymmetric JWT header");
                        StatusCode::UNAUTHORIZED
                    })?;
                    let key = get_jwks_key(&state.config.supabase_url, &state.redis, kid).await?;
                    decode::<Claims>(token, &key, &validation)
                }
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
            .map_err(|error| {
                tracing::warn!("JWT validation failed (alg={:?}): {:?}", algorithm, error);
                StatusCode::UNAUTHORIZED
            })?;

            let user_id =
                Uuid::parse_str(&token_data.claims.sub).map_err(|_| StatusCode::UNAUTHORIZED)?;

            Ok(AuthUser {
                user_id,
                email: token_data.claims.email,
                role: token_data.claims.role,
            })
        })
    }
}

#[derive(Debug, Clone)]
#[allow(dead_code)]
pub struct OptionalAuth(pub Option<AuthUser>);

impl FromRequestParts<AppState> for OptionalAuth {
    type Rejection = StatusCode;

    fn from_request_parts<'life0, 'life1, 'async_trait>(
        parts: &'life0 mut Parts,
        state: &'life1 AppState,
    ) -> std::pin::Pin<
        Box<dyn std::future::Future<Output = Result<Self, Self::Rejection>> + Send + 'async_trait>,
    >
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
