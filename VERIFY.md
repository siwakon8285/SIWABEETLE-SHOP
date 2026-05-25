# VERIFY.md

คู่มือ verify สำหรับ Siwabeetle Shop

ใช้ภาษาไทยผสม English เพื่อให้ AI Agent และ developer อ่านเร็ว เลือกคำสั่งตามประเภทงาน ไม่จำเป็นต้องรันทุกอย่างกับทุก task

## Before Any Commit

รันจาก root project ถ้า command ใช้ workspace ได้ หรือเข้า folder ตาม stack ก่อนรัน

```powershell
cargo check
```

```powershell
Set-Location frontend
npm run build
```

ควรทำก่อน commit ทุกครั้งเมื่อมี code change:

- Backend compile ต้องผ่าน
- Frontend production build ต้องผ่าน
- ถ้าเป็น docs-only change ให้ระบุว่าไม่ได้รัน build/test เพราะไม่กระทบ code

## After Backend Changes

รันเมื่อแก้ไฟล์ใน `backend/`

```powershell
cargo check
cargo clippy -- -D warnings
cargo test
```

รัน security/dependency เพิ่มเมื่อแก้ dependency, auth, admin, upload, payment, config, หรือ DB access

```powershell
cargo audit
```

Backend checklist:

- ไม่มี `unwrap()` ใน request path หรือ business logic
- Error สำคัญต้องผ่าน `AppError`
- Internal error ต้อง log ด้วย `tracing::error!`
- Env ใหม่ต้องอยู่ใน `.env.example`
- Admin endpoint ต้องผ่าน `verify_admin`
- Sensitive admin action ต้อง require 2FA

## After Frontend Changes

รันจาก `frontend/`

```powershell
npm test
npm run build
npm run lint
```

Frontend checklist:

- ไม่มี `any`
- ไม่มี inline style ใน UI ปกติ
- ไม่มี unsafe env fallback
- Production API URL ห้าม fallback ไป `localhost`
- SEO URL ต้องใช้ `NEXT_PUBLIC_SITE_URL` เป็น production/custom domain ไม่ใช่ localhost
- Production backend ควรตั้ง `APP_ENV=production`
- Empty/loading/error states ต้องไม่ค้าง
- UI สำคัญควรทดสอบใน browser หลัง build ผ่าน

## Security Verification

PowerShell commands สำหรับ Windows

ตรวจหา unsafe Rust error handling:

```powershell
Select-String -Path "backend/src/**/*.rs" -Pattern "unwrap\\(|unwrap_or_default\\(|panic!\\(" -AllMatches
```

ตรวจหา frontend `any`:

```powershell
Select-String -Path "frontend/src/**/*.ts","frontend/src/**/*.tsx" -Pattern "\\bany\\b" -AllMatches
```

ตรวจหา unsafe env fallback:

```powershell
Select-String -Path "frontend/src/**/*.ts","frontend/src/**/*.tsx" -Pattern "YOUR-|localhost:8080|process\\.env" -AllMatches
```

ตรวจว่า admin handler ใช้ `verify_admin` และ 2FA gate:

```powershell
Select-String -Path "backend/src/infrastructure/http/handlers/admin.rs" -Pattern "verify_admin|require_2fa|x-totp-code|admin_2fa_session"
```

ตรวจ dependency risk:

```powershell
cargo audit
```

```powershell
Set-Location frontend
npm audit --audit-level=high
```

Security checklist:

- 2FA required สำหรับ sensitive admin actions
- `verify_admin` reject non-admin role
- TOTP code ไม่ถูก log
- Service role key ไม่อยู่ frontend
- Upload fail ต้อง return error ไม่เก็บ raw base64/raw URL ลง DB
- Production `NEXT_PUBLIC_API_URL` ห้ามเป็น `localhost`
- Production `NEXT_PUBLIC_SITE_URL` ต้องเป็น canonical domain สำหรับ SEO metadata/sitemap/robots
- Production backend ต้องตั้ง `ALLOWED_ORIGINS` ชัดเจน และห้ามใช้ `*`
- Production backend ควรตั้ง `APP_ENV=production` เพื่อบังคับ fail-fast แม้ deploy ผิดโหมด debug

## Production Readiness

