# Release Checklist: Siwabeetle Shop v1.0.0

ใช้ checklist นี้ก่อน merge เข้า `main`, สร้าง tag, และเปิดร้านจริงบน production

## 1. Security Final Check

- [ ] Supabase Security Advisor ไม่มี Critical warning
- [ ] Supabase leaked password protection เปิดแล้ว
- [ ] RLS เปิดครบทุก public table ที่เกี่ยวข้อง
- [ ] Service role key อยู่ backend เท่านั้น
- [ ] Admin endpoint ทุกเส้นทางผ่าน `verify_admin`
- [ ] Sensitive admin action ต้องผ่าน 2FA
- [ ] หน้า `/admin`, `/profile`, `/payment`, `/wishlist` ไม่ถูก index
- [ ] Browser console ไม่มี error แดงจริงจังใน flow หลัก
- [ ] Network ไม่มี CORS error บน production domain และ Vercel preview ของโปรเจกต์

## 2. Production Env Check

### Vercel

- [ ] `NEXT_PUBLIC_API_URL`
- [ ] `NEXT_PUBLIC_SITE_URL`
- [ ] `NEXT_PUBLIC_SUPABASE_URL`
- [ ] `NEXT_PUBLIC_SUPABASE_ANON_KEY`

### Render

- [ ] `APP_ENV=production`
- [ ] `DATABASE_URL`
- [ ] `SUPABASE_URL`
- [ ] `SUPABASE_SERVICE_KEY`
- [ ] `SUPABASE_JWT_SECRET`
- [ ] `ALLOWED_ORIGINS`
- [ ] `PROMPTPAY_PHONE`
- [ ] `TOTP_ENCRYPTION_KEY`
- [ ] `REDIS_URL` ถ้าใช้ Redis

## 3. SEO / Public Check

- [ ] `/robots.txt` เปิดได้
- [ ] `/sitemap.xml` เปิดได้
- [ ] หน้า product มี title/description/canonical URL
- [ ] หน้า product มี Open Graph metadata
- [ ] แชร์ลิงก์แล้ว preview ถูก
- [ ] Google Search Console พร้อม submit sitemap

## 4. Backup & Recovery

- [ ] เช็ค Supabase backup policy
- [ ] Migrations อยู่ครบใน `backend/migrations`
- [ ] รู้วิธี rollback Vercel deployment
- [ ] รู้วิธี rollback Render deployment
- [ ] เก็บ production env สำคัญไว้อย่างปลอดภัย
- [ ] ไม่ commit secret หรือ service role key ลง repo

## 5. Final Verify Commands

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
npm run test:e2e
```

## 6. Production Smoke Test

Public:

- [ ] เปิดหน้าแรกแล้วโหลดสินค้าได้
- [ ] เปิดหน้ารายละเอียดสินค้าได้
- [ ] ค้นหา/กรองสินค้าได้
- [ ] เพิ่มสินค้าเข้าตะกร้าได้

Auth/User:

- [ ] สมัครสมาชิกได้
- [ ] กดยืนยันอีเมลแล้ว callback เข้าระบบได้
- [ ] Login ได้โดยไม่มี raw error เช่น `Email not confirmed`
- [ ] เพิ่ม/แก้ไข/ตั้ง default address ได้
- [ ] Checkout สร้างคำสั่งซื้อ + QR PromptPay ได้
- [ ] Upload slip ได้
- [ ] Profile แสดงประวัติคำสั่งซื้อและสลิปได้
- [ ] Tracking แสดงสถานะและเลขพัสดุได้

Admin:

- [ ] เปิด `/admin` แล้วต้องผ่าน 2FA
- [ ] Dashboard analytics โหลดได้
- [ ] เพิ่ม/แก้ไข/ลบสินค้าได้
- [ ] ตรวจสลิป approve/reject ได้
- [ ] เพิ่ม tracking number + carrier ได้
- [ ] Mark shipped ได้
- [ ] ลบ order ทดสอบได้
- [ ] Audit log แสดง action สำคัญได้

## 7. Merge / Tag / Release

หลัง verify ผ่านทั้งหมด:

```powershell
git checkout main
git pull
git merge <branch-name>
git tag v1.0.0
git push origin main --tags
```

หลัง deploy:

- [ ] ตรวจ Vercel deployment status เป็น Ready
- [ ] ตรวจ Render logs ไม่มี startup error
- [ ] ทำ Production Smoke Test อีก 1 รอบ
- [ ] สร้าง GitHub Release จาก `RELEASE_NOTES.md`
- [ ] บันทึกว่า release นี้พร้อมเปิดร้านจริง
