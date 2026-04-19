use redis::{aio::ConnectionManager, AsyncCommands};
use serde::{de::DeserializeOwned, Serialize};
use crate::errors::AppError;

/// ดึงข้อมูลจาก Cache ถ้าไม่มีค่อย query DB
pub async fn get_cached<T>(
    redis: &Option<ConnectionManager>,
    key: &str,
) -> Option<T>
where
    T: DeserializeOwned,
{
    let redis = redis.as_ref()?;
    let mut conn = redis.clone();
    let result: Option<String> = conn.get(key).await.ok()?;
    result.and_then(|s| serde_json::from_str(&s).ok())
}

/// เก็บข้อมูลลง Cache พร้อม TTL (วินาที)
pub async fn set_cached<T>(
    redis: &Option<ConnectionManager>,
    key: &str,
    value: &T,
    ttl_seconds: u64,
) -> Result<(), AppError>
where
    T: Serialize,
{
    let Some(redis) = redis.as_ref() else {
        return Ok(()); // No Redis — skip silently
    };
    let mut conn = redis.clone();

    let serialized = serde_json::to_string(value)
        .map_err(|_| AppError::Internal("Cache serialization failed".into()))?;
    
    conn
        .set_ex(key, serialized, ttl_seconds)
        .await
        .map_err(|e| {
            tracing::warn!("Cache set failed (non-fatal): {}", e);
            AppError::Internal("Cache write failed".into())
        })
}

/// ลบ Cache key
pub async fn invalidate(
    redis: &Option<ConnectionManager>,
    keys: &[&str],
) {
    let Some(redis) = redis.as_ref() else {
        return; // No Redis — nothing to invalidate
    };
    let mut conn = redis.clone();
    for key in keys {
        let _ = conn.del::<&str, ()>(*key).await;
        tracing::debug!("Cache invalidated: {}", key);
    }
}
