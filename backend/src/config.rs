/// Typed application configuration
/// All environment variables are loaded once at startup
/// No other file should call `std::env::var()` directly (AGENTS.md rule)
#[derive(Clone, Debug)]
pub struct AppConfig {
    pub database_url: String,
    pub supabase_url: String,
    pub supabase_service_key: String,
    pub supabase_jwt_secret: String,
    pub promptpay_phone: String,
    pub totp_encryption_key: String,
    pub allowed_origins: String,
    pub host: String,
    pub port: u16,
    pub redis_url: Option<String>,
}

impl AppConfig {
    /// Load all configuration from environment variables.
    /// Panics at startup if required variables are missing.
    pub fn from_env() -> Self {
        fn required_env(key: &str) -> String {
            match std::env::var(key) {
                Ok(value) => value,
                Err(_) => panic!("{key} must be set"),
            }
        }

        fn optional_env_with_default(key: &str, default: &str) -> String {
            std::env::var(key).unwrap_or_else(|_| default.to_string())
        }

        fn is_production_runtime() -> bool {
            ["APP_ENV", "RUST_ENV", "NODE_ENV"]
                .iter()
                .any(|key| matches!(std::env::var(key).as_deref(), Ok("production" | "prod")))
        }

        fn production_required_env_with_dev_default(key: &str, default: &str) -> String {
            match std::env::var(key) {
                Ok(value) => value,
                Err(_) if cfg!(debug_assertions) && !is_production_runtime() => default.to_string(),
                Err(_) => panic!("{key} must be set in production runtime/builds"),
            }
        }

        let supabase_url = std::env::var("SUPABASE_URL")
            .or_else(|_| std::env::var("NEXT_PUBLIC_SUPABASE_URL"))
            .unwrap_or_else(|_| panic!("SUPABASE_URL or NEXT_PUBLIC_SUPABASE_URL must be set"));
        let port_raw = optional_env_with_default("PORT", "8080");
        let port = match port_raw.parse::<u16>() {
            Ok(value) => value,
            Err(_) => panic!("PORT must be a valid number"),
        };

        Self {
            database_url: required_env("DATABASE_URL"),
            supabase_url,
            supabase_service_key: required_env("SUPABASE_SERVICE_KEY"),
            supabase_jwt_secret: required_env("SUPABASE_JWT_SECRET"),
            promptpay_phone: required_env("PROMPTPAY_PHONE"),
            totp_encryption_key: required_env("TOTP_ENCRYPTION_KEY"),
            allowed_origins: production_required_env_with_dev_default(
                "ALLOWED_ORIGINS",
                "http://localhost:3000",
            ),
            host: optional_env_with_default("HOST", "0.0.0.0"),
            port,
            redis_url: std::env::var("REDIS_URL").ok(),
        }
    }
}
