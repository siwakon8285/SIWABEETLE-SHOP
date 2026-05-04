DO $$
BEGIN
    IF to_regprocedure('public.handle_new_user()') IS NOT NULL THEN
        ALTER FUNCTION public.handle_new_user() SET search_path = '';
        REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC;
        REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM anon;
        REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM authenticated;
    END IF;

    IF to_regprocedure('public.update_updated_at()') IS NOT NULL THEN
        ALTER FUNCTION public.update_updated_at() SET search_path = '';
    END IF;

    IF to_regprocedure('app_private.is_admin()') IS NOT NULL THEN
        ALTER FUNCTION app_private.is_admin() SET search_path = '';
    END IF;
END;
$$;

DO $$
DECLARE
    policy_name text;
BEGIN
    IF to_regclass('public.stock_notifications') IS NOT NULL THEN
        ALTER TABLE public.stock_notifications ENABLE ROW LEVEL SECURITY;

        FOR policy_name IN
            SELECT policyname
            FROM pg_policies
            WHERE schemaname = 'public'
                AND tablename = 'stock_notifications'
        LOOP
            EXECUTE format(
                'DROP POLICY IF EXISTS %I ON public.stock_notifications',
                policy_name
            );
        END LOOP;

        CREATE POLICY "No client access to stock notifications"
        ON public.stock_notifications
        FOR ALL
        USING (false)
        WITH CHECK (false);
    END IF;
END;
$$;
