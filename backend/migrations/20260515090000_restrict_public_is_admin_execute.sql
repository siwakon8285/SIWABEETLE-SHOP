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

DO $$
BEGIN
    IF to_regclass('public.profiles') IS NOT NULL THEN
        DROP POLICY IF EXISTS "Admins can view all profiles" ON public.profiles;
        CREATE POLICY "Admins can view all profiles"
        ON public.profiles
        FOR SELECT
        USING ((select app_private.is_admin()));
    END IF;

    IF to_regclass('public.products') IS NOT NULL THEN
        DROP POLICY IF EXISTS "Admin can manage products" ON public.products;
        CREATE POLICY "Admin can manage products"
        ON public.products
        FOR ALL
        USING ((select app_private.is_admin()))
        WITH CHECK ((select app_private.is_admin()));
    END IF;

    IF to_regclass('public.orders') IS NOT NULL THEN
        DROP POLICY IF EXISTS "Admin can view all orders" ON public.orders;
        CREATE POLICY "Admin can view all orders"
        ON public.orders
        FOR SELECT
        USING ((select app_private.is_admin()));

        DROP POLICY IF EXISTS "Admin can update orders" ON public.orders;
        CREATE POLICY "Admin can update orders"
        ON public.orders
        FOR UPDATE
        USING ((select app_private.is_admin()))
        WITH CHECK ((select app_private.is_admin()));
    END IF;

    IF to_regclass('public.order_items') IS NOT NULL THEN
        DROP POLICY IF EXISTS "Admin can view all order items" ON public.order_items;
        CREATE POLICY "Admin can view all order items"
        ON public.order_items
        FOR SELECT
        USING ((select app_private.is_admin()));
    END IF;

    IF to_regclass('public.notifications') IS NOT NULL THEN
        DROP POLICY IF EXISTS "Admins can view admin notifications" ON public.notifications;
        CREATE POLICY "Admins can view admin notifications"
        ON public.notifications
        FOR SELECT
        USING (user_id IS NULL AND (select app_private.is_admin()));
    END IF;

    IF to_regclass('public.audit_logs') IS NOT NULL THEN
        DROP POLICY IF EXISTS "Admins can view audit logs" ON public.audit_logs;
        CREATE POLICY "Admins can view audit logs"
        ON public.audit_logs
        FOR SELECT
        USING ((select app_private.is_admin()));
    END IF;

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

DO $$
BEGIN
    IF to_regprocedure('public.is_admin()') IS NOT NULL THEN
        ALTER FUNCTION public.is_admin() SET search_path = '';
        REVOKE EXECUTE ON FUNCTION public.is_admin() FROM PUBLIC;
        REVOKE EXECUTE ON FUNCTION public.is_admin() FROM anon;
        REVOKE EXECUTE ON FUNCTION public.is_admin() FROM authenticated;
    END IF;
END;
$$;

DO $$
BEGIN
    IF to_regprocedure('public.is_admin()') IS NOT NULL THEN
        BEGIN
            DROP FUNCTION public.is_admin();
        EXCEPTION
            WHEN dependent_objects_still_exist THEN
                RAISE NOTICE 'public.is_admin() still has dependencies; execute privileges were revoked.';
        END;
    END IF;
END;
$$;

-- SQLx runs migration files forward only and does not split rollback sections.
-- Keep rollback statements out of this file so public SECURITY DEFINER access is not restored.
