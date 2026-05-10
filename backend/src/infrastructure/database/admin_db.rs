use crate::application::dtos::admin_dtos::{
    AnalyticsActionQueue, LowStockProduct, OrderStatusBreakdown, RevenueTrendPoint, TopProduct,
};
use crate::application::dtos::order_snapshot_dtos::OrderDeliverySnapshot;
use crate::domain::entities::audit_log::AuditLog;
use crate::domain::entities::order::{Order, OrderItem};
use crate::domain::entities::product::Product;
use crate::domain::entities::profile::Profile;
use crate::domain::repositories::admin_repository::{AdminRepository, CreateProductInput};
use crate::errors::AppError;
use async_trait::async_trait;
use rust_decimal::Decimal;
use sqlx::PgPool;
use std::sync::Arc;
use uuid::Uuid;

pub struct AdminDb {
    pool: Arc<PgPool>,
}

impl AdminDb {
    pub fn new(pool: Arc<PgPool>) -> Self {
        Self { pool }
    }
}

const REVENUE_STATUSES: [&str; 5] = ["paid", "confirmed", "preparing", "shipped", "delivered"];

#[async_trait]
impl AdminRepository for AdminDb {
    async fn get_profile(&self, user_id: Uuid) -> Result<Option<Profile>, AppError> {
        let profile = sqlx::query_as::<_, Profile>("SELECT * FROM profiles WHERE id = $1")
            .bind(user_id)
            .fetch_optional(&*self.pool)
            .await?;
        Ok(profile)
    }

    async fn update_stock(&self, product_id: i32, stock: i32) -> Result<Option<Product>, AppError> {
        let product = sqlx::query_as::<_, Product>(
            "UPDATE products SET stock = $1 WHERE id = $2 RETURNING *",
        )
        .bind(stock)
        .bind(product_id)
        .fetch_optional(&*self.pool)
        .await?;
        Ok(product)
    }

    async fn create_product(&self, input: CreateProductInput<'_>) -> Result<Product, AppError> {
        let product = sqlx::query_as::<_, Product>(
            "INSERT INTO products (name, category, price, image, stock, description, additional_info)
             VALUES ($1, $2, $3, $4, $5, $6, $7)
             RETURNING *"
        )
        .bind(input.name)
        .bind(input.category)
        .bind(input.price)
        .bind(input.image)
        .bind(input.stock)
        .bind(input.description)
        .bind(input.additional_info)
        .fetch_one(&*self.pool)
        .await?;
        Ok(product)
    }

    async fn update_product_field(
        &self,
        product_id: i32,
        field: &str,
        value: &str,
    ) -> Result<(), AppError> {
        // ใช้ parameterized query สำหรับ value แต่ field name ต้อง whitelist
        let allowed_fields = [
            "name",
            "category",
            "image",
            "description",
            "additional_info",
        ];
        if !allowed_fields.contains(&field) {
            return Err(AppError::BadRequest(format!("Invalid field: {}", field)));
        }

        let query = format!("UPDATE products SET {} = $1 WHERE id = $2", field);
        sqlx::query(&query)
            .bind(value)
            .bind(product_id)
            .execute(&*self.pool)
            .await?;
        Ok(())
    }

    async fn update_product_price(&self, product_id: i32, price: Decimal) -> Result<(), AppError> {
        sqlx::query("UPDATE products SET price = $1 WHERE id = $2")
            .bind(price)
            .bind(product_id)
            .execute(&*self.pool)
            .await?;
        Ok(())
    }

    async fn update_product_stock(&self, product_id: i32, stock: i32) -> Result<(), AppError> {
        sqlx::query("UPDATE products SET stock = $1 WHERE id = $2")
            .bind(stock)
            .bind(product_id)
            .execute(&*self.pool)
            .await?;
        Ok(())
    }

    async fn get_product_by_id(&self, product_id: i32) -> Result<Option<Product>, AppError> {
        let product = sqlx::query_as::<_, Product>("SELECT * FROM products WHERE id = $1")
            .bind(product_id)
            .fetch_optional(&*self.pool)
            .await?;
        Ok(product)
    }

    async fn delete_product(&self, product_id: i32) -> Result<(), AppError> {
        sqlx::query("DELETE FROM products WHERE id = $1")
            .bind(product_id)
            .execute(&*self.pool)
            .await?;
        Ok(())
    }

