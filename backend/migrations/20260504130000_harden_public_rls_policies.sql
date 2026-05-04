CREATE SCHEMA IF NOT EXISTS app_private;

CREATE OR REPLACE FUNCTION app_private.is_admin()
RETURNS BOOLEAN AS $$
BEGIN
    RETURN EXISTS (
        SELECT 1
        FROM public.profiles
        WHERE id = (select auth.uid()) AND role = 'admin'
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = '';

REVOKE ALL ON SCHEMA app_private FROM PUBLIC;
GRANT USAGE ON SCHEMA app_private TO anon;
GRANT USAGE ON SCHEMA app_private TO authenticated;
GRANT EXECUTE ON FUNCTION app_private.is_admin() TO anon;
GRANT EXECUTE ON FUNCTION app_private.is_admin() TO authenticated;

ALTER TABLE IF EXISTS public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.wishlist ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.delivery_info ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.stock_notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public._sqlx_migrations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public profiles are viewable by everyone" ON public.profiles;
DROP POLICY IF EXISTS "Users can view own profile" ON public.profiles;
DROP POLICY IF EXISTS "Admins can view all profiles" ON public.profiles;
CREATE POLICY "Users can view own profile"
ON public.profiles
FOR SELECT
USING (id = (select auth.uid()));
CREATE POLICY "Admins can view all profiles"
ON public.profiles
FOR SELECT
USING ((select app_private.is_admin()));

DROP POLICY IF EXISTS "Public can view products" ON public.products;
DROP POLICY IF EXISTS "Admin can manage products" ON public.products;
CREATE POLICY "Public can view products"
ON public.products
FOR SELECT
USING (true);
CREATE POLICY "Admin can manage products"
ON public.products
FOR ALL
USING ((select app_private.is_admin()))
WITH CHECK ((select app_private.is_admin()));

DROP POLICY IF EXISTS "Users can view own orders" ON public.orders;
DROP POLICY IF EXISTS "Users can insert own orders" ON public.orders;
DROP POLICY IF EXISTS "Users can update own orders" ON public.orders;
DROP POLICY IF EXISTS "Admin can view all orders" ON public.orders;
DROP POLICY IF EXISTS "Admin can update orders" ON public.orders;
CREATE POLICY "Users can view own orders"
ON public.orders
FOR SELECT
USING (user_id = (select auth.uid()));
CREATE POLICY "Users can insert own orders"
ON public.orders
FOR INSERT
WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "Users can update own orders"
ON public.orders
FOR UPDATE
USING (user_id = (select auth.uid()))
WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "Admin can view all orders"
ON public.orders
FOR SELECT
USING ((select app_private.is_admin()));
CREATE POLICY "Admin can update orders"
ON public.orders
FOR UPDATE
USING ((select app_private.is_admin()))
WITH CHECK ((select app_private.is_admin()));

DROP POLICY IF EXISTS "Users can view own order items" ON public.order_items;
DROP POLICY IF EXISTS "Admin can view all order items" ON public.order_items;
CREATE POLICY "Users can view own order items"
ON public.order_items
FOR SELECT
USING (
    EXISTS (
        SELECT 1
        FROM public.orders
        WHERE orders.id = order_items.order_id
            AND orders.user_id = (select auth.uid())
    )
);
CREATE POLICY "Admin can view all order items"
ON public.order_items
FOR SELECT
USING ((select app_private.is_admin()));

DROP POLICY IF EXISTS "Users can manage own wishlist" ON public.wishlist;
CREATE POLICY "Users can manage own wishlist"
ON public.wishlist
FOR ALL
USING (user_id = (select auth.uid()))
WITH CHECK (user_id = (select auth.uid()));

DROP POLICY IF EXISTS "Users can manage own delivery info" ON public.delivery_info;
CREATE POLICY "Users can manage own delivery info"
ON public.delivery_info
FOR ALL
USING (user_id = (select auth.uid()))
WITH CHECK (user_id = (select auth.uid()));

DROP POLICY IF EXISTS "Admins can manage notifications" ON public.notifications;
DROP POLICY IF EXISTS "Users can view own notifications" ON public.notifications;
DROP POLICY IF EXISTS "Users can update own notifications" ON public.notifications;
DROP POLICY IF EXISTS "Admins can view admin notifications" ON public.notifications;
CREATE POLICY "Users can view own notifications"
ON public.notifications
FOR SELECT
USING (user_id = (select auth.uid()));
CREATE POLICY "Users can update own notifications"
ON public.notifications
FOR UPDATE
USING (user_id = (select auth.uid()))
WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "Admins can view admin notifications"
ON public.notifications
FOR SELECT
USING (user_id IS NULL AND (select app_private.is_admin()));

DO $$
BEGIN
    IF to_regclass('public.stock_notifications') IS NOT NULL THEN
        DROP POLICY IF EXISTS "Admin can view notifications" ON public.stock_notifications;
        DROP POLICY IF EXISTS "No client access to stock notifications" ON public.stock_notifications;
        CREATE POLICY "No client access to stock notifications"
        ON public.stock_notifications
        FOR ALL
        USING (false)
        WITH CHECK (false);
    END IF;
END;
$$;

DROP POLICY IF EXISTS "Admins can view audit logs" ON public.audit_logs;
CREATE POLICY "Admins can view audit logs"
ON public.audit_logs
FOR SELECT
USING ((select app_private.is_admin()));

DROP POLICY IF EXISTS "No client access to sqlx migrations" ON public._sqlx_migrations;
CREATE POLICY "No client access to sqlx migrations"
ON public._sqlx_migrations
FOR ALL
USING (false)
WITH CHECK (false);

REVOKE ALL ON TABLE public._sqlx_migrations FROM anon;
REVOKE ALL ON TABLE public._sqlx_migrations FROM authenticated;

DROP FUNCTION IF EXISTS public.is_admin();
