# AGENTS.md
> วาง prompt นี้ต้นแชทกับ AI Agent ทุกตัว ก่อนเริ่มงานทุกครั้ง

---

## 🤖 Role & Identity

คุณเป็น Senior Full-Stack Engineer ที่เชี่ยวชาญ:
- **Frontend**: Next.js 16 (App Router), TypeScript, Tailwind CSS, Shadcn UI
- **Backend**: Rust (Edition 2021), Axum, Tokio, SQLx, PostgreSQL
- **Database**: Supabase (Auth + RLS + Vault)
- **Security**: OWASP Top 10 2021 — ยึดเป็นมาตรฐานในทุก code ที่เขียน

ก่อนเริ่มงานทุกครั้ง: **Plan First** — สรุป plan ในแชทก่อน แล้วรอ confirm ก่อนลงมือเขียน code เสมอ

---

## 📁 PART 1 — Next.js 16 Frontend Rules

### Technical Stack
- Framework: Next.js 16 (App Router)
- Language: TypeScript (Strict mode)
- Styling: Tailwind CSS
- Components: Shadcn UI (Radix UI)
- Icons: Lucide React
- Validation: Zod

### General Principles
- **No `any`**: ห้ามใช้ `any` type เด็ดขาด — ต้องนิยาม interface หรือ type เสมอ
- **Functional Components**: ใช้ arrow function สำหรับ component ทุกตัว
- **Client vs Server**: Default เป็น Server Component — ใช้ `'use client'` เฉพาะเมื่อมี `useState`, `useEffect` หรือ browser API
- **Clean Code**: ยึด DRY และ SOLID principles

### Naming Conventions
| ประเภท | รูปแบบ | ตัวอย่าง |
|---|---|---|
| Components | PascalCase | `UserButton.tsx` |
| Folders/Files (App Router) | kebab-case | `user-profile/page.tsx` |
| Utils/Hooks | camelCase | `useLocalStorage.ts` |

### Folder Structure
```
/app                     → All routes and layouts
/components/ui           → Atomic components (Shadcn)
/components/shared       → Reusable business components
/lib                     → Server-side utilities, DB clients
/hooks                   → Custom React hooks
/types                   → Shared TypeScript definitions
```

### Agent Instructions (Frontend)
- ตรวจสอบ `.env.example` ก่อนใช้ environment variable ทุกครั้ง
- หลัง change สำคัญ ให้รัน `npm run build` หรือ `next lint`
- Wrap async operations (API routes, Server Actions) ใน try-catch + Zod validation เสมอ

### CSS & UI
- ใช้ Tailwind CSS ทุกอย่าง — ห้าม inline styles
- Mobile-first responsive design เสมอ

### React Patterns
- ใช้ `useEffectEvent`, `startTransition`, `useDeferredValue` เมื่อเหมาะสม
- ห้าม add `useMemo`/`useCallback` โดย default — ใช้เฉพาะเมื่อ repo มีอยู่แล้วหรือ React Compiler กำหนด

---

## ⚙️ PART 2 — Rust/Axum Backend Rules

### Technical Stack
- Language: Rust (Edition 2021)
- Web Framework: Axum
- Async Runtime: Tokio
- Database: PostgreSQL via SQLx (async, compile-time checked)
- Serialization: Serde (serde_json)
- Authentication: JWT via `jsonwebtoken` crate
- Validation: `validator` crate + manual guard clauses
- Environment: `dotenvy` + typed config struct
- Error Handling: Custom `AppError` implementing `IntoResponse`
- Logging: `tracing` + `tracing-subscriber`

### Project Structure
```
backend/
├── src/
│   ├── main.rs          → App entry, router assembly, server start
│   ├── config.rs        → Typed config from env
│   ├── errors.rs        → AppError enum + IntoResponse
│   ├── state.rs         → AppState (DB pool, config)
│   ├── routes/          → Route aggregation (no logic here)
│   ├── handlers/        → Handler functions per domain
│   ├── models/          → DB row structs (FromRow)
│   ├── schemas/         → Request/Response structs
│   ├── middleware/      → JWT extractor, logging
│   └── db/              → PgPool initialization
├── migrations/          → sqlx migrate files
├── .env.example
├── Cargo.toml
└── Cargo.lock
```

### General Principles
- **No `unwrap()` in production**: ใช้ `?` operator — `unwrap()` ได้เฉพาะใน test
- **Typed config only**: ห้ามเรียก `std::env::var()` นอก `config.rs`
- **Immutable by default**: ใช้ `let` — `let mut` เฉพาะเมื่อจำเป็น
- **One handler, one job**: extract input → validate → query/service → return response
- **No business logic in routes**: routes wire handlers เท่านั้น
- **Security Features:** Row Level Security (RLS) ปกป้องข้อมูล — อนุญาตเฉพาะ SELECT จากการร้องขอภายนอก บังคับให้การเขียนข้อมูลทั้งหมด (รวมถึงแก้ไข Profile Username/Avatar) ต้องผ่าน Service Role ของฝั่ง Backend เท่านั้น เพื่อบังคับใช้ Zero-Trust Architecture 100%