    async fn list_all_orders(&self) -> Result<Vec<Order>, AppError> {
        let orders = sqlx::query_as::<_, Order>(
            "SELECT id, order_id, user_id, subtotal, shipping, total, status, tracking_number, carrier, note, payment_amount, paid_at, transfer_slip_url, transfer_slip_uploaded_at, payment_rejection_reason, snapshot_name, snapshot_phone, snapshot_address, snapshot_note, created_at, updated_at
             FROM orders ORDER BY created_at DESC"
        )
        .fetch_all(&*self.pool)
        .await?;
        Ok(orders)
    }

    async fn update_order_status(&self, order_id: &str, status: &str) -> Result<(), AppError> {
        sqlx::query("UPDATE orders SET status = $1, updated_at = NOW() WHERE order_id = $2")
            .bind(status)
            .bind(order_id)
            .execute(&*self.pool)
            .await?;
        Ok(())
    }

    async fn update_order_tracking(&self, order_id: &str, tracking: &str) -> Result<(), AppError> {
        sqlx::query(
            "UPDATE orders SET tracking_number = NULLIF($1, ''), updated_at = NOW() WHERE order_id = $2",
        )
            .bind(tracking)
            .bind(order_id)
            .execute(&*self.pool)
            .await?;
        Ok(())
    }

    async fn update_order_carrier(&self, order_id: &str, carrier: &str) -> Result<(), AppError> {
        sqlx::query(
            "UPDATE orders SET carrier = NULLIF($1, ''), updated_at = NOW() WHERE order_id = $2",
        )
        .bind(carrier)
        .bind(order_id)
        .execute(&*self.pool)
        .await?;
        Ok(())
    }

    async fn get_order_by_order_id(&self, order_id: &str) -> Result<Option<Order>, AppError> {
        let order = sqlx::query_as::<_, Order>("SELECT * FROM orders WHERE order_id = $1")
            .bind(order_id)
            .fetch_optional(&*self.pool)
            .await?;
        Ok(order)
    }

    async fn get_order_items(&self, order_uuid: Uuid) -> Result<Vec<OrderItem>, AppError> {
        let items = sqlx::query_as::<_, OrderItem>("SELECT * FROM order_items WHERE order_id = $1")
            .bind(order_uuid)
            .fetch_all(&*self.pool)
            .await?;
        Ok(items)
    }

    async fn get_delivery_info(
        &self,
        user_id: Uuid,
    ) -> Result<Option<OrderDeliverySnapshot>, AppError> {
        let info = sqlx::query_as::<_, (String, String, String, Option<String>)>(
            "SELECT full_name, phone, address, note FROM delivery_info WHERE user_id = $1",
        )
        .bind(user_id)
        .fetch_optional(&*self.pool)
        .await?;
        Ok(
            info.map(|(full_name, phone, address, note)| OrderDeliverySnapshot {
                full_name,
                phone,
                address,
                note,
            }),
        )
    }

    async fn delete_order(&self, admin_id: Uuid, order_id: &str) -> Result<(), AppError> {
        let order = sqlx::query_as::<_, Order>("SELECT * FROM orders WHERE order_id = $1")
            .bind(order_id)
            .fetch_optional(&*self.pool)
            .await?
            .ok_or_else(|| AppError::NotFound("Order not found".to_string()))?;

        if matches!(order.status.as_str(), "shipped" | "delivered") {
            return Err(AppError::Conflict(format!(
                "Cannot delete order with status '{}'",
                order.status
            )));
        }

        let should_restock = matches!(
            order.status.as_str(),
            "pending_payment" | "pending_confirmation" | "confirmed" | "preparing"
        );

        let mut tx = self.pool.begin().await?;

        if should_restock {
            sqlx::query(
                "UPDATE products p
                 SET stock = p.stock + restock.total_qty
                 FROM (
                     SELECT product_id, SUM(quantity)::int AS total_qty
                     FROM order_items
                     WHERE order_id = $1 AND product_id IS NOT NULL
                     GROUP BY product_id
                 ) restock
                 WHERE p.id = restock.product_id",
            )
            .bind(order.id)
            .execute(&mut *tx)
            .await?;
        }

        sqlx::query("DELETE FROM order_items WHERE order_id = $1")
            .bind(order.id)
            .execute(&mut *tx)
            .await?;

        sqlx::query("DELETE FROM orders WHERE id = $1")
            .bind(order.id)
            .execute(&mut *tx)
            .await?;

        tx.commit().await?;

        self.log_action(
            admin_id,
            "delete_order",
            "order",
            order_id,
            serde_json::json!({
                "status_at_deletion": order.status,
                "total": order.total,
                "restocked": should_restock
            }),
        )
        .await?;

        Ok(())
    }

