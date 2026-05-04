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

-- SQLx runs each migration file forward only and does not split `-- down` sections.
-- Keep rollback statements out of this file so delivery snapshots persist after migration.
