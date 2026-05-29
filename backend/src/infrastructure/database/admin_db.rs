use crate::application::dtos::admin_dtos::{
    AnalyticsActionQueue, LowStockProduct, MaintenanceDataCounts, OrderStatusBreakdown,
    RevenueTrendPoint, TopProduct,
};
use crate::application::dtos::order_snapshot_dtos::OrderDeliverySnapshot;
use crate::domain::entities::audit_log::AuditLog;
use crate::domain::entities::order::{Order, OrderItem};
use crate::domain::entities::product::Product;
use crate::domain::entities::profile::Profile;
use crate::domain::repositories::admin_repository::{
    AdminRepository, ArchiveOrderCommand, ArchiveOrderResult, CreateProductInput,
};
use crate::domain::repositories::maintenance_repository::MaintenanceRepository;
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

    async fn set_product_stock_with_movement(
        &self,
        admin_id: Uuid,
        product_id: i32,
        stock: i32,
    ) -> Result<Option<Product>, AppError> {
        let mut tx = self.pool.begin().await?;
        let current_stock = sqlx::query_scalar::<_, i32>(
            "SELECT stock
                 FROM products
                 WHERE id = $1 AND archived_at IS NULL
                 FOR UPDATE",
        )
        .bind(product_id)
        .fetch_optional(&mut *tx)
        .await?;

        let Some(current_stock) = current_stock else {
            tx.rollback().await.ok();
            return Ok(None);
        };

        let product = sqlx::query_as::<_, Product>(
            "UPDATE products
             SET stock = $1
             WHERE id = $2 AND archived_at IS NULL
             RETURNING *",
        )
        .bind(stock)
        .bind(product_id)
        .fetch_one(&mut *tx)
        .await?;

        let delta = stock - current_stock;
        if delta != 0 {
            sqlx::query(
                "INSERT INTO stock_movements (product_id, delta, reason, actor_id)
                 VALUES ($1, $2, 'admin_manual', $3)",
            )
            .bind(product_id)
            .bind(delta)
            .bind(admin_id)
            .execute(&mut *tx)
            .await?;
        }

        tx.commit().await?;
        Ok(Some(product))
    }
}

#[async_trait]
impl MaintenanceRepository for AdminDb {
    async fn get_maintenance_counts(&self) -> Result<MaintenanceDataCounts, AppError> {
        let orders_by_status = self.get_order_status_breakdown().await?;

        let archived_orders: i64 = sqlx::query_scalar(
            "SELECT COUNT(*)::bigint
             FROM orders
             WHERE archived_at IS NOT NULL",
        )
        .fetch_one(&*self.pool)
        .await?;

        let zero_stock_products: i64 = sqlx::query_scalar(
            "SELECT COUNT(*)::bigint
             FROM products
             WHERE stock = 0 AND archived_at IS NULL",
        )
        .fetch_one(&*self.pool)
        .await?;

        let unread_notifications: i64 = sqlx::query_scalar(
            "SELECT COUNT(*)::bigint
             FROM notifications
             WHERE is_read = false",
        )
        .fetch_one(&*self.pool)
        .await?;

        let pending_slips: i64 = sqlx::query_scalar(
            "SELECT COUNT(*)::bigint
             FROM orders
             WHERE archived_at IS NULL
               AND status = 'pending_confirmation'
               AND transfer_slip_url IS NOT NULL",
        )
        .fetch_one(&*self.pool)
        .await?;

        Ok(MaintenanceDataCounts {
            orders_by_status,
            archived_orders,
            zero_stock_products,
            unread_notifications,
            pending_slips,
        })
    }

