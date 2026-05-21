ALTER TABLE public.orders
    ADD COLUMN IF NOT EXISTS archived_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS archived_by UUID REFERENCES public.profiles(id),
    ADD COLUMN IF NOT EXISTS archive_reason TEXT,
    ADD COLUMN IF NOT EXISTS stock_restored_at TIMESTAMPTZ;

ALTER TABLE public.products
    ADD COLUMN IF NOT EXISTS archived_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS archived_by UUID REFERENCES public.profiles(id),
    ADD COLUMN IF NOT EXISTS archive_reason TEXT;

CREATE INDEX IF NOT EXISTS orders_active_created_idx
    ON public.orders (created_at DESC)
    WHERE archived_at IS NULL;

CREATE INDEX IF NOT EXISTS orders_archived_at_idx
    ON public.orders (archived_at DESC)
    WHERE archived_at IS NOT NULL;

CREATE INDEX IF NOT EXISTS products_active_category_idx
    ON public.products (category, id)
    WHERE archived_at IS NULL;

CREATE INDEX IF NOT EXISTS products_archived_at_idx
    ON public.products (archived_at DESC)
    WHERE archived_at IS NOT NULL;

CREATE TABLE IF NOT EXISTS public.stock_movements (
    id BIGSERIAL PRIMARY KEY,
    product_id INTEGER NOT NULL REFERENCES public.products(id) ON DELETE RESTRICT,
    delta INTEGER NOT NULL CHECK (delta <> 0),
    reason TEXT NOT NULL CHECK (reason IN ('checkout', 'cancel', 'admin_manual')),
    order_id UUID REFERENCES public.orders(id),
    actor_id UUID REFERENCES public.profiles(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS stock_movements_product_created_idx
    ON public.stock_movements (product_id, created_at DESC);

CREATE INDEX IF NOT EXISTS stock_movements_order_idx
    ON public.stock_movements (order_id)
    WHERE order_id IS NOT NULL;

ALTER TABLE public.stock_movements ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
    IF to_regprocedure('app_private.is_admin()') IS NOT NULL THEN
        DROP POLICY IF EXISTS "Admins can view stock movements" ON public.stock_movements;
        CREATE POLICY "Admins can view stock movements"
        ON public.stock_movements
        FOR SELECT
        USING ((select app_private.is_admin()));
    END IF;
END;
$$;

-- SQLx runs migration files forward only and does not split rollback sections.
-- Keep rollback statements out of this file so archived orders and stock ledgers stay durable.
