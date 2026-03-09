-- SQL Script สำหรับสร้างตาราง Audit Logs เพื่อบันทึกการกระทำต่างๆ ของ Admin

CREATE TABLE IF NOT EXISTS audit_logs (
    id BIGSERIAL PRIMARY KEY,
    admin_id UUID NOT NULL,
    action TEXT NOT NULL, -- 'create_product', 'update_product', 'delete_product', 'update_order', 'update_stock'
    target_type TEXT NOT NULL, -- 'product', 'order'
    target_id TEXT NOT NULL, -- product id, order id
    details JSONB DEFAULT '{}', -- before/after snapshot
    ip_address TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- สร้าง index ช่วยค้นหาให้เร็วขึ้นเมื่อดู logs
CREATE INDEX IF NOT EXISTS idx_audit_logs_admin ON audit_logs (admin_id);

CREATE INDEX IF NOT EXISTS idx_audit_logs_created ON audit_logs (created_at DESC);

-- ล็อก RLS สำหรับให้เฉพาะ Service Role อ่าน/เขียนได้เท่านั้น (ให้ Backend เท่านั้นที่เข้าถึง)
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow service_role full access to audit_logs" 
ON audit_logs 
USING (auth.jwt()->>'role' = 'service_role' OR current_setting('request.jwt.claims', true)::json->>'role' = 'service_role' OR current_user = 'postgres');