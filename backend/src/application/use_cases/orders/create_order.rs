use crate::application::dtos::order_dtos::CreateOrderItemDto;
use crate::domain::entities::order::Order;
use crate::domain::entities::product::Product;
use crate::domain::repositories::app_notification_repo::AppNotificationRepository;
use crate::domain::repositories::delivery_repository::DeliveryRepository;
use crate::domain::repositories::order_repository::{CreateOrderInput, OrderRepository};
use crate::domain::repositories::product_repository::ProductRepository;
use crate::errors::AppError;
use rust_decimal::Decimal;
use uuid::Uuid;

pub struct CreateOrderUseCase<
    O: OrderRepository,
    P: ProductRepository,
    D: DeliveryRepository,
    N: AppNotificationRepository,
> {
    order_repo: O,
    product_repo: P,
    delivery_repo: D,
    notification_repo: N,
}

impl<
        O: OrderRepository,
        P: ProductRepository,
        D: DeliveryRepository,
        N: AppNotificationRepository,
    > CreateOrderUseCase<O, P, D, N>
{
    pub fn new(order_repo: O, product_repo: P, delivery_repo: D, notification_repo: N) -> Self {
        Self {
            order_repo,
            product_repo,
            delivery_repo,
            notification_repo,
        }
    }

    pub async fn execute(
        &self,
        user_id: Uuid,
        items: Vec<CreateOrderItemDto>,
        note: Option<String>,
        redis: &Option<redis::aio::ConnectionManager>,
    ) -> Result<Order, AppError> {
        if items.is_empty() {
            return Err(AppError::BadRequest(
                "Order must contain at least one item".to_string(),
            ));
        }

        let order_id_str = Uuid::new_v4().to_string();
        let mut db_items: Vec<(Product, i32)> = Vec::with_capacity(items.len());
        let mut subtotal = Decimal::ZERO;

        for item in items {
            if item.quantity <= 0 {
                return Err(AppError::BadRequest(
                    "Quantity must be greater than zero".to_string(),
                ));
            }

            let product = self
                .product_repo
                .get_by_id(item.product_id)
                .await?
                .ok_or_else(|| {
                    AppError::NotFound(format!("Product {} not found", item.product_id))
                })?;

            subtotal += product.price * Decimal::from(item.quantity);
            db_items.push((product, item.quantity));
        }

        let shipping = Decimal::from(100);
        let total = subtotal + shipping;
        let note_ref = note.as_deref();
        let delivery = self
            .delivery_repo
            .get_by_user(user_id)
            .await?
            .ok_or_else(|| {
                AppError::BadRequest(
                    "Delivery information is required before placing an order".to_string(),
                )
            })?;

        let input = CreateOrderInput {
            order_id_str: &order_id_str,
            user_id,
            items: &db_items,
            subtotal,
            shipping,
            total,
            note: note_ref,
            snapshot_name: &delivery.full_name,
            snapshot_phone: &delivery.phone,
            snapshot_address: &delivery.address,
            snapshot_note: delivery.note.as_deref(),
        };

        let order = self.order_repo.create_order_with_items(input).await?;

        if let Err(error) = self
            .notification_repo
            .create_for_user(
                user_id,
                "Order created".to_string(),
                format!(
                    "Order {} was created and is waiting for payment",
                    order.order_id
                ),
                Some(order.id),
            )
            .await
        {
            tracing::error!("Failed to create customer order notification: {:?}", error);
        }

        if let Err(error) = self
            .notification_repo
            .create_for_admin(
                "New order".to_string(),
                format!(
                    "Order {} was created and is waiting for payment",
                    order.order_id
                ),
                Some(order.id),
            )
            .await
        {
            tracing::error!("Failed to create admin order notification: {:?}", error);
        }

        let cache_key = format!("orders:{}", user_id);
        crate::application::cache::invalidate(redis, &[&cache_key]).await;

        Ok(order)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::domain::entities::{delivery::DeliveryInfo, notification::Notification};
    use crate::domain::repositories::order_repository::CreateOrderInput;
    use async_trait::async_trait;
    use chrono::Utc;
    use std::sync::Mutex;

    struct MockOrderRepository {
        created_order: Order,
    }

    #[async_trait]
    impl OrderRepository for MockOrderRepository {
        async fn create_order_with_items(
            &self,
            _input: CreateOrderInput<'_>,
        ) -> Result<Order, AppError> {
            Ok(self.created_order.clone())
        }

        async fn list_by_user(&self, _user_id: Uuid) -> Result<Vec<Order>, AppError> {
            Err(AppError::Internal("unused mock method".to_string()))
        }

        async fn get_order_with_items(
            &self,
            _order_id: &str,
            _user_id: Uuid,
        ) -> Result<Option<(Order, Vec<crate::domain::entities::order::OrderItem>)>, AppError>
        {
            Err(AppError::Internal("unused mock method".to_string()))
        }

        async fn update_status(&self, _order_id: Uuid, _new_status: &str) -> Result<(), AppError> {
            Err(AppError::Internal("unused mock method".to_string()))
        }

        async fn update_payment_slip(
            &self,
            _order_id: Uuid,
            _slip_url: &str,
        ) -> Result<(), AppError> {
            Err(AppError::Internal("unused mock method".to_string()))
        }
    }

    struct MockProductRepository {
        product: Product,
    }

    #[async_trait]
    impl ProductRepository for MockProductRepository {
        async fn list(&self, _category: Option<String>) -> Result<Vec<Product>, AppError> {
            Err(AppError::Internal("unused mock method".to_string()))
        }

        async fn get_by_id(&self, _id: i32) -> Result<Option<Product>, AppError> {
            Ok(Some(self.product.clone()))
        }
    }

    struct MockDeliveryRepository {
        delivery: DeliveryInfo,
    }

    #[async_trait]
    impl DeliveryRepository for MockDeliveryRepository {
        async fn get_by_user(&self, _user_id: Uuid) -> Result<Option<DeliveryInfo>, AppError> {
            Ok(Some(self.delivery.clone()))
        }

        async fn upsert(
            &self,
            _user_id: Uuid,
            _full_name: &str,
            _phone: &str,
            _address: &str,
            _note: Option<&str>,
        ) -> Result<DeliveryInfo, AppError> {
            Err(AppError::Internal("unused mock method".to_string()))
        }
    }

    struct MockNotificationRepository {
        user_notifications: Mutex<u32>,
        admin_notifications: Mutex<u32>,
    }

    #[async_trait]
    impl AppNotificationRepository for MockNotificationRepository {
        async fn get_for_user(
            &self,
            _user_id: Uuid,
            _limit: i64,
        ) -> Result<Vec<Notification>, AppError> {
            Err(AppError::Internal("unused mock method".to_string()))
        }

        async fn get_for_admin(&self, _limit: i64) -> Result<Vec<Notification>, AppError> {
            Err(AppError::Internal("unused mock method".to_string()))
        }

        async fn mark_as_read(&self, _id: Uuid, _user_id: Option<Uuid>) -> Result<(), AppError> {
            Err(AppError::Internal("unused mock method".to_string()))
        }

        async fn mark_all_as_read(&self, _user_id: Option<Uuid>) -> Result<u64, AppError> {
            Err(AppError::Internal("unused mock method".to_string()))
        }

        async fn create_for_admin(
            &self,
            title: String,
            message: String,
            order_id: Option<Uuid>,
        ) -> Result<Notification, AppError> {
            *self
                .admin_notifications
                .lock()
                .expect("admin notification mutex poisoned") += 1;
            Ok(notification(None, title, message, order_id))
        }

        async fn create_for_user(
            &self,
            user_id: Uuid,
            title: String,
            message: String,
            order_id: Option<Uuid>,
        ) -> Result<Notification, AppError> {
            *self
                .user_notifications
                .lock()
                .expect("user notification mutex poisoned") += 1;
            Ok(notification(Some(user_id), title, message, order_id))
        }
    }

    fn notification(
        user_id: Option<Uuid>,
        title: String,
        message: String,
        order_id: Option<Uuid>,
    ) -> Notification {
        Notification {
            id: Uuid::new_v4(),
            user_id,
            title,
            message,
            order_id,
            is_read: false,
            created_at: Utc::now(),
        }
    }

    fn product() -> Product {
        Product {
            id: 1,
            name: "Product".to_string(),
            category: "adult".to_string(),
            price: Decimal::new(100, 0),
            image: String::new(),
            stock: 10,
            description: None,
            additional_info: None,
            is_featured: None,
            is_new: None,
            is_bestseller: None,
            gallery_images: None,
            created_at: None,
            updated_at: None,
        }
    }

    fn delivery(user_id: Uuid) -> DeliveryInfo {
        DeliveryInfo {
            id: 1,
            user_id,
            full_name: "Customer".to_string(),
            phone: "0812345678".to_string(),
            address: "Address".to_string(),
            note: None,
            updated_at: None,
        }
    }

    fn order(user_id: Uuid) -> Order {
        Order {
            id: Uuid::new_v4(),
            order_id: "order-1".to_string(),
            user_id: Some(user_id),
            subtotal: Decimal::new(100, 0),
            shipping: Decimal::new(100, 0),
            total: Decimal::new(200, 0),
            status: "pending_payment".to_string(),
            tracking_number: None,
            carrier: None,
            note: None,
            payment_amount: None,
            paid_at: None,
            transfer_slip_url: None,
            transfer_slip_uploaded_at: None,
            payment_rejection_reason: None,
            snapshot_name: None,
            snapshot_phone: None,
            snapshot_address: None,
            snapshot_note: None,
            created_at: None,
            updated_at: None,
        }
    }

    #[tokio::test]
    async fn execute_creates_customer_and_admin_notifications() {
        let user_id = Uuid::new_v4();
        let notification_repo = MockNotificationRepository {
            user_notifications: Mutex::new(0),
            admin_notifications: Mutex::new(0),
        };
        let use_case = CreateOrderUseCase::new(
            MockOrderRepository {
                created_order: order(user_id),
            },
            MockProductRepository { product: product() },
            MockDeliveryRepository {
                delivery: delivery(user_id),
            },
            notification_repo,
        );

        let result = use_case
            .execute(
                user_id,
                vec![CreateOrderItemDto {
                    product_id: 1,
                    quantity: 1,
                }],
                None,
                &None,
            )
            .await
            .expect("order should be created");

        assert_eq!(result.order_id, "order-1");
        assert_eq!(
            *use_case
                .notification_repo
                .user_notifications
                .lock()
                .expect("user notification mutex poisoned"),
            1
        );
        assert_eq!(
            *use_case
                .notification_repo
                .admin_notifications
                .lock()
                .expect("admin notification mutex poisoned"),
            1
        );
    }
}
