use crate::application::dtos::order_dtos::CreateOrderItemDto;
use crate::domain::entities::order::Order;
use crate::domain::entities::product::Product;
use crate::domain::repositories::app_notification_repo::AppNotificationRepository;
use crate::domain::repositories::delivery_repository::DeliveryRepository;
use crate::domain::repositories::order_repository::{CreateOrderInput, OrderRepository};
use crate::domain::repositories::product_repository::ProductRepository;
use crate::errors::AppError;
use redis::AsyncCommands;
use rust_decimal::Decimal;
use tokio::time::{sleep, Duration};
use uuid::Uuid;

const SHIPPING_FEE: i32 = 100;
const IDEMPOTENCY_TTL_SECONDS: u64 = 24 * 60 * 60;
const IDEMPOTENCY_LOCK_TTL_SECONDS: u64 = 60;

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
        expected_total: Option<Decimal>,
        idempotency_key: Option<Uuid>,
        redis: &Option<redis::aio::ConnectionManager>,
    ) -> Result<Order, AppError> {
        if let Some(key) = idempotency_key {
            if let Some(order) = get_idempotent_order(redis, user_id, key).await {
                return Ok(order);
            }
        }

        if items.is_empty() {
            return Err(AppError::BadRequest("ไม่มีสินค้าในตะกร้า".to_string()));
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

            if product.stock < item.quantity {
                return Err(AppError::BadRequest(format!(
                    "สินค้า {} มีสต็อกไม่เพียงพอ (เหลือ {} ชิ้น)",
                    product.name, product.stock
                )));
            }

            subtotal += product.price * Decimal::from(item.quantity);
            db_items.push((product, item.quantity));
        }

        let shipping = Decimal::from(SHIPPING_FEE);
        let total = subtotal + shipping;

        if expected_total
            .map(|expected| expected.round_dp(2) != total.round_dp(2))
            .unwrap_or(false)
        {
            return Err(AppError::BadRequest("ยอดชำระไม่ตรงกับราคาสินค้า".to_string()));
        }

        let note_ref = note.as_deref();
        let delivery = self
            .delivery_repo
            .get_by_user(user_id)
            .await?
            .ok_or_else(|| AppError::BadRequest("กรุณากรอกที่อยู่จัดส่งก่อนสั่งซื้อ".to_string()))?;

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

        if let Some(key) = idempotency_key {
            if !try_acquire_idempotency_lock(redis, user_id, key).await {
                if let Some(order) = wait_for_idempotent_order(redis, user_id, key).await {
                    return Ok(order);
                }

                return Err(AppError::Conflict(
                    "คำสั่งซื้อนี้กำลังถูกประมวลผล กรุณาลองใหม่อีกครั้ง".to_string(),
                ));
            }
        }

        let order = match self.order_repo.create_order_with_items(input).await {
            Ok(order) => order,
            Err(error) => {
                if let Some(key) = idempotency_key {
                    release_idempotency_lock(redis, user_id, key).await;
                }
                return Err(error);
            }
        };

        if let Some(key) = idempotency_key {
            cache_idempotent_order(redis, user_id, key, &order).await;
        }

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

        invalidate_checkout_caches(redis, user_id, &db_items).await;

        Ok(order)
    }
}

fn checkout_cache_keys(user_id: Uuid, items: &[(Product, i32)]) -> Vec<String> {
    let mut keys = vec!["products:all".to_string(), format!("orders:{}", user_id)];

    for (product, _) in items {
        let category_key = format!("products:category:{}", product.category);
        if !keys.iter().any(|key| key == &category_key) {
            keys.push(category_key);
        }

        let product_key = format!("products:id:{}", product.id);
        if !keys.iter().any(|key| key == &product_key) {
            keys.push(product_key);
        }
    }

    keys
}

async fn invalidate_checkout_caches(
    redis: &Option<redis::aio::ConnectionManager>,
    user_id: Uuid,
    items: &[(Product, i32)],
) {
    let keys = checkout_cache_keys(user_id, items);
    let key_refs: Vec<&str> = keys.iter().map(String::as_str).collect();
    crate::application::cache::invalidate(redis, &key_refs).await;
}

fn idempotency_cache_key(user_id: Uuid, key: Uuid) -> String {
    format!("checkout_idempotency:{}:{}", user_id, key)
}

fn idempotency_lock_key(user_id: Uuid, key: Uuid) -> String {
    format!("checkout_idempotency_lock:{}:{}", user_id, key)
}

async fn get_idempotent_order(
    redis: &Option<redis::aio::ConnectionManager>,
    user_id: Uuid,
    key: Uuid,
) -> Option<Order> {
    crate::application::cache::get_cached(redis, &idempotency_cache_key(user_id, key)).await
}

