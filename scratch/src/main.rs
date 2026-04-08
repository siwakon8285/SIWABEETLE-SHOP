use sqlx::postgres::PgPoolOptions;
use sqlx::Row;

#[tokio::main]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    dotenvy::from_path("../backend/.env").ok();
    let db_url = std::env::var("DATABASE_URL")?;
    let pool = PgPoolOptions::new()
        .connect(&db_url)
        .await?;

    let rows = sqlx::query("SELECT id, user_id, title, message FROM notifications")
        .fetch_all(&pool)
        .await?;

    println!("Total notifications: {}", rows.len());
    for row in rows {
        let user_id: Option<sqlx::types::Uuid> = row.try_get("user_id").unwrap_or(None);
        let title: String = row.try_get("title").unwrap_or_default();
        let message: String = row.try_get("message").unwrap_or_default();
        println!("- [user_id: {:?}] {}: {}", user_id, title, message);
    }

    Ok(())
}
