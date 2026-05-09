ALTER TABLE public.delivery_info
    ADD COLUMN IF NOT EXISTS label TEXT NOT NULL DEFAULT 'ที่อยู่หลัก',
    ADD COLUMN IF NOT EXISTS is_default BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

UPDATE public.delivery_info
SET is_default = true
WHERE id IN (
    SELECT DISTINCT ON (user_id) id
    FROM public.delivery_info
    ORDER BY user_id, updated_at DESC NULLS LAST, id DESC
);

DO $$
DECLARE
    constraint_name text;
BEGIN
    SELECT conname INTO constraint_name
    FROM pg_constraint
    WHERE conrelid = 'public.delivery_info'::regclass
        AND contype = 'u'
        AND conkey = ARRAY[
            (
                SELECT attnum
                FROM pg_attribute
                WHERE attrelid = 'public.delivery_info'::regclass
                    AND attname = 'user_id'
            )
        ]::smallint[];

    IF constraint_name IS NOT NULL THEN
        EXECUTE format('ALTER TABLE public.delivery_info DROP CONSTRAINT %I', constraint_name);
    END IF;
END;
$$;

CREATE UNIQUE INDEX IF NOT EXISTS delivery_info_one_default_per_user
    ON public.delivery_info (user_id)
    WHERE is_default;

CREATE INDEX IF NOT EXISTS delivery_info_user_updated_idx
    ON public.delivery_info (user_id, updated_at DESC, id DESC);

ALTER TABLE public.delivery_info ENABLE ROW LEVEL SECURITY;
