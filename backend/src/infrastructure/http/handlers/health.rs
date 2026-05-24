use crate::state::AppState;
use axum::{extract::State, http::StatusCode, response::IntoResponse, Json};
use serde::Serialize;

#[derive(Clone, Copy, Debug, Eq, PartialEq)]
enum DependencyStatus {
    Ok,
    Unavailable,
}

#[derive(Debug, Eq, PartialEq, Serialize)]
pub struct ReadinessBody {
    pub status: &'static str,
    pub db: &'static str,
    pub redis: &'static str,
}

impl ReadinessBody {
    fn new(db: DependencyStatus, redis: DependencyStatus) -> Self {
        Self {
            status: if db == DependencyStatus::Ok {
                "ready"
            } else {
                "not_ready"
            },
            db: dependency_status_text(db),
            redis: dependency_status_text(redis),
        }
    }
}

fn dependency_status_text(status: DependencyStatus) -> &'static str {
    match status {
        DependencyStatus::Ok => "ok",
        DependencyStatus::Unavailable => "unavailable",
    }
}

fn readiness_http_status(db: DependencyStatus) -> StatusCode {
    match db {
        DependencyStatus::Ok => StatusCode::OK,
        DependencyStatus::Unavailable => StatusCode::SERVICE_UNAVAILABLE,
    }
}

/// GET /ready
/// Readiness check for traffic routing. DB is required; Redis is optional.
pub async fn readiness(State(state): State<AppState>) -> impl IntoResponse {
    let db = match sqlx::query("SELECT 1").fetch_one(&state.pool).await {
        Ok(_) => DependencyStatus::Ok,
        Err(error) => {
            tracing::error!("Readiness database check failed: {:?}", error);
            DependencyStatus::Unavailable
        }
    };

    let redis = match state.redis.as_ref() {
        Some(redis) => {
            let mut conn = redis.clone();
            let ping: redis::RedisResult<String> =
                redis::cmd("PING").query_async(&mut conn).await;
            match ping {
                Ok(_) => DependencyStatus::Ok,
                Err(error) => {
                    tracing::warn!("Readiness Redis check failed: {}", error);
                    DependencyStatus::Unavailable
                }
            }
        }
        None => DependencyStatus::Unavailable,
    };

    (readiness_http_status(db), Json(ReadinessBody::new(db, redis)))
}

#[cfg(test)]
mod tests {
    use super::{dependency_status_text, readiness_http_status, DependencyStatus, ReadinessBody};
    use axum::http::StatusCode;

    #[test]
    fn readiness_http_status_is_ok_when_database_is_available() {
        assert_eq!(
            readiness_http_status(DependencyStatus::Ok),
            StatusCode::OK
        );
    }

    #[test]
    fn readiness_http_status_is_unavailable_when_database_is_down() {
        assert_eq!(
            readiness_http_status(DependencyStatus::Unavailable),
            StatusCode::SERVICE_UNAVAILABLE
        );
    }

    #[test]
    fn readiness_body_does_not_expose_sensitive_details() {
        let body = ReadinessBody::new(DependencyStatus::Ok, DependencyStatus::Unavailable);

        assert_eq!(body.status, "ready");
        assert_eq!(body.db, "ok");
        assert_eq!(body.redis, "unavailable");
    }

    #[test]
    fn dependency_status_text_uses_public_safe_words() {
        assert_eq!(dependency_status_text(DependencyStatus::Ok), "ok");
        assert_eq!(
            dependency_status_text(DependencyStatus::Unavailable),
            "unavailable"
        );
    }
}
