/// Typed application configuration
/// All environment variables are loaded once at startup
/// No other file should call `std::env::var()` directly (AGENTS.md rule)
#[derive(Clone, Debug)]
pub struct AppConfig {
    pub database_url: String,
    pub supabase_url: String,
    pub supabase_service_key: String,
    pub supabase_jwt_secret: String,
    pub omise_secret_key: String,
    pub omise_webhook_secret: String,
    pub totp_encryption_key: String,
    pub allowed_origins: String,
    pub host: String,
    pub port: u16,
}

impl AppConfig {
    /// Load all configuration from environment variables.
    /// Panics at startup if required variables are missing.
    pub fn from_env() -> Self {
        Self {
            database_url: std::env::var("DATABASE_URL")
                .expect("DATABASE_URL must be set"),
            supabase_url: std::env::var("SUPABASE_URL")
                .or_else(|_| std::env::var("NEXT_PUBLIC_SUPABASE_URL"))
                .expect("SUPABASE_URL must be set"),
            supabase_service_key: std::env::var("SUPABASE_SERVICE_KEY")
                .expect("SUPABASE_SERVICE_KEY must be set"),
            supabase_jwt_secret: std::env::var("SUPABASE_JWT_SECRET")
                .unwrap_or_else(|_| "super-secret-jwt-token-with-at-least-32-characters-long".to_string()),
            omise_secret_key: std::env::var("OMISE_SECRET_KEY")
                .expect("OMISE_SECRET_KEY must be set"),
            omise_webhook_secret: std::env::var("OMISE_WEBHOOK_SECRET")
                .unwrap_or_default(),
            totp_encryption_key: std::env::var("TOTP_ENCRYPTION_KEY")
                .expect("TOTP_ENCRYPTION_KEY must be set"),
            allowed_origins: std::env::var("ALLOWED_ORIGINS")
                .unwrap_or_else(|_| "http://localhost:3000".to_string()),
            host: std::env::var("HOST")
                .unwrap_or_else(|_| "0.0.0.0".to_string()),
            port: std::env::var("PORT")
                .unwrap_or_else(|_| "8080".to_string())
                .parse()
                .expect("PORT must be a valid number"),
        }
    }
}