async fn wait_for_idempotent_order(
    redis: &Option<redis::aio::ConnectionManager>,
    user_id: Uuid,
    key: Uuid,
) -> Option<Order> {
    for _ in 0..10 {
        sleep(Duration::from_millis(100)).await;
        if let Some(order) = get_idempotent_order(redis, user_id, key).await {
            return Some(order);
        }
    }

    None
}

async fn try_acquire_idempotency_lock(
    redis: &Option<redis::aio::ConnectionManager>,
    user_id: Uuid,
    key: Uuid,
) -> bool {
    let Some(redis) = redis.as_ref() else {
        return true;
    };

    let mut conn = redis.clone();
    let lock_key = idempotency_lock_key(user_id, key);
    let acquired = conn.set_nx::<_, _, bool>(&lock_key, "1").await;

    match acquired {
        Ok(true) => {
            if let Err(error) = conn
                .expire::<_, bool>(&lock_key, IDEMPOTENCY_LOCK_TTL_SECONDS as i64)
                .await
            {
                tracing::warn!("Failed to set checkout idempotency lock TTL: {}", error);
            }
            true
        }
        Ok(false) => false,
        Err(error) => {
            tracing::warn!(
                "Checkout idempotency lock skipped because Redis failed: {}",
                error
            );
            true
        }
    }
}

async fn cache_idempotent_order(
    redis: &Option<redis::aio::ConnectionManager>,
    user_id: Uuid,
    key: Uuid,
    order: &Order,
) {
    if let Err(error) = crate::application::cache::set_cached(
        redis,
        &idempotency_cache_key(user_id, key),
        order,
        IDEMPOTENCY_TTL_SECONDS,
    )
    .await
    {
        tracing::warn!("Checkout idempotency cache skipped: {:?}", error);
    }
}

