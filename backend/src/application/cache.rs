use crate::errors::AppError;
use redis::{aio::ConnectionManager, AsyncCommands};
use serde::{de::DeserializeOwned, Serialize};

/// ดึงข้อมูลจาก Cache ถ้าไม่มีค่อย query DB
pub async fn get_cached<T>(redis: &Option<ConnectionManager>, key: &str) -> Option<T>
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

    conn.set_ex(key, serialized, ttl_seconds)
        .await
        .map_err(|e| {
            tracing::warn!("Cache set failed (non-fatal): {}", e);
            AppError::Internal("Cache write failed".into())
        })
}

/// ลบ Cache key
pub async fn invalidate(redis: &Option<ConnectionManager>, keys: &[&str]) {
    let Some(redis) = redis.as_ref() else {
        return; // No Redis — nothing to invalidate
    };
    let mut conn = redis.clone();
    for key in keys {
        let _ = conn.del::<&str, ()>(*key).await;
        tracing::debug!("Cache invalidated: {}", key);
    }
}

pub async fn invalidate_prefix(
    redis: &Option<ConnectionManager>,
    prefix: &str,
) -> Result<u64, AppError> {
    let Some(redis) = redis.as_ref() else {
        return Ok(0);
    };

    let mut conn = redis.clone();
    let mut cursor = 0_u64;
    let mut deleted = 0_u64;
    let pattern = format!("{prefix}*");

    loop {
        let (next_cursor, keys): (u64, Vec<String>) = redis::cmd("SCAN")
            .cursor_arg(cursor)
            .arg("MATCH")
            .arg(&pattern)
            .arg("COUNT")
            .arg(100_u32)
            .query_async(&mut conn)
            .await
            .map_err(|error| {
                tracing::error!("Cache scan failed for maintenance invalidation: {}", error);
                AppError::Internal("Cache invalidation failed".to_string())
            })?;

        if !keys.is_empty() {
            let removed: u64 = redis::cmd("DEL")
                .arg(&keys)
                .query_async(&mut conn)
                .await
                .map_err(|error| {
                    tracing::error!("Cache delete failed for maintenance invalidation: {}", error);
                    AppError::Internal("Cache invalidation failed".to_string())
                })?;
            deleted += removed;
        }

        if next_cursor == 0 {
            break;
        }
        cursor = next_cursor;
    }

    tracing::info!(
        "Maintenance cache invalidation completed for prefix {} ({} keys)",
        prefix,
        deleted
    );
    Ok(deleted)
}