    async fn review_payment_slip(
        &self,
        order_id: &str,
        approved: bool,
        rejection_reason: Option<&str>,
    ) -> Result<Order, AppError> {
        let order = if approved {
            sqlx::query_as::<_, Order>(
                "UPDATE orders
                 SET status = 'confirmed',
                     paid_at = COALESCE(paid_at, NOW()),
                     payment_rejection_reason = NULL,
                     updated_at = NOW()
                 WHERE order_id = $1
                 RETURNING id, order_id, user_id, subtotal, shipping, total, status, tracking_number, carrier, note, payment_amount, paid_at, transfer_slip_url, transfer_slip_uploaded_at, payment_rejection_reason, snapshot_name, snapshot_phone, snapshot_address, snapshot_note, created_at, updated_at"
            )
            .bind(order_id)
            .fetch_one(&*self.pool)
            .await?
        } else {
            sqlx::query_as::<_, Order>(
                "UPDATE orders
                 SET status = 'pending_payment',
                     payment_rejection_reason = $2,
                     updated_at = NOW()
                 WHERE order_id = $1
                 RETURNING id, order_id, user_id, subtotal, shipping, total, status, tracking_number, carrier, note, payment_amount, paid_at, transfer_slip_url, transfer_slip_uploaded_at, payment_rejection_reason, snapshot_name, snapshot_phone, snapshot_address, snapshot_note, created_at, updated_at"
            )
            .bind(order_id)
            .bind(rejection_reason)
            .fetch_one(&*self.pool)
            .await?
        };

        Ok(order)
    }

    async fn get_total_stats(&self) -> Result<(i64, Decimal), AppError> {
        let row: (i64, Decimal) = sqlx::query_as(
            "SELECT
                COUNT(*)::bigint,
                COALESCE(SUM(total) FILTER (WHERE status = ANY($1)), 0)
             FROM orders",
        )
        .bind(&REVENUE_STATUSES[..])
                .fetch_one(&*self.pool)
                .await?;
        Ok(row)
    }

    async fn get_today_stats(&self, today: &str) -> Result<(i64, Decimal), AppError> {
        let row: (i64, Decimal) = sqlx::query_as(
            "SELECT
                COUNT(*)::bigint,
                COALESCE(SUM(total) FILTER (WHERE status = ANY($2)), 0)
             FROM orders
             WHERE created_at::date = $1::date"
        )
        .bind(today)
        .bind(&REVENUE_STATUSES[..])
        .fetch_one(&*self.pool)
        .await?;
        Ok(row)
    }

    async fn get_month_stats(&self, month: &str) -> Result<(i64, Decimal), AppError> {
        let row: (i64, Decimal) = sqlx::query_as(
            "SELECT
                COUNT(*)::bigint,
                COALESCE(SUM(total) FILTER (WHERE status = ANY($2)), 0)
             FROM orders
             WHERE to_char(created_at, 'YYYY-MM') = $1"
        )
        .bind(month)
        .bind(&REVENUE_STATUSES[..])
        .fetch_one(&*self.pool)
        .await?;
        Ok(row)
    }

    async fn get_top_products(&self, limit: i32) -> Result<Vec<TopProduct>, AppError> {
        let rows: Vec<(String, i64, Decimal)> = sqlx::query_as::<_, (String, i64, Decimal)>(
            "SELECT oi.product_name, SUM(oi.quantity)::bigint as qty, SUM(oi.subtotal) as revenue
             FROM order_items oi
             INNER JOIN orders o ON o.id = oi.order_id
             WHERE o.status = ANY($2)
             GROUP BY oi.product_name
             ORDER BY qty DESC
             LIMIT $1",
        )
        .bind(limit)
        .bind(&REVENUE_STATUSES[..])
        .fetch_all(&*self.pool)
        .await?;

        Ok(rows
            .into_iter()
            .map(|(name, qty, revenue)| TopProduct { name, qty, revenue })
            .collect())
    }

    async fn get_revenue_trend(&self, days: i32) -> Result<Vec<RevenueTrendPoint>, AppError> {
        let rows: Vec<(String, i64, Decimal)> = sqlx::query_as::<_, (String, i64, Decimal)>(
            "SELECT
                to_char(day::date, 'YYYY-MM-DD') AS date,
                COUNT(o.id)::bigint AS orders,
                COALESCE(SUM(o.total) FILTER (WHERE o.status = ANY($2)), 0) AS revenue
             FROM generate_series(
                CURRENT_DATE - make_interval(days => GREATEST($1::int - 1, 0)),
                CURRENT_DATE,
                INTERVAL '1 day'
             ) AS day
             LEFT JOIN orders o ON o.created_at::date = day::date
             GROUP BY day
             ORDER BY day",
        )
        .bind(days)
        .bind(&REVENUE_STATUSES[..])
        .fetch_all(&*self.pool)
        .await?;

        Ok(rows
            .into_iter()
            .map(|(date, orders, revenue)| RevenueTrendPoint {
                date,
                orders,
                revenue,
            })
            .collect())
    }

