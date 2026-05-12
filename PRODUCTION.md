# Production Readiness Runbook

คู่มือนี้ใช้ก่อน deploy และหลัง deploy Siwabeetle Shop ไป production จริง

## 1. Environment Checklist

### Backend (Render)

Required:

- `DATABASE_URL`
- `APP_ENV=production`
- `SUPABASE_URL`
- `SUPABASE_JWT_SECRET`
- `SUPABASE_SERVICE_KEY`
- `PROMPTPAY_PHONE`
- `TOTP_ENCRYPTION_KEY`
- `ALLOWED_ORIGINS`

Recommended:

- `REDIS_URL`
- `HOST=0.0.0.0`
- `PORT` ตาม platform กำหนด

ตั้ง `APP_ENV=production` บน production runtime เพื่อให้ backend fail-fast แม้มีการรัน binary ผิดโหมด debug โดยไม่ตั้งค่า required env.

Production `ALLOWED_ORIGINS` ต้องมี domain จริงของ Vercel เช่น:

```text
https://siwabeetle-shop.vercel.app
```

Backend รองรับ Vercel preview URL ของโปรเจกต์ผ่าน pattern:

```text
https://siwabeetle-shop-*-siwakon8285s-projects.vercel.app
```

ห้ามใช้ wildcard `*` ในค่า `ALLOWED_ORIGINS`

### Frontend (Vercel)

Required:

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `NEXT_PUBLIC_API_URL`
- `NEXT_PUBLIC_SITE_URL`

Production `NEXT_PUBLIC_API_URL` ต้องเป็น Backend production URL เช่น Render URL ห้ามเป็น `localhost`

Production `NEXT_PUBLIC_SITE_URL` ต้องเป็น canonical domain ของเว็บ เช่น:

```text
https://siwabeetle-shop.vercel.app
```

ต้องตั้งค่านี้ใน Vercel Dashboard ด้วย เพื่อให้ Open Graph, canonical URL, sitemap และ robots.txt ออก URL ถูกต้อง

## 2. Supabase Checklist

- Apply migrations ครบทุกไฟล์ใน `backend/migrations`
- ตารางหลักเปิด RLS ตาม Phase 8 hardening
- `public._sqlx_migrations` ไม่เปิด public access
- `stock_notifications` ไม่มี permissive `USING (true)` policy
- Function `public.handle_new_user()` และ `public.update_updated_at()` ตั้ง `search_path`
- Revoke execute ของ `public.handle_new_user()` จาก `PUBLIC`, `anon`, `authenticated`
- เปิด leaked password protection ใน Supabase Dashboard
- Storage buckets:
  - `product-images` สำหรับรูปสินค้า
  - `payment-slips` สำหรับสลิปโอนเงิน
- Service role key ใช้เฉพาะ backend เท่านั้น

## 3. Deploy Order

1. Apply Supabase migrations
2. Deploy backend
3. ตรวจ `GET /health` ของ backend ต้องได้ `OK`
4. Deploy frontend
5. ตรวจ Vercel Environment Variables ครบ
6. เปิดหน้า production domain และทำ smoke test ด้านล่าง

## 4. Manual Smoke Test

Public:

- เปิดหน้าแรกแล้วโหลดสินค้าได้
- เปิดหน้ารายละเอียดสินค้าได้
- เปิด `/robots.txt` และ `/sitemap.xml` ได้
- View source หน้าแรกมี WebSite JSON-LD
- View source หน้าสินค้ามี canonical, Open Graph และ Product JSON-LD
- ค้นหาสินค้าได้
- กดเพิ่มสินค้าเข้าตะกร้าได้

User:

- Login ด้วย user ปกติได้
- เปิด `/profile` ได้
- เพิ่ม/แก้ไข/ตั้ง default address ได้
- เพิ่มสินค้าเข้าตะกร้าแล้วไป `/payment` ได้
- สร้างคำสั่งซื้อและ QR PromptPay ได้
- อัปโหลดสลิปแล้วเห็นสถานะ `รอยืนยันการโอน`
- หน้า tracking แสดงสถานะและเลขพัสดุเมื่อ admin อัปเดต

Admin:

- เปิด `/admin` แล้วต้องเจอ 2FA gate
- ใส่ TOTP ถูกต้องแล้วเข้า dashboard ได้
- `GET /api/v1/admin/analytics` ต้องได้ `200`
- หน้า Dashboard แสดง:
  - Revenue metrics
  - Action queue
  - Revenue trend 7 วัน
  - Order status breakdown
  - Top products
  - Low stock products
- Export CSV ได้
- เปิด `/admin/orders` แล้วตรวจสลิปได้
- Approve/reject slip ได้
- เพิ่ม tracking number + carrier และ mark shipped ได้
- เปิด `/admin/settings` แล้วเห็น Audit Log Viewer

Security:

- User ปกติเข้า `/admin` ไม่ได้
- Admin endpoint ไม่มี 2FA ต้องได้ `401`
- Browser console ไม่มี error แดงหลัง login/2FA สำเร็จ
- Network ไม่มี CORS error จาก production domain หรือ Vercel preview domain ของโปรเจกต์

## 5. Verification Commands

Backend:

```powershell
cd backend
cargo check
cargo clippy -- -D warnings
cargo test
cargo audit --ignore RUSTSEC-2023-0071 --ignore RUSTSEC-2025-0134
```

Frontend:

```powershell
cd frontend
npm test
npm run build
npm run lint
npm audit --audit-level=high
```

E2E:

```powershell
cd frontend
npx playwright install chromium
npm run test:e2e
```

CI runner ที่เป็น Linux ต้องติดตั้ง browser dependencies:

```bash
npx playwright install --with-deps chromium
```

## 6. Operational Notes

- Redis เป็น optional: ถ้า Redis ล่ม ระบบยังทำงานได้ แต่ cache/rate-limit distributed state/2FA session จะลดความสามารถลงตาม fallback
- ถ้า Admin ถูกถาม 2FA บ่อยผิดปกติ ให้เช็ค `REDIS_URL` และ backend logs
- ถ้า product stock ดูเก่า ให้เช็ค Redis product cache invalidation หลัง checkout/admin mutation
- ถ้า slip preview ไม่ขึ้น ให้เช็ค `payment-slips` bucket, signed URL helper และ backend service role key
- ถ้า Vercel preview CORS fail ให้เช็คว่า preview URL ตรง pattern `siwabeetle-shop-*-siwakon8285s-projects.vercel.app`