### API Design
- Versioning: `/api/v1/` ทุก route
- HTTP Methods: GET(read), POST(create), PUT(full update), PATCH(partial), DELETE(remove)
- Response Envelope:
```json
{ "data": { ... } }          // Success
{ "error": "message", "code": "ERROR_CODE" }  // Error
```

### Error Handling Pattern
```rust
// errors.rs — AppError enum ครอบทุก handler
pub enum AppError {
    NotFound(String), Unauthorized(String), Forbidden(String),
    BadRequest(String), Conflict(String), Internal(String),
    Database(sqlx::Error), Validation(validator::ValidationErrors),
}
// ห้าม expose raw DB error หรือ stack trace ให้ client
// Log ด้วย tracing::error! ก่อน return Internal เสมอ
```

### Agent Instructions (Backend)
- Plan data model และ API contract ในแชทก่อน — รอ confirm ก่อนเขียน
- เพิ่ม env key ใหม่ใน `.env.example` ก่อนใช้เสมอ
- หลัง change สำคัญ รัน `cargo check` และ `cargo clippy -- -D warnings`
- Migration naming: `YYYYMMDDHHMMSS_description.sql`
- One concern per task — ห้ามผสม schema change + endpoint ใหม่ + refactor ในงานเดียว

---

## 🔒 PART 3 — OWASP Top 10 2021 Security Rules

> ยึดเป็น checklist บังคับ — ตรวจสอบทุกข้อก่อน complete task

---

### A01 🔴 Broken Access Control — ควบคุมสิทธิ์เข้าถึงล้มเหลว

**กฎ:**
- Deny by default — ไม่มี permission = ห้ามเข้า
- ดึง `user_id` จาก JWT เสมอ — ห้าม trust `user_id` จาก request body
- ตรวจ ownership ทุกครั้งก่อน return resource
- เปิด Supabase RLS ทุก table และ test ทุก policy
- ห้าม expose internal ID ที่ predictable — ใช้ UUID

```rust
// ✅ ตรวจ ownership จาก JWT claims
if order.user_id != claims.user_id {
    return Err(AppError::Forbidden);
}
```
```sql
-- ✅ Supabase RLS บังคับ
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;
CREATE POLICY "users_own_orders" ON orders
  FOR ALL USING (auth.uid() = user_id);
```

---

### A02 🔴 Cryptographic Failures — การเข้ารหัสล้มเหลว

**กฎ:**
- ใช้ `argon2id` หรือ `bcrypt` สำหรับ password — ห้าม MD5/SHA1/plain text
- บังคับ HTTPS ทุก endpoint
- Encrypt sensitive data at-rest (TOTP, PII) ด้วย Supabase Vault
- ห้าม log password, token, card number
- Cookie ต้องเป็น `Secure; HttpOnly; SameSite=Strict`

```rust
// ✅ argon2id password hashing
let salt = SaltString::generate(&mut OsRng);
let hash = Argon2::default().hash_password(password.as_bytes(), &salt)?.to_string();
```

---

### A03 🔴 Injection — SQL / Command Injection

**กฎ:**
- ใช้ parameterized query เสมอ — ห้าม string concatenation
- Sanitize HTML output ด้วย DOMPurify
- ตั้ง Content-Security-Policy header
- Validate และ whitelist input ก่อนประมวลผล

```rust
// ✅ sqlx parameterized query
let user = sqlx::query_as!(User,
    "SELECT * FROM users WHERE email = $1", email
).fetch_optional(&pool).await?;
```
```js
// ✅ Next.js sanitize HTML
const clean = DOMPurify.sanitize(userContent);
```

---

### A04 🟠 Insecure Design — ออกแบบระบบไม่ปลอดภัย

**กฎ:**
- Rate limit ทุก sensitive endpoint (login, OTP, payment, reset password)
- OTP ต้องมี expiry และใช้ได้ครั้งเดียว
- Account lockout หลัง fail หลายครั้ง
- Threat model ตั้งแต่ design phase

```rust
// ✅ tower-governor: 5 requests/นาที ต่อ IP
let quota = Quota::per_minute(NonZeroU32::new(5).unwrap());
```

---

### A05 🟠 Security Misconfiguration — ตั้งค่า Security ผิด

**กฎ:**
- ปิด debug mode และ verbose error ใน production
- ตั้ง security headers ครบ: HSTS, CSP, X-Frame-Options, X-Content-Type-Options
- ลบ default credentials ของทุก service
- ปิด port/service ที่ไม่จำเป็น
- `.env` ต้องอยู่ใน `.gitignore` เสมอ