    async fn log_maintenance_action(
        &self,
        admin_id: Uuid,
        action: &str,
        target_id: &str,
        details: serde_json::Value,
    ) -> Result<(), AppError> {
        self.log_action(admin_id, action, "maintenance", target_id, details)
            .await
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

    async fn update_stock(
        &self,
        admin_id: Uuid,
        product_id: i32,
        stock: i32,
    ) -> Result<Option<Product>, AppError> {
        self.set_product_stock_with_movement(admin_id, product_id, stock)
            .await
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

        let query = format!(
            "UPDATE products SET {} = $1 WHERE id = $2 AND archived_at IS NULL",
            field
        );
        sqlx::query(&query)
            .bind(value)
            .bind(product_id)
            .execute(&*self.pool)
            .await?;
        Ok(())
    }

    async fn update_product_price(&self, product_id: i32, price: Decimal) -> Result<(), AppError> {
        sqlx::query("UPDATE products SET price = $1 WHERE id = $2 AND archived_at IS NULL")
            .bind(price)
            .bind(product_id)
            .execute(&*self.pool)
            .await?;
        Ok(())
    }

    async fn update_product_stock(
        &self,
        admin_id: Uuid,
        product_id: i32,
        stock: i32,
    ) -> Result<(), AppError> {
        self.set_product_stock_with_movement(admin_id, product_id, stock)
            .await?
            .ok_or_else(|| AppError::NotFound("Product not found".to_string()))?;
        Ok(())
    }

    async fn get_product_by_id(&self, product_id: i32) -> Result<Option<Product>, AppError> {
        let product = sqlx::query_as::<_, Product>(
            "SELECT *
             FROM products
             WHERE id = $1 AND archived_at IS NULL",
        )
        .bind(product_id)
        .fetch_optional(&*self.pool)
        .await?;
        Ok(product)
    }

    async fn archive_product(
        &self,
        admin_id: Uuid,
        product_id: i32,
        reason: Option<&str>,
    ) -> Result<(), AppError> {
        let archived = sqlx::query_scalar::<_, i32>(
            "UPDATE products
             SET archived_at = COALESCE(archived_at, NOW()),
                 archived_by = COALESCE(archived_by, $1),
                 archive_reason = COALESCE(archive_reason, $3),
                 updated_at = NOW()
             WHERE id = $2
             RETURNING id",
        )
        .bind(admin_id)
        .bind(product_id)
        .bind(reason.unwrap_or("admin_archive"))
        .fetch_optional(&*self.pool)
        .await?;

        if archived.is_none() {
            return Err(AppError::NotFound("Product not found".to_string()));
        }

        Ok(())
    }

    async fn list_all_orders(&self) -> Result<Vec<Order>, AppError> {
        let orders = sqlx::query_as::<_, Order>(
            "SELECT *
             FROM orders
             WHERE archived_at IS NULL
             ORDER BY created_at DESC",
        )
        .fetch_all(&*self.pool)
        .await?;
        Ok(orders)
    }

    async fn update_order_status(&self, order_id: &str, status: &str) -> Result<(), AppError> {
        sqlx::query(
            "UPDATE orders
             SET status = $1, updated_at = NOW()
             WHERE order_id = $2 AND archived_at IS NULL",
        )
        .bind(status)
        .bind(order_id)
        .execute(&*self.pool)
        .await?;
        Ok(())
    }

    async fn update_order_tracking(&self, order_id: &str, tracking: &str) -> Result<(), AppError> {
        sqlx::query(
            "UPDATE orders
             SET tracking_number = NULLIF($1, ''), updated_at = NOW()
             WHERE order_id = $2 AND archived_at IS NULL",
        )
        .bind(tracking)
        .bind(order_id)
        .execute(&*self.pool)
        .await?;
        Ok(())
    }

    async fn update_order_carrier(&self, order_id: &str, carrier: &str) -> Result<(), AppError> {
        sqlx::query(
            "UPDATE orders
             SET carrier = NULLIF($1, ''), updated_at = NOW()
             WHERE order_id = $2 AND archived_at IS NULL",
        )
        .bind(carrier)
        .bind(order_id)
        .execute(&*self.pool)
        .await?;
        Ok(())
    }

    async fn get_order_by_order_id(&self, order_id: &str) -> Result<Option<Order>, AppError> {
        let order = sqlx::query_as::<_, Order>(
            "SELECT * FROM orders WHERE order_id = $1 AND archived_at IS NULL",
        )
        .bind(order_id)
        .fetch_optional(&*self.pool)
        .await?;
        Ok(order)
    }

    async fn get_order_for_archive(&self, order_id: &str) -> Result<Option<Order>, AppError> {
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

    async fn archive_order(
        &self,
        command: ArchiveOrderCommand<'_>,
    ) -> Result<ArchiveOrderResult, AppError> {
        let mut tx = self.pool.begin().await?;

        let order =
            sqlx::query_as::<_, Order>("SELECT * FROM orders WHERE order_id = $1 FOR UPDATE")
                .bind(command.order_id)
                .fetch_optional(&mut *tx)
                .await?
                .ok_or_else(|| AppError::NotFound("Order not found".to_string()))?;

        if order.archived_at.is_some() {
            tx.rollback().await.ok();
            return Ok(ArchiveOrderResult {
                order,
                restocked: false,
                affected_product_ids: Vec::new(),
                already_archived: true,
            });
        }

        if order.status != command.expected_status {
            tx.rollback().await.ok();
            return Err(AppError::Conflict(
                "Order changed while archiving; please retry".to_string(),
            ));
        }

        if command.should_restock && order.stock_restored_at.is_some() {
            tx.rollback().await.ok();
            return Err(AppError::Conflict(
                "Order stock was already restored; please retry".to_string(),
            ));
        }

        let restock_items: Vec<(i32, i32)> = if command.should_restock {
            sqlx::query_as::<_, (i32, i32)>(
                "SELECT product_id, SUM(quantity)::int AS total_qty
                 FROM order_items
                 WHERE order_id = $1 AND product_id IS NOT NULL
                 GROUP BY product_id",
            )
            .bind(order.id)
            .fetch_all(&mut *tx)
            .await?
        } else {
            Vec::new()
        };

        for (product_id, quantity) in &restock_items {
            sqlx::query(
                "UPDATE products
                 SET stock = stock + $1
                 WHERE id = $2",
            )
            .bind(quantity)
            .bind(product_id)
            .execute(&mut *tx)
            .await?;

            sqlx::query(
                "INSERT INTO stock_movements (product_id, delta, reason, order_id, actor_id)
                 VALUES ($1, $2, 'cancel', $3, $4)",
            )
            .bind(product_id)
            .bind(quantity)
            .bind(order.id)
            .bind(command.admin_id)
            .execute(&mut *tx)
            .await?;
        }

        let archived_order = sqlx::query_as::<_, Order>(
            "UPDATE orders
             SET status = $1,
                 archived_at = NOW(),
                 archived_by = $2,
                 archive_reason = $3,
                 stock_restored_at = CASE
                     WHEN $4 THEN COALESCE(stock_restored_at, NOW())
                     ELSE stock_restored_at
                 END,
                 updated_at = NOW()
             WHERE id = $5
             RETURNING *",
        )
        .bind(command.archived_status)
        .bind(command.admin_id)
        .bind(command.reason)
        .bind(command.should_restock)
        .bind(order.id)
        .fetch_one(&mut *tx)
        .await?;

        let affected_product_ids = restock_items
            .iter()
            .map(|(product_id, _)| *product_id)
            .collect::<Vec<_>>();

        sqlx::query(
            "INSERT INTO audit_logs (admin_id, action, target_type, target_id, details)
             VALUES ($1, 'archive_order', 'order', $2, $3)",
        )
        .bind(command.admin_id)
        .bind(command.order_id)
        .bind(serde_json::json!({
            "status_at_archive": order.status,
            "archived_status": archived_order.status,
            "restocked": command.should_restock,
            "affected_product_ids": affected_product_ids,
        }))
        .execute(&mut *tx)
        .await?;

        tx.commit().await?;

        Ok(ArchiveOrderResult {
            order: archived_order,
            restocked: command.should_restock,
            affected_product_ids,
            already_archived: false,
        })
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
                 WHERE order_id = $1 AND archived_at IS NULL
                 RETURNING *",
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
                 WHERE order_id = $1 AND archived_at IS NULL
                 RETURNING *",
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
             FROM orders
             WHERE archived_at IS NULL",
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
             WHERE archived_at IS NULL
               AND created_at::date = $1::date",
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
             WHERE archived_at IS NULL
               AND to_char(created_at, 'YYYY-MM') = $1",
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
             WHERE o.archived_at IS NULL
               AND o.status = ANY($2)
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
                AND o.archived_at IS NULL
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
             WHERE archived_at IS NULL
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
                 WHERE stock <= $1 AND archived_at IS NULL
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
             FROM orders
             WHERE archived_at IS NULL",
        )
        .fetch_one(&*self.pool)
        .await?;

        let low_stock: i64 = sqlx::query_scalar(
            "SELECT COUNT(*)::bigint
                 FROM products
                 WHERE stock <= $1 AND archived_at IS NULL",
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
