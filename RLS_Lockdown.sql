-- สคริปต์สำหรับจัดการ Role Level Security (RLS) เพื่อไม่ให้ Frontend ยิง CRUD มาตรงๆ ให้ใช้ Service Roll ฝั่ง Backend จัดการเท่านั้น
-- ให้คุณเปิดรันคำสั่ง SQL นี้ในกล่อง SQL Editor บน Dashboard ของ Supabase:

-- จัดการล็อคการเข้าถึง Products
ALTER TABLE products ENABLE ROW LEVEL SECURITY;

-- 1. ผู้ใช้งานทั่วไป และ Admin (ผ่าน Frontend) สามารถดูข้อมูล (Select) สินค้าได้
DROP POLICY IF EXISTS "Allow public read-only access to products" ON products;

CREATE POLICY "Allow public read-only access to products" ON products FOR
SELECT USING (true);

-- 2. ปิดกั้นไม่ให้ใครหน้าไหน (Anon / Authenticated) ไปสั่ง Insert/Update/Delete รูปแบบตรงๆ
-- โดยอนุญาตให้เฉพาะ "service_role" (ซึ่ง Backend Rust เราใช้ยิง) มีสิทธิ์เปลี่ยนข้อมูลได้
-- * คุณอาจต้อง Drop policy เก่าๆ ที่ให้อนุญาตแก้ไขข้อมูลก่อน *
-- DROP POLICY IF EXISTS "Enable insert for authenticated users only" ON products;
-- DROP POLICY IF EXISTS "Enable update for users based on email" ON products;
-- DROP POLICY IF EXISTS "Enable delete for users based on email" ON products;

DROP POLICY IF EXISTS "Allow service_role full access to products" ON products;

CREATE POLICY "Allow service_role full access to products" 
ON products 
USING (auth.jwt()->>'role' = 'service_role' OR current_setting('request.jwt.claims', true)::json->>'role' = 'service_role' OR current_user = 'postgres');
-- (หมายเหตุ: ถ้า Backend ไม่ได้ใช้ Service_key แต่ต่อ DB ตรงด้วย Connection String ถือเป็นการทำงานด้วยระดับ Database Role ซึ่งมองเป็น postgres หรือ Role สูงสุด มักจะบายพาส RLS อยู่แล้ว)

-- จัดการล็อคการเข้าถึง Orders
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;

-- 1. ลูกค้า (คนที่ล็อกอิน) สามารถดูออเดอร์ (Select) หรืออัปเดตของตัวเองได้ (ส่วนมากทำผ่าน Backend แต่กันไว้)
-- CREATE POLICY "Users can view their own orders"
-- ON orders FOR SELECT USING (auth.uid() = user_id);

-- ให้เฉพาะ Service Role (Backend) เพิ่ม ลบ และอัปเดตออเดอร์ได้เหมือนกับบน Products
DROP POLICY IF EXISTS "Allow service_role full access to orders" ON orders;

CREATE POLICY "Allow service_role full access to orders" 
ON orders 
USING (auth.jwt()->>'role' = 'service_role' OR current_setting('request.jwt.claims', true)::json->>'role' = 'service_role' OR current_user = 'postgres');

-- ข้อแนะนำเพิ่มเติม: เนื่องจากสถาปัตยกรรมของคุณเป็นการให้ Next.js (Frontend) call Axum (Backend)
-- และ Backend ก็ไป query กับฐานข้อมูล (PGPool) ด้วย Connection URL ของ PostgreSQL ตรงๆ
-- ตัว PGPool มักจะทำหน้าที่เสมือน Superuser ในการ Execute SQL (Bypass RLS) ดังนั้น Policy ด้านบนนี้เพื่อใช้บล็อค Supabase JS Token (anon_key) จาก Frontend เท่านั้น