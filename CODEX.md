 ✅
Release Stabilization

สิ่งที่ควรทำต่อหลังจบทุก Phase คือ “ตรวจให้มั่นใจก่อนเปิดจริง” ไม่ใช่เพิ่ม feature ใหม่ครับ

Production Smoke Test
ทดสอบ flow จริงบน production:
เปิดหน้าแรก โหลดสินค้า
ดูรายละเอียดสินค้า
สมัคร/ล็อกอิน
เพิ่ม/แก้ไขที่อยู่
เพิ่มสินค้าเข้าตะกร้า
สร้างออเดอร์ + QR
อัปโหลดสลิป
Admin เข้า /admin ผ่าน 2FA
Admin approve/reject สลิป
Admin ใส่ tracking
ลูกค้าเห็นสถานะจัดส่ง
Security Final Check
Supabase Security Advisor ไม่มี Critical
RLS เปิดครบ
Service role key อยู่ backend เท่านั้น
Admin endpoint ต้องติด 2FA
หน้า /admin, /profile, /payment, /wishlist ไม่ถูก index
Browser console ไม่มี error แดงจริงจัง
Production Env Check
Vercel:
NEXT_PUBLIC_API_URL
NEXT_PUBLIC_SITE_URL
NEXT_PUBLIC_SUPABASE_URL
NEXT_PUBLIC_SUPABASE_ANON_KEY
Render:

APP_ENV=production
DATABASE_URL
SUPABASE_URL
SUPABASE_SERVICE_KEY
SUPABASE_JWT_SECRET
ALLOWED_ORIGINS
PROMPTPAY_PHONE
TOTP_ENCRYPTION_KEY
REDIS_URL ถ้ามี
SEO / Public Check
/robots.txt เปิดได้
/sitemap.xml เปิดได้
หน้า product มี title/description/OG
แชร์ลิงก์แล้ว preview ถูก
Google Search Console พร้อม submit sitemap
Backup & Recovery
เช็ค Supabase backup
Export schema/migrations อยู่ครบ
รู้วิธี rollback Vercel/Render
เก็บ env สำคัญไว้อย่างปลอดภัย
Release Prep
รัน verify ชุดสุดท้าย:
cd backend
cargo check
cargo clippy -- -D warnings
cargo test
cargo audit --ignore RUSTSEC-2023-0071 --ignore RUSTSEC-2025-0134

cd ../frontend
npm test
npm run build
npm run lint
npm audit --audit-level=high
npm run test:e2e
Tag / Merge
merge branch เข้า main
สร้าง tag เช่น v1.0.0
เขียน release note สั้น ๆ
เก็บ checklist ว่าเปิดร้านจริงได้แล้ว
หลังจบชุดนี้ค่อยเข้าสู่ Phase ถัดไปในอนาคต เช่น Marketing, Email automation, หรือ Admin operation tools.