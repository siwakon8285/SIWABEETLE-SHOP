ALTER TABLE orders
ADD COLUMN IF NOT EXISTS transfer_slip_url TEXT,
ADD COLUMN IF NOT EXISTS transfer_slip_uploaded_at TIMESTAMPTZ,
ADD COLUMN IF NOT EXISTS payment_rejection_reason TEXT;

CREATE INDEX IF NOT EXISTS idx_orders_transfer_slip_uploaded_at
ON orders (transfer_slip_uploaded_at)
WHERE transfer_slip_url IS NOT NULL;
