-- up
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN AS $$
BEGIN
    RETURN EXISTS (
        SELECT 1
        FROM public.profiles
        WHERE id = auth.uid() AND role = 'admin'
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

DROP POLICY IF EXISTS "Admins can view all profiles" ON profiles;
CREATE POLICY "Admins can view all profiles" ON profiles FOR SELECT USING (public.is_admin());

DROP POLICY IF EXISTS "Admin can manage products" ON products;
CREATE POLICY "Admin can manage products" ON products FOR ALL USING (public.is_admin());

DROP POLICY IF EXISTS "Admin can view all orders" ON orders;
CREATE POLICY "Admin can view all orders" ON orders FOR SELECT USING (public.is_admin());

DROP POLICY IF EXISTS "Admin can update orders" ON orders;
CREATE POLICY "Admin can update orders" ON orders FOR UPDATE USING (public.is_admin());

DROP POLICY IF EXISTS "Admin can view all order items" ON order_items;
CREATE POLICY "Admin can view all order items" ON order_items FOR SELECT USING (public.is_admin());

DO $$
BEGIN
    IF to_regclass('public.stock_notifications') IS NOT NULL THEN
        DROP POLICY IF EXISTS "Admin can view notifications" ON public.stock_notifications;
        CREATE POLICY "Admin can view notifications"
        ON public.stock_notifications
        FOR SELECT
        USING (public.is_admin());
    END IF;
END;
$$;

-- SQLx runs each migration file forward only and does not split `-- down` sections.
-- Rollback SQL is intentionally omitted to avoid recreating slow recursive RLS policies.