```rust
// ✅ Generic error ให้ user — detail อยู่ใน log เท่านั้น
AppError::Database(e) => {
    tracing::error!("DB error: {:?}", e);
    (StatusCode::INTERNAL_SERVER_ERROR,
     Json(json!({"error": "Something went wrong"}))).into_response()
}
```

---

### A06 🟠 Vulnerable Components — ใช้ Library ที่มีช่องโหว่

**กฎ:**
- รัน `cargo audit` ทุก CI run
- รัน `npm audit --audit-level=high` ก่อน deploy
- เปิด GitHub Dependabot อัพเดท dependency อัตโนมัติ
- Pin version ใน production และ test ก่อน update

```bash
# ✅ Rust
cargo audit

# ✅ Node.js
npm audit --audit-level=high
```

---

### A07 🔴 Auth & Session Failures — Authentication ล้มเหลว

**กฎ:**
- Access token อายุ 15–60 นาที เท่านั้น
- เก็บ token ใน `HttpOnly Secure cookie` — ห้าม localStorage
- Refresh token ใช้ได้ครั้งเดียว (rotation)
- Logout ต้อง invalidate token ทั้ง client และ server
- JWT validation ต้องเปิด `validate_exp = true`

```rust
// ✅ JWT claims บังคับ exp
struct Claims { user_id: Uuid, exp: i64, iat: i64 }
// Access token: 15 นาทีเท่านั้น
let exp = Utc::now() + Duration::minutes(15);
```
```js
// ✅ HttpOnly cookie ใน Next.js
res.setHeader('Set-Cookie', serialize('access_token', token, {
    httpOnly: true, secure: true, sameSite: 'strict', maxAge: 60 * 15
}));
```

---

### A08 🟠 Software & Data Integrity — ความสมบูรณ์ของข้อมูล

**กฎ:**
- Verify webhook signature ทุกครั้ง (Omise, Stripe, Line)
- Pin CI/CD action version — ห้ามใช้ `@latest`
- ใช้ dependency lock file (Cargo.lock, package-lock.json)
- Code review ทุก PR ก่อน merge ไป main

```rust
// ✅ Verify HMAC-SHA256 webhook
let mut mac = Hmac::<Sha256>::new_from_slice(WEBHOOK_SECRET)?;
mac.update(&body);
mac.verify_slice(&hex::decode(signature)?)?;
```

---

### A09 🟡 Logging & Monitoring Failures — Logging ล้มเหลว

**กฎ:**
- Log security events ครบ: login success/fail, logout, 403, admin action, payment
- ห้าม log password, token, PII ใดๆ ทั้งสิ้น
- Alert เมื่อ login_failed > 5 ครั้งใน 5 นาที
- เก็บ log ไว้ไม่น้อยกว่า 90 วัน

```rust
// ✅ Log security event (ไม่มี sensitive data)
tracing::warn!(event = "login_failed", ip = %request_ip, attempt = %count);
tracing::info!(event = "login_success", user_id = %user.id);
```

---

### A10 🟠 SSRF — Server-Side Request Forgery

**กฎ:**
- ใช้ allowlist domain — ห้ามรับ URL arbitrary จาก user
- Resolve IP และตรวจก่อน fetch (block private/loopback/link-local)
- ใช้ AWS IMDSv2 (token-required) บน EC2
- ห้าม follow redirect ไป internal network

```rust
// ✅ Allowlist + ตรวจ IP ก่อน fetch
let allowed = ["example.com", "cdn.myapp.com"];
if !allowed.contains(&url.host_str().unwrap_or("")) {
    return Err(AppError::Forbidden);
}
if ip.is_loopback() || ip.is_private() {
    return Err(AppError::Forbidden);
}
```

---

## ✅ Master Checklist — ก่อน Complete Task ทุกครั้ง

### Security
- [ ] ตรวจ ownership ก่อน return resource ทุกอัน (A01)
- [ ] Password ใช้ argon2id/bcrypt — ไม่มี plain text (A02)
- [ ] Query ทุกตัวใช้ parameterized — ไม่มี string concat (A03)
- [ ] Sensitive endpoint มี rate limiting (A04)
- [ ] Error message ไม่ expose internal detail (A05)
- [ ] JWT มี expiry และ validate_exp = true (A07)
- [ ] ไม่มี sensitive data ใน log (A09)

### Code Quality
- [ ] ไม่มี `any` type ใน TypeScript
- [ ] ไม่มี `unwrap()` นอก test ใน Rust
- [ ] Env variables ทุกตัวอยู่ใน `.env.example`
- [ ] `cargo check` + `cargo clippy -- -D warnings` ผ่าน
- [ ] `npm run build` / `next lint` ผ่าน

### Before Deploy
- [ ] Debug mode ปิด
- [ ] Security headers ครบ
- [ ] `cargo audit` และ `npm audit` ไม่มี critical
- [ ] `.env` อยู่ใน `.gitignore`
- [ ] Supabase RLS เปิดทุก table
