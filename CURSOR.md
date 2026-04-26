# Backend Update Summary (2026-04-25)

สรุปงานที่แก้จริงในรอบล่าสุด (ตาม request 3 จุด)

## ✅ งานที่แก้เสร็จแล้ว

### 1) กำจัด `unwrap()` / `expect()` ใน production code
แก้ไฟล์:
- `backend/src/config.rs`
- `backend/src/main.rs`
- `backend/src/infrastructure/http/middleware/rate_limit.rs`

รายละเอียด:
- `config.rs`: เปลี่ยนการดึง env สำคัญเป็น error path ชัดเจน (panic message ชัดเจน) แทน `.expect(...)`
- `main.rs`: แยกเป็น `run() -> Result<(), Box<dyn Error>>` และใช้ `?` / `map_err(...)` แทน `.expect(...)`
- `rate_limit.rs`: เอา `.unwrap()`/`.expect()` ออก และใช้ error handling แบบ explicit พร้อม fallback behavior

ผลตรวจซ้ำหลังแก้:
- ไม่พบ `unwrap(` หรือ `expect(` ใน 3 ไฟล์ที่แก้

### 2) เพิ่ม Security Header: Referrer-Policy
แก้ไฟล์:
- `backend/src/infrastructure/http/routers/mod.rs`  

เพิ่ม header:
- `Referrer-Policy: strict-origin-when-cross-origin`

### 3) เพิ่ม CI checks
แก้ไฟล์:
- `.github/workflows/ci.yml`

เพิ่มใน workflow:
- Backend job: `cargo clippy -- -D warnings`
- Frontend job: `npm audit --audit-level=high`

หมายเหตุ:
- **ไม่ได้เพิ่ม** `npm run lint` ตามข้อกำหนดที่แจ้งไว้ (Next 16 ยังมีปัญหา)

## ✅ Verification Results

คำสั่งที่รันและผ่านทั้งหมด:
- `cargo check`
- `cargo clippy -- -D warnings`
- `npm run build`

## 🔧 อัปเดตเพิ่มเติม (หลังปิด 3 จุดหลัก)

- ปรับ `backend/src/application/utils/promptpay_qr.rs` ใน test จาก `unwrap()` เป็น:
  - `expect("CRC tag 6304 must exist in generated payload")`
- รัน `cargo check` ซ้ำหลังแก้ และผ่านเรียบร้อย

## 🔎 ประเด็นที่ยังค้างจาก audit ก่อนหน้า (ยังไม่ได้แก้ในรอบนี้)

- โครงสร้างบางส่วนยังมี business logic หนาใน handler (`backend/src/infrastructure/http/handlers/admin.rs`) ควรย้ายเข้าชั้น use case
- migration บางไฟล์มี `-- down` ที่ยัง rollback ไม่ได้จริง (`backend/migrations/20260408130000_remove_omise_columns.sql`)