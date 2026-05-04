ALTER TABLE IF EXISTS public._sqlx_migrations ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public._sqlx_migrations FROM anon;
REVOKE ALL ON TABLE public._sqlx_migrations FROM authenticated;

DROP POLICY IF EXISTS "No client access to sqlx migrations" ON public._sqlx_migrations;
CREATE POLICY "No client access to sqlx migrations"
ON public._sqlx_migrations
FOR ALL
USING (false)
WITH CHECK (false);
