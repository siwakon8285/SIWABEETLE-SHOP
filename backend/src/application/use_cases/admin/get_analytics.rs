use chrono::Utc;
use crate::domain::repositories::admin_repository::AdminRepository;
use crate::application::dtos::admin_dtos::Analytics;
use crate::errors::AppError;

pub struct GetAnalyticsUseCase<R: AdminRepository> {
    repo: R,
}

impl<R: AdminRepository> GetAnalyticsUseCase<R> {
    pub fn new(repo: R) -> Self {
        Self { repo }
    }

    pub async fn execute(&self) -> Result<Analytics, AppError> {
        let today = Utc::now().format("%Y-%m-%d").to_string();
        let month = Utc::now().format("%Y-%m").to_string();

        let total = self.repo.get_total_stats().await?;
        let today_stats = self.repo.get_today_stats(&today).await?;
        let month_stats = self.repo.get_month_stats(&month).await?;
        let top_products = self.repo.get_top_products(5).await?;

        Ok(Analytics {
            total_revenue: total.1,
            today_revenue: today_stats.1,
            month_revenue: month_stats.1,
            total_orders: total.0,
            today_orders: today_stats.0,
            month_orders: month_stats.0,
            top_products,
        })
    }
}
