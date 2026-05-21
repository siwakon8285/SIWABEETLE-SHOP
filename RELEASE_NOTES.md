# Siwabeetle Shop v1.0.0

Release แรกที่พร้อมใช้งาน production สำหรับร้าน Siwabeetle Shop

## Highlights

- Public shop สำหรับดูสินค้า ค้นหา กรองสินค้า และดูรายละเอียดสินค้า
- Customer account พร้อมสมัครสมาชิก, ยืนยันอีเมล, login, profile และ wishlist
- Address book สำหรับจัดการที่อยู่จัดส่งและตั้ง default address
- Checkout flow พร้อม PromptPay QR และ idempotency guard กันกดซ้ำ
- Upload slip โอนเงิน พร้อม signed URL สำหรับดูสลิปอย่างปลอดภัย
- Admin dashboard แยก `/admin` พร้อม 2FA gate
- Admin product management พร้อม inventory workflow และ cache invalidation
- Admin order management พร้อมตรวจสลิป, reject reason modal, tracking number และ carrier whitelist
- Customer tracking timeline พร้อมสถานะคำสั่งซื้อและลิงก์เช็คพัสดุ
- Notification center สำหรับ user/admin updates
- Admin audit log viewer สำหรับ security visibility
- Analytics/reporting สำหรับ revenue, order status, top products และ low stock
- SEO polish: robots.txt, sitemap.xml, canonical URL, Open Graph และ Product JSON-LD

## Security

- Supabase RLS hardening สำหรับ public tables
- Service role key ใช้เฉพาะ backend
- Admin endpoint ผ่าน `verify_admin`
- Sensitive admin action ต้องมี 2FA
- TOTP secret ใช้ encrypted storage
- Frontend production env fail-fast เมื่อ missing required env
- Private routes ไม่ถูก index ผ่าน robots policy
- Upload/storage flow ใช้ backend-controlled signed URL

## Reliability

- Checkout ใช้ idempotency key ลดปัญหากดสั่งซื้อซ้ำ
- Stock decrement อยู่ใน transaction และมี optimistic stock guard
- Product/order cache invalidation หลัง mutation สำคัญ
- Redis optional: ระบบยังทำงานได้เมื่อไม่มี Redis
- E2E coverage ครอบ checkout, auth, payment slip, admin order และ tracking flow

## Production Checklist

ก่อนเปิดร้านจริงให้ตรวจ `RELEASE_CHECKLIST.md` และ `PRODUCTION.md`

Minimum required checks:

- Backend verify commands ผ่าน
- Frontend verify commands ผ่าน
- Supabase Security Advisor ไม่มี Critical
- Production env ครบทั้ง Vercel และ Render
- Production smoke test ผ่าน
- `/robots.txt` และ `/sitemap.xml` เปิดได้
- Google Search Console พร้อม submit sitemap

## Known Accepted Risks

- `cargo audit` ยังมี RustSec advisory ที่ถูก ignore แล้วตาม project policy:
  - `RUSTSEC-2023-0071`
  - `RUSTSEC-2025-0134`
- Admin notification read state เป็น shared admin notification model เหมาะกับร้านที่มี admin คนเดียว
- Order delete ยังเป็น hard delete ตาม workflow ปัจจุบัน หากต้องการเก็บประวัติระยะยาวควรเปลี่ยนเป็น soft delete ใน release ถัดไป

