use axum::{
    extract::FromRequestParts,
    http::{request::Parts, StatusCode},
};
use jsonwebtoken::{decode, DecodingKey, Validation, Algorithm};
use uuid::Uuid;

use crate::models::Claims;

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
            // Get the JWT secret from env
            let jwt_secret = std::env::var("SUPABASE_JWT_SECRET")
                .unwrap_or_else(|_| "super-secret-jwt-token-with-at-least-32-characters-long".to_string());

            // Extract Bearer token from Authorization header
            let auth_header = parts
                .headers
                .get("authorization")
                .and_then(|v| v.to_str().ok())
                .ok_or(StatusCode::UNAUTHORIZED)?;

            let token = auth_header
                .strip_prefix("Bearer ")
                .ok_or(StatusCode::UNAUTHORIZED)?;

            // Decode and validate JWT
            let mut validation = Validation::new(Algorithm::HS256);
            validation.set_audience(&["authenticated"]);

            let token_data = decode::<Claims>(
                token,
                &DecodingKey::from_secret(jwt_secret.as_bytes()),
                &validation,
            )
            .map_err(|e| {
                tracing::warn!("JWT validation failed: {:?}", e);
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