ใช้ก่อน deploy production หรือก่อน merge งานที่กระทบ config/deploy/security

อ่าน checklist เต็มใน `PRODUCTION.md`

Minimum production checks:

- Backend `GET /health` ได้ `OK`
- Backend `GET /ready` returns `200` with `"db": "ok"`; Redis may be `"unavailable"` because it is optional
- Backup/recovery release check should follow `BACKUP_RECOVERY_DRILL.md` with RPO 24h and RTO 2h
- Vercel production domain อยู่ใน `ALLOWED_ORIGINS`
- Vercel preview URL ของโปรเจกต์ไม่มี CORS error
- Supabase RLS/Security Advisor ไม่มี critical warning ที่เกี่ยวกับ public table/function access
- Admin เข้า `/admin` ต้องผ่าน 2FA
- `GET /api/v1/admin/analytics` ได้ `200` หลังผ่าน 2FA
- Checkout สร้าง order + QR ได้
- Upload slip และ admin approve/reject ได้
- Tracking update แสดงฝั่งลูกค้าได้
- `/robots.txt` และ `/sitemap.xml` เปิดได้
- หน้าแรกมี WebSite JSON-LD
- หน้าสินค้า public มี canonical URL, Open Graph และ Product JSON-LD โดยไม่ index หน้า private/admin

## API Testing

Postman steps สำหรับ test 2FA enforcement

เตรียม Environment:

- `base_url` เช่น `http://localhost:8080`
- `user_token` เป็น JWT ของ user ปกติ
- `admin_token` เป็น JWT ของ admin
- `totp_code` เป็น TOTP 6 หลักปัจจุบันของ admin

Test 1: non-admin เข้า admin endpoint ไม่ได้

- Method: `GET`
- URL: `{{base_url}}/api/v1/admin/orders`
- Header: `Authorization: Bearer {{user_token}}`
- Expected: `403 Forbidden`

Test 2: admin ไม่มี 2FA session/code ต้องถูก reject

- Method: `GET`
- URL: `{{base_url}}/api/v1/admin/orders`
- Header: `Authorization: Bearer {{admin_token}}`
- ไม่ต้องใส่ `x-totp-code`
- Expected: `401 Unauthorized` หรือ error ที่สื่อว่า 2FA required/session missing

Test 3: admin verify 2FA สำเร็จ

- Method: `POST`
- URL: `{{base_url}}/api/v1/admin/2fa/check`
- Header: `Authorization: Bearer {{admin_token}}`
- Body JSON:

```json
{ "code": "{{totp_code}}" }
```

- Expected: `200 OK` และ `data: true`

Test 4: sensitive admin endpoint ผ่านหลัง 2FA

- Method: `GET`
- URL: `{{base_url}}/api/v1/admin/orders`
- Header: `Authorization: Bearer {{admin_token}}`
- ถ้า Redis session ยัง valid: Expected `200 OK`
- ถ้าไม่มี Redis session: เพิ่ม Header `x-totp-code: {{totp_code}}` แล้ว Expected `200 OK`

Test 5: invalid TOTP ต้อง fail

- Method: `POST`
- URL: `{{base_url}}/api/v1/admin/2fa/check`
- Header: `Authorization: Bearer {{admin_token}}`
- Body JSON:

```json
{ "code": "000000" }
```

- Expected: `401 Unauthorized`

## Quick Matrix

| Change type | Minimum verification |
| --- | --- |
| Docs only | Read back file, no build required |
| Frontend UI/component/hook | `npm test`, `npm run build`, `npm run lint` |
| Frontend env/API client | `npm run build`, security grep |
| Backend handler/use case | `cargo check`, `cargo clippy -- -D warnings` |
| Backend business rule | `cargo check`, `cargo clippy -- -D warnings`, `cargo test` |
| Auth/Admin/2FA/Upload | Backend checks + Security Verification + API Testing |
| Dependency change | build/check + `cargo audit` or `npm audit --audit-level=high` |

## When Verification Cannot Run

ถ้ารันไม่ได้ ต้องรายงาน:

- Command ที่พยายามรัน
- Error หรือ blocker
- ความเสี่ยงที่ยังเหลือ
- วิธีที่ user ควรตรวจต่อ
