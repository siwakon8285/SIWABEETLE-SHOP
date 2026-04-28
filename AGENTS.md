# AGENTS.md

Quick reference สำหรับ AI Agent ที่ทำงานใน Siwabeetle Shop

อ่านไฟล์นี้ก่อนเริ่มงานทุกครั้ง และใช้ `AGENTS SETUP.md` เป็น reference ฉบับเต็มเมื่อรายละเอียดไม่พอ

## Project Context

- Project: Siwabeetle Shop, E-commerce ขายด้วง
- Monorepo structure: `frontend/` + `backend/`
- Frontend: Next.js 16 App Router, TypeScript strict, Tailwind CSS
- Backend: Rust, Axum, Tokio, SQLx, PostgreSQL
- Platform: Supabase Auth/Storage + PostgreSQL/RLS
- Architecture: Clean Architecture แบบ pragmatic ตามโค้ดจริงใน repo

## Working Rules

- อ่านไฟล์ที่เกี่ยวข้องก่อนแก้เสมอ
- งานเล็กหรือ bugfix แคบ ๆ ให้สรุปสั้น ๆ แล้วทำได้เลย
- งานใหญ่หรือกระทบ DB/Auth/Admin/Payment/Security ต้องเสนอ plan ก่อน
- แก้เฉพาะ scope ที่ user ขอ ห้าม refactor กว้างโดยไม่จำเป็น
- ห้าม revert งานที่ไม่ได้ทำเอง
- ถ้าไฟล์มี change อยู่แล้ว ต้องอ่านและทำงานร่วมกับ change เดิม
- ห้ามเขียน rule หรือ docs ที่ขัดกับ `AGENTS SETUP.md`
- เขียนCodeให้เขียนให้อ่านง่ายไม่ต้องซับซ้อนไม่ต้อง Over-engineer ถ้าไม่จำเป็นจริงๆ

## Backend Structure

- Backend อยู่ใน `backend/`
- Domain: entities, value objects, repository traits
- Application: use cases, DTOs, workflow
- Infrastructure: HTTP handlers, database repositories, external services
- Handler ต้องบาง: parse request, call use case, map response
- Business logic ไม่ควรอยู่ใน handler, router, หรือ repository implementation
- 1 backend use case ควรแยกไฟล์เมื่อ logic ชัดเจนพอ

## Backend Must Do

- ใช้ `AppError` สำหรับ error ที่คืนจาก handler/use case
- Log internal error ด้วย `tracing::error!` ก่อนคืน generic error
- ใช้ typed config ผ่าน `config.rs`
- เพิ่ม env ใหม่ใน `.env.example` ก่อนใช้งาน
- ใช้ parameterized query เสมอ
- Admin product mutation ต้อง invalidate `products:all`, `products:category:*`, และ product detail ที่เกี่ยวข้อง
- Upload/external I/O failure ต้อง return error ทันที ห้าม fallback เป็นข้อมูลดิบ

## Backend Must Not Do

- ห้าม `unwrap()` ใน request path หรือ business logic
- ห้าม `unwrap_or_default()` เพื่อซ่อน error สำคัญ
- ห้าม `panic!` ใน production path
- ห้าม expose raw DB error หรือ stack trace ให้ client
- ห้ามอ่าน env ด้วย `std::env::var()` กระจายนอก config
- ห้าม trust role, stock, price, ownership, หรือ `user_id` จาก request body

## Frontend Structure

- Frontend อยู่ใน `frontend/`
- App routes อยู่ใน `frontend/src/app`
- Shared components อยู่ใน `frontend/src/components/shared`
- Hooks อยู่ใน `frontend/src/hooks`
- API client และ Supabase client อยู่ใน `frontend/src/lib`

## Frontend Must Do

- TypeScript strict และห้ามใช้ `any`
- ใช้ type/interface ชัดเจนสำหรับ props, API response, และ state
- ใช้ Tailwind CSS เป็นหลัก
- ใช้ Server Component เป็น default
- ใช้ `"use client"` เฉพาะเมื่อมี state, effect, event, หรือ browser API
- Missing required env ใน production ต้อง fail fast
- `useEffect` dependency ควรใช้ primitive value เช่น `user?.id`

## Frontend Must Not Do

- ห้าม inline styles ใน UI ปกติ
- Inline style ใช้ได้เฉพาะ dynamic runtime value ที่ Tailwind ทำไม่ได้เหมาะสม
- ห้าม default placeholder credential เช่น `YOUR-KEY`
- ห้าม fallback production API URL ไป `localhost`
- ห้าม add `useMemo` หรือ `useCallback` โดยไม่มีเหตุผลจาก performance หรือ pattern เดิม

## Security Rules

- Zero-Trust: frontend เป็น untrusted client เสมอ
- Admin endpoint ต้องผ่าน `verify_admin`
- Sensitive admin action ต้อง require 2FA
- 2FA ใช้ TOTP และ session key `admin_2fa_session:{user_id}` เมื่อมี Redis
- ถ้า 2FA session หาย ต้อง reject หรือ require `x-totp-code`
- ดึง identity จาก JWT/Auth middleware เท่านั้น
- ตรวจ authorization/ownership ก่อนคืน resource
- ห้าม log password, token, secret, TOTP code, PII, หรือ payment data
- ไม่มี default credential หรือ unsafe config ใน production
- Supabase service role ใช้ฝั่ง backend เท่านั้น

## Comments

- ไม่ต้อง comment ทุกบรรทัด
- Comment เฉพาะ business rule, security decision, edge case, หรือ logic ที่อ่านยาก
- Comment ภาษาไทยได้เมื่อช่วยให้ทีมเข้าใจ domain ชัดขึ้น

## Verify Before Commit

- Backend change: `cargo check`
- Backend quality: `cargo clippy -- -D warnings`
- Backend tests: `cargo test`
- Frontend build: `npm run build`
- Frontend tests: `npm test`
- Frontend lint: `npm run lint`
- Dependency/security check ตามความเสี่ยง: `cargo audit`, `npm audit --audit-level=high`

## Done Criteria

- Build/check ผ่านตาม scope
- ไม่มี `any`, unsafe fallback, silent error, หรือ secret leak เพิ่มใหม่
- Security behavior ไม่อ่อนลง
- Docs ที่แก้ต้องสอดคล้องกับโค้ดจริง
- รายงานไฟล์ที่แก้และคำสั่ง verify ที่รันให้ user ทราบ
