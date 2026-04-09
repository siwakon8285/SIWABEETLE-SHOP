use crate::domain::repositories::admin_repository::AdminRepository;
use crate::errors::AppError;
use crate::infrastructure::http::schemas::admin::AdminOrderDetails;

pub struct AdminGetOrderUseCase<R: AdminRepository> {
    repo: R,
}

impl<R: AdminRepository> AdminGetOrderUseCase<R> {
    pub fn new(repo: R) -> Self {
        Self { repo }
    }

    pub async fn execute(&self, order_id: &str) -> Result<AdminOrderDetails, AppError> {
        let order = self.repo.get_order_by_order_id(order_id).await?
            .ok_or_else(|| AppError::NotFound("Order not found".into()))?;
            
        let items = self.repo.get_order_items(order.id).await?;
        
        let mut user = None;
        let mut delivery = None;
        
        if let Some(user_id) = order.user_id {
            user = self.repo.get_profile(user_id).await?;
            delivery = self.repo.get_delivery_info(user_id).await?;
        }

        Ok(AdminOrderDetails {
            order,
            items,
            user,
            delivery,
        })
    }
}
