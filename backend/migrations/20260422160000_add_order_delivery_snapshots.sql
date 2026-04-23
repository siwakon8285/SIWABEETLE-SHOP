-- up
ALTER TABLE orders
    ADD COLUMN IF NOT EXISTS snapshot_name TEXT,
    ADD COLUMN IF NOT EXISTS snapshot_phone TEXT,
    ADD COLUMN IF NOT EXISTS snapshot_address TEXT,
    ADD COLUMN IF NOT EXISTS snapshot_note TEXT;

UPDATE orders o
SET
    snapshot_name = d.full_name,
    snapshot_phone = d.phone,
    snapshot_address = d.address,
    snapshot_note = d.note
FROM delivery_info d
WHERE
    o.user_id = d.user_id
    AND (
        o.snapshot_name IS NULL
        OR o.snapshot_phone IS NULL
        OR o.snapshot_address IS NULL
    );

-- down
ALTER TABLE orders
    DROP COLUMN IF EXISTS snapshot_note,
    DROP COLUMN IF EXISTS snapshot_address,
    DROP COLUMN IF EXISTS snapshot_phone,
    DROP COLUMN IF EXISTS snapshot_name;