async fn release_idempotency_lock(
    redis: &Option<redis::aio::ConnectionManager>,
    user_id: Uuid,
    key: Uuid,
) {
    let Some(redis) = redis.as_ref() else {
        return;
    };

    let mut conn = redis.clone();
    if let Err(error) = conn.del::<_, ()>(idempotency_lock_key(user_id, key)).await {
        tracing::warn!("Failed to release checkout idempotency lock: {}", error);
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
        create_calls: Mutex<u32>,
    }

    #[async_trait]
    impl OrderRepository for MockOrderRepository {
        async fn create_order_with_items(
            &self,
            _input: CreateOrderInput<'_>,
        ) -> Result<Order, AppError> {
            *self
                .create_calls
                .lock()
                .expect("create calls mutex poisoned") += 1;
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
        product: Option<Product>,
    }

    #[async_trait]
    impl ProductRepository for MockProductRepository {
        async fn list(&self, _category: Option<String>) -> Result<Vec<Product>, AppError> {
            Err(AppError::Internal("unused mock method".to_string()))
        }

        async fn get_by_id(&self, _id: i32) -> Result<Option<Product>, AppError> {
            Ok(self.product.clone())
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

        async fn list_by_user(&self, _user_id: Uuid) -> Result<Vec<DeliveryInfo>, AppError> {
            Err(AppError::Internal("unused mock method".to_string()))
        }

        async fn upsert(
            &self,
            _user_id: Uuid,
            _data: crate::domain::repositories::delivery_repository::DeliveryUpsertData,
        ) -> Result<DeliveryInfo, AppError> {
            Err(AppError::Internal("unused mock method".to_string()))
        }

        async fn set_default(
            &self,
            _user_id: Uuid,
            _delivery_id: i32,
        ) -> Result<DeliveryInfo, AppError> {
            Err(AppError::Internal("unused mock method".to_string()))
        }

        async fn delete(&self, _user_id: Uuid, _delivery_id: i32) -> Result<(), AppError> {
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
            archived_at: None,
            archived_by: None,
            archive_reason: None,
            created_at: None,
            updated_at: None,
        }
    }

    fn delivery(user_id: Uuid) -> DeliveryInfo {
        DeliveryInfo {
            id: 1,
            user_id,
            label: "ที่อยู่หลัก".to_string(),
            full_name: "Customer".to_string(),
            phone: "0812345678".to_string(),
            address: "Address".to_string(),
            note: None,
            is_default: true,
            created_at: None,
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
            archived_at: None,
            archived_by: None,
            archive_reason: None,
            stock_restored_at: None,
            created_at: None,
            updated_at: None,
        }
    }

    fn order_repo(user_id: Uuid) -> MockOrderRepository {
        MockOrderRepository {
            created_order: order(user_id),
            create_calls: Mutex::new(0),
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
                create_calls: Mutex::new(0),
            },
            MockProductRepository {
                product: Some(product()),
            },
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
                Some(Decimal::new(200, 0)),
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

    #[tokio::test]
    async fn execute_creates_order_successfully() {
        let user_id = Uuid::new_v4();
        let use_case = CreateOrderUseCase::new(
            order_repo(user_id),
            MockProductRepository {
                product: Some(product()),
            },
            MockDeliveryRepository {
                delivery: delivery(user_id),
            },
            MockNotificationRepository {
                user_notifications: Mutex::new(0),
                admin_notifications: Mutex::new(0),
            },
        );

        let result = use_case
            .execute(
                user_id,
                vec![CreateOrderItemDto {
                    product_id: 1,
                    quantity: 1,
                }],
                None,
                Some(Decimal::new(200, 0)),
                Some(Uuid::new_v4()),
                &None,
            )
            .await
            .expect("order should be created without Redis");

        assert_eq!(result.order_id, "order-1");
        assert_eq!(
            *use_case
                .order_repo
                .create_calls
                .lock()
                .expect("create calls mutex poisoned"),
            1
        );
    }

    #[tokio::test]
    async fn execute_rejects_empty_items() {
        let user_id = Uuid::new_v4();
        let use_case = CreateOrderUseCase::new(
            order_repo(user_id),
            MockProductRepository {
                product: Some(product()),
            },
            MockDeliveryRepository {
                delivery: delivery(user_id),
            },
            MockNotificationRepository {
                user_notifications: Mutex::new(0),
                admin_notifications: Mutex::new(0),
            },
        );

        let result = use_case
            .execute(user_id, Vec::new(), None, None, Some(Uuid::new_v4()), &None)
            .await;

        assert!(
            matches!(result, Err(AppError::BadRequest(message)) if message == "ไม่มีสินค้าในตะกร้า")
        );
        assert_eq!(
            *use_case
                .order_repo
                .create_calls
                .lock()
                .expect("create calls mutex poisoned"),
            0
        );
    }

    #[tokio::test]
    async fn execute_rejects_insufficient_stock() {
        let user_id = Uuid::new_v4();
        let mut low_stock_product = product();
        low_stock_product.stock = 0;
        let use_case = CreateOrderUseCase::new(
            order_repo(user_id),
            MockProductRepository {
                product: Some(low_stock_product),
            },
            MockDeliveryRepository {
                delivery: delivery(user_id),
            },
            MockNotificationRepository {
                user_notifications: Mutex::new(0),
                admin_notifications: Mutex::new(0),
            },
        );

        let result = use_case
            .execute(
                user_id,
                vec![CreateOrderItemDto {
                    product_id: 1,
                    quantity: 1,
                }],
                None,
                None,
                Some(Uuid::new_v4()),
                &None,
            )
            .await;

        assert!(
            matches!(result, Err(AppError::BadRequest(message)) if message.contains("มีสต็อกไม่เพียงพอ"))
        );
        assert_eq!(
            *use_case
                .order_repo
                .create_calls
                .lock()
                .expect("create calls mutex poisoned"),
            0
        );
    }

    #[tokio::test]
    async fn execute_rejects_amount_mismatch() {
        let user_id = Uuid::new_v4();
        let use_case = CreateOrderUseCase::new(
            order_repo(user_id),
            MockProductRepository {
                product: Some(product()),
            },
            MockDeliveryRepository {
                delivery: delivery(user_id),
            },
            MockNotificationRepository {
                user_notifications: Mutex::new(0),
                admin_notifications: Mutex::new(0),
            },
        );

        let result = use_case
            .execute(
                user_id,
                vec![CreateOrderItemDto {
                    product_id: 1,
                    quantity: 1,
                }],
                None,
                Some(Decimal::new(999, 0)),
                Some(Uuid::new_v4()),
                &None,
            )
            .await;

        assert!(
            matches!(result, Err(AppError::BadRequest(message)) if message == "ยอดชำระไม่ตรงกับราคาสินค้า")
        );
        assert_eq!(
            *use_case
                .order_repo
                .create_calls
                .lock()
                .expect("create calls mutex poisoned"),
            0
        );
    }

    #[test]
    fn idempotency_cache_key_is_scoped_by_user_and_key() {
        let user_id = Uuid::new_v4();
        let other_user_id = Uuid::new_v4();
        let key = Uuid::new_v4();

        assert_ne!(
            idempotency_cache_key(user_id, key),
            idempotency_cache_key(other_user_id, key)
        );
    }

    #[test]
    fn checkout_cache_keys_include_order_and_affected_products() {
        let user_id = Uuid::new_v4();
        let first_product = product();
        let mut second_product = product();
        second_product.id = 2;
        second_product.category = "larva".to_string();

        let keys = checkout_cache_keys(user_id, &[(first_product, 1), (second_product, 2)]);

        assert!(keys.contains(&format!("orders:{}", user_id)));
        assert!(keys.contains(&"products:all".to_string()));
        assert!(keys.contains(&"products:category:adult".to_string()));
        assert!(keys.contains(&"products:category:larva".to_string()));
        assert!(keys.contains(&"products:id:1".to_string()));
        assert!(keys.contains(&"products:id:2".to_string()));
        assert_eq!(
            keys.iter()
                .filter(|key| key.as_str() == "products:category:adult")
                .count(),
            1
        );
    }
}
