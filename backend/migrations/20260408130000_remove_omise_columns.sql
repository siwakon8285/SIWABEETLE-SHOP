-- Remove Omise-specific columns from orders table
-- These are no longer needed after switching to self-generated PromptPay QR

-- up
ALTER TABLE orders DROP COLUMN IF EXISTS omise_charge_id;
ALTER TABLE orders DROP COLUMN IF EXISTS omise_qr_image_url;

-- down
-- ALTER TABLE orders ADD COLUMN omise_charge_id TEXT;
-- ALTER TABLE orders ADD COLUMN omise_qr_image_url TEXT;
