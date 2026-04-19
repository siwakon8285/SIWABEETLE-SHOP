use redis::{aio::ConnectionManager, Client};
use crate::errors::AppError;

pub async fn create_redis_client(url: &str) -> Result<ConnectionManager, AppError> {
    let client = Client::open(url)
        .map_err(|e| {
            tracing::error!("Failed to connect Redis: {}", e);
            AppError::Internal("Redis connection failed".into())
        })?;
    
    ConnectionManager::new(client)
        .await
        .map_err(|e| {
            tracing::error!("Redis ConnectionManager error: {}", e);
            AppError::Internal("Redis manager failed".into())
        })
}