    async fn get_order_status_breakdown(&self) -> Result<Vec<OrderStatusBreakdown>, AppError> {
        let rows: Vec<(String, i64)> = sqlx::query_as::<_, (String, i64)>(
            "SELECT status, COUNT(*)::bigint
             FROM orders
             GROUP BY status
             ORDER BY COUNT(*) DESC, status ASC",
        )
        .fetch_all(&*self.pool)
        .await?;

        Ok(rows
            .into_iter()
            .map(|(status, count)| OrderStatusBreakdown { status, count })
            .collect())
    }

    async fn get_low_stock_products(
        &self,
        threshold: i32,
        limit: i32,
    ) -> Result<Vec<LowStockProduct>, AppError> {
        let rows: Vec<(i32, String, String, i32)> =
            sqlx::query_as::<_, (i32, String, String, i32)>(
                "SELECT id, name, category, stock
                 FROM products
                 WHERE stock <= $1
                 ORDER BY stock ASC, name ASC
                 LIMIT $2",
            )
            .bind(threshold)
            .bind(limit)
            .fetch_all(&*self.pool)
            .await?;

        Ok(rows
            .into_iter()
            .map(|(id, name, category, stock)| LowStockProduct {
                id,
                name,
                category,
                stock,
            })
            .collect())
    }

    async fn get_action_queue(
        &self,
        low_stock_threshold: i32,
    ) -> Result<AnalyticsActionQueue, AppError> {
        let order_counts: (i64, i64, i64) = sqlx::query_as(
            "SELECT
                COUNT(*) FILTER (WHERE status = 'pending_payment')::bigint,
                COUNT(*) FILTER (WHERE status = 'pending_confirmation')::bigint,
                COUNT(*) FILTER (WHERE status = 'preparing')::bigint
             FROM orders",
        )
        .fetch_one(&*self.pool)
        .await?;

        let low_stock: i64 = sqlx::query_scalar(
            "SELECT COUNT(*)::bigint FROM products WHERE stock <= $1",
        )
        .bind(low_stock_threshold)
        .fetch_one(&*self.pool)
        .await?;

        Ok(AnalyticsActionQueue {
            pending_payment: order_counts.0,
            pending_confirmation: order_counts.1,
            preparing: order_counts.2,
            low_stock,
        })
    }

    async fn log_action(
        &self,
        admin_id: Uuid,
        action: &str,
        target_type: &str,
        target_id: &str,
        details: serde_json::Value,
    ) -> Result<(), AppError> {
        if let Err(e) = sqlx::query(
            "INSERT INTO audit_logs (admin_id, action, target_type, target_id, details) VALUES ($1, $2, $3, $4, $5)"
        )
        .bind(admin_id)
        .bind(action)
        .bind(target_type)
        .bind(target_id)
        .bind(details)
        .execute(&*self.pool)
        .await {
            tracing::error!("Failed to write audit log: {:?}", e);
        }
        Ok(())
    }

    async fn list_audit_logs(&self, limit: i32) -> Result<Vec<AuditLog>, AppError> {
        let logs = sqlx::query_as::<_, AuditLog>(
            "SELECT id, admin_id, action, target_type, target_id, details, ip_address, created_at FROM audit_logs ORDER BY created_at DESC LIMIT $1",
        )
        .bind(limit)
        .fetch_all(&*self.pool)
        .await?;
        Ok(logs)
    }

    async fn update_totp_secret(
        &self,
        user_id: Uuid,
        encrypted_secret: &str,
    ) -> Result<(), AppError> {
        sqlx::query("UPDATE profiles SET totp_secret = $1, totp_enabled = false WHERE id = $2")
            .bind(encrypted_secret)
            .bind(user_id)
            .execute(&*self.pool)
            .await?;
        Ok(())
    }

    async fn enable_totp(&self, user_id: Uuid) -> Result<(), AppError> {
        sqlx::query("UPDATE profiles SET totp_enabled = true WHERE id = $1")
            .bind(user_id)
            .execute(&*self.pool)
            .await?;
        Ok(())
    }
}
