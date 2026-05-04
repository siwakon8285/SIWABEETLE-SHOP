use crate::domain::entities::order::{Order, OrderItem};
use crate::domain::repositories::order_repository::{CreateOrderInput, OrderRepository};
use crate::errors::AppError;
use async_trait::async_trait;
use rust_decimal::Decimal;
use sqlx::PgPool;
use std::sync::Arc;
use uuid::Uuid;

pub struct OrderDb {
    pool: Arc<PgPool>,
}

impl OrderDb {
    pub fn new(pool: Arc<PgPool>) -> Self {
        Self { pool }
    }
}

#[async_trait]
impl OrderRepository for OrderDb {
    async fn create_order_with_items(
        &self,
        input: CreateOrderInput<'_>,
    ) -> Result<Order, AppError> {
        let mut tx = self.pool.begin().await?;

        // Insert order
        let order = sqlx::query_as::<_, Order>(
            "INSERT INTO orders (
                order_id, user_id, subtotal, shipping, total, status, note, payment_amount,
                snapshot_name, snapshot_phone, snapshot_address, snapshot_note
             )
             VALUES ($1, $2, $3, $4, $5, 'pending_payment', $6, $7, $8, $9, $10, $11)
             RETURNING id, order_id, user_id, subtotal, shipping, total, status, tracking_number, carrier, note, payment_amount, paid_at, transfer_slip_url, transfer_slip_uploaded_at, payment_rejection_reason, snapshot_name, snapshot_phone, snapshot_address, snapshot_note, created_at, updated_at"
        )
        .bind(input.order_id_str)
        .bind(input.user_id)
        .bind(input.subtotal)
        .bind(input.shipping)
        .bind(input.total)
        .bind(input.note)
        .bind(input.total)
        .bind(input.snapshot_name)
        .bind(input.snapshot_phone)
        .bind(input.snapshot_address)
        .bind(input.snapshot_note)
        .fetch_one(&mut *tx)
        .await?;

        // Insert order items and reduce stock
        for (product, quantity) in input.items {
            let item_subtotal = product.price * Decimal::from(*quantity);

            sqlx::query(
                "INSERT INTO order_items (order_id, product_id, product_name, price, quantity, subtotal)
                 VALUES ($1, $2, $3, $4, $5, $6)"
            )
            .bind(order.id)
            .bind(product.id)
            .bind(&product.name)
            .bind(product.price)
            .bind(*quantity)
            .bind(item_subtotal)
            .execute(&mut *tx)
            .await?;

            // Optimistic stock guard keeps concurrent checkout from overselling.
            let result =
                sqlx::query("UPDATE products SET stock = stock - $1 WHERE id = $2 AND stock >= $1")
                    .bind(*quantity)
                    .bind(product.id)
                    .execute(&mut *tx)
                    .await?;

            if result.rows_affected() == 0 {
                let current_stock: i32 =
                    sqlx::query_scalar("SELECT stock FROM products WHERE id = $1")
                        .bind(product.id)
                        .fetch_optional(&mut *tx)
                        .await?
                        .unwrap_or(0);

                tracing::warn!("Insufficient stock for product id {}", product.id);
                tx.rollback().await.ok();
                return Err(AppError::BadRequest(format!(
                    "สินค้า {} มีสต็อกไม่เพียงพอ (เหลือ {} ชิ้น)",
                    product.name, current_stock
                )));
            }
        }

        tx.commit().await?;

        Ok(order)
    }

    async fn list_by_user(&self, user_id: Uuid) -> Result<Vec<Order>, AppError> {
        let orders = sqlx::query_as::<_, Order>(
            "SELECT id, order_id, user_id, subtotal, shipping, total, status, tracking_number, carrier, note, payment_amount, paid_at, transfer_slip_url, transfer_slip_uploaded_at, payment_rejection_reason, snapshot_name, snapshot_phone, snapshot_address, snapshot_note, created_at, updated_at
             FROM orders WHERE user_id = $1 ORDER BY created_at DESC LIMIT 20"
        )
        .bind(user_id)
        .fetch_all(&*self.pool)
        .await?;

        Ok(orders)
    }

    async fn get_order_with_items(
        &self,
        order_id: &str,
        user_id: Uuid,
    ) -> Result<Option<(Order, Vec<OrderItem>)>, AppError> {
        let order = sqlx::query_as::<_, Order>(
            "SELECT id, order_id, user_id, subtotal, shipping, total, status, tracking_number, carrier, note, payment_amount, paid_at, transfer_slip_url, transfer_slip_uploaded_at, payment_rejection_reason, snapshot_name, snapshot_phone, snapshot_address, snapshot_note, created_at, updated_at
             FROM orders WHERE order_id = $1 AND user_id = $2"
        )
        .bind(order_id)
        .bind(user_id)
        .fetch_optional(&*self.pool)
        .await?;

        let order = match order {
            Some(o) => o,
            None => return Ok(None),
        };

        let items = sqlx::query_as::<_, OrderItem>("SELECT * FROM order_items WHERE order_id = $1")
            .bind(order.id)
            .fetch_all(&*self.pool)
            .await?;

        Ok(Some((order, items)))
    }

    async fn update_status(&self, order_id: Uuid, new_status: &str) -> Result<(), AppError> {
        sqlx::query("UPDATE orders SET status = $1, updated_at = NOW() WHERE id = $2")
            .bind(new_status)
            .bind(order_id)
            .execute(&*self.pool)
            .await?;
        Ok(())
    }

    async fn update_payment_slip(&self, order_id: Uuid, slip_url: &str) -> Result<(), AppError> {
        sqlx::query(
            "UPDATE orders
             SET transfer_slip_url = $1,
                 transfer_slip_uploaded_at = NOW(),
                 payment_rejection_reason = NULL,
                 updated_at = NOW()
             WHERE id = $2",
        )
        .bind(slip_url)
        .bind(order_id)
        .execute(&*self.pool)
        .await?;
        Ok(())
    }
}
