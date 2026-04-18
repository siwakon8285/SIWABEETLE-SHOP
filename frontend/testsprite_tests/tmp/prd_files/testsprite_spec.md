# Siwabeetle Shop — TestSprite E2E Test Specification

**App URL:** http://localhost:3000  
**Last Updated:** 2026-04-18  
**Framework:** Next.js 16 + Rust/Axum Backend  
**Auth Provider:** Supabase Auth

---

## Test Accounts

| Role | Email | Password |
|------|-------|----------|
| Admin | YOUR_ADMIN_EMAIL | YOUR_ADMIN_PASSWORD |
| User | YOUR_USER_EMAIL | YOUR_USER_PASSWORD |

> ⚠️ แทนค่าจริงก่อน upload ไป TestSprite

---

## TC001 — หน้าแรกโหลดสำเร็จ (Guest)

**Type:** E2E  
**Priority:** Critical  
**Flow:** Guest เปิดหน้าแรก

**Steps:**
1. เปิด http://localhost:3000
2. รอให้หน้าโหลดเสร็จ

**Expected:**
- Logo "SIWABEETLES" แสดงอยู่ใน Navbar
- มีการ์ดสินค้าอย่างน้อย 1 ใบ
- ปุ่มตะกร้า (Cart icon) และ Search icon แสดงอยู่ใน Navbar
- ไม่มี Error บน console

---

## TC002 — ค้นหาสินค้าแบบ Real-time

**Type:** E2E  
**Priority:** High  
**Flow:** Guest พิมพ์ค้นหาสินค้า

**Steps:**
1. เปิด http://localhost:3000
2. คลิกที่ Search icon ใน Navbar
3. พิมพ์ชื่อสินค้าที่มีอยู่ในระบบ (เช่น ชื่อด้วง หรือ "อุปกรณ์")
4. รอ Dropdown ผลลัพธ์แสดง

**Expected:**
- Dropdown แสดงรายการสินค้าที่ตรงกับคีย์เวิร์ด
- คลิกที่สินค้าใน Dropdown แล้วหน้าเลื่อนไปหาการ์ดสินค้านั้น
- สินค้าที่ค้นหามี Animation Highlight โดดเด่น

---

## TC003 — Filter สินค้าตามหมวดหมู่

**Type:** E2E  
**Priority:** High  
**Flow:** Guest กรองสินค้าตาม Category

**Steps:**
1. เปิด http://localhost:3000
2. คลิกปุ่ม Category filter (เช่น "ตัวเต็มวัย", "ตัวอ่อน", "อุปกรณ์")

**Expected:**
- หน้าแสดงเฉพาะสินค้าในหมวดที่เลือก
- ปุ่ม Category ที่เลือกมีสถานะ Active (สีต่างจากปุ่มอื่น)

---

## TC004 — เพิ่มสินค้าลงตะกร้า (Guest)

**Type:** E2E  
**Priority:** Critical  
**Flow:** Guest เพิ่มสินค้าลงตะกร้าโดยไม่ต้อง Login

**Steps:**
1. เปิด http://localhost:3000
2. คลิกปุ่ม "เพิ่มลงตะกร้า" หรือ Cart icon บนการ์ดสินค้า
3. ตรวจสอบ CartSidebar

**Expected:**
- CartSidebar Slide-in เปิดออกมา
- สินค้าที่เลือกปรากฏในตะกร้าพร้อมชื่อและราคา
- ตัวเลขยอดรวมคำนวณถูกต้อง
- ไม่มี Popup บังคับ Login

---

## TC005 — เพิ่มสินค้าจากหน้า Product Detail

**Type:** E2E  
**Priority:** Critical  
**Flow:** Guest คลิกสินค้าแล้วเพิ่มลงตะกร้าจากหน้า Detail

**Steps:**
1. เปิด http://localhost:3000
2. คลิกที่การ์ดสินค้าใดก็ได้
3. รอหน้า `/products/[id]` โหลด
4. คลิกปุ่ม "เพิ่มลงตะกร้า" ในหน้า Detail
5. คลิก Cart icon ใน Navbar

**Expected:**
- สินค้าปรากฏในตะกร้า (CartSidebar)
- ยอดรวมอัปเดตถูกต้อง
- ไม่เกิด sync ผิดพลาด (bug TC016 เดิม)

---

## TC006 — ตะกร้า Guest คงอยู่หลัง Refresh

**Type:** E2E  
**Priority:** Medium  
**Flow:** Guest เพิ่มสินค้าแล้ว Refresh หน้า

**Steps:**
1. เพิ่มสินค้า 1 ชิ้นลงตะกร้าในฐานะ Guest
2. กด F5 หรือ Refresh หน้า
3. เปิด CartSidebar

**Expected:**
- สินค้าที่เพิ่มไว้ยังคงอยู่ในตะกร้า (เก็บใน localStorage)

---

## TC007 — สินค้าหมดสต็อก ปุ่มซื้อ Disabled

**Type:** E2E  
**Priority:** High  
**Flow:** ตรวจสอบ Stock Indicator

**Steps:**
1. เปิด http://localhost:3000
2. หาการ์ดสินค้าที่แสดงสถานะ "หมดสต็อก"

**Expected:**
- ปุ่ม "เพิ่มลงตะกร้า" ถูก Disable หรือซ่อนอยู่
- มีข้อความ "หมดสต็อก" หรือ Badge สีแดงบนการ์ด

---

## TC008 — Guest กด Checkout ถูก Redirect ไป Login

**Type:** E2E  
**Priority:** Critical  
**Flow:** Access Guard

**Steps:**
1. เพิ่มสินค้าลงตะกร้าในฐานะ Guest
2. เปิด CartSidebar
3. คลิกปุ่ม "ชำระเงิน"

**Expected:**
- Redirect ไปหน้า `/auth/login`
- มี query parameter `?next=/payment` หรือ sessionStorage เก็บ redirect path

---

## TC009 — สมัครสมาชิกใหม่ (Register)

**Type:** E2E  
**Priority:** Critical  
**Flow:** User ใหม่สมัครสมาชิก

**Steps:**
1. เปิด http://localhost:3000/auth/register
2. กรอก Email ที่ไม่เคยใช้
3. กรอก Password ที่แข็งแรง
4. คลิกปุ่ม "สมัครสมาชิก"

**Expected:**
- ไม่มี Error แสดง
- Redirect ไปหน้าแรกหรือหน้า Profile หลัง register สำเร็จ (bug TC011 เดิม — ต้องผ่าน)
- ไม่ค้างอยู่บนหน้า Register

---

## TC010 — Login ด้วย Email/Password

**Type:** E2E  
**Priority:** Critical  
**Flow:** User Login

**Steps:**
1. เปิด http://localhost:3000/auth/login
2. กรอก YOUR_USER_EMAIL
3. กรอก YOUR_USER_PASSWORD
4. คลิกปุ่ม "เข้าสู่ระบบ"

**Expected:**
- Redirect ไปหน้าแรกหรือหน้าก่อนหน้า
- Navbar แสดง Avatar หรือชื่อ User
- ไม่มี Error message

---

## TC011 — Login ด้วยรหัสผ่านผิด

**Type:** E2E  
**Priority:** High  
**Flow:** Invalid Credentials

**Steps:**
1. เปิด http://localhost:3000/auth/login
2. กรอก Email ถูก แต่ Password ผิด
3. คลิกปุ่ม "เข้าสู่ระบบ"

**Expected:**
- แสดง Error message ใกล้กับ form (Inline Error) เช่น "รหัสผ่านไม่ถูกต้อง"
- ไม่ Redirect ออกจากหน้า Login
- ไม่มี crash

---

## TC012 — User Login แล้วดูโปรไฟล์

**Type:** E2E  
**Priority:** High  
**Flow:** Authenticated User

**Steps:**
1. Login ด้วย YOUR_USER_EMAIL / YOUR_USER_PASSWORD
2. คลิกที่ Avatar หรือเมนู Profile
3. ไปที่หน้า `/profile`

**Expected:**
- แสดงชื่อ User และ Email
- มีปุ่ม "ออกจากระบบ"
- มีเมนู "ประวัติสั่งซื้อ" และ "ข้อมูลจัดส่ง"
- ไม่เกิด Infinite Loop (bug Request Loop เดิม)

---

## TC013 — บันทึกข้อมูลจัดส่ง (Delivery Info)

**Type:** E2E  
**Priority:** High  
**Flow:** User บันทึกที่อยู่

**Steps:**
1. Login ด้วย YOUR_USER_EMAIL
2. ไปหน้า `/profile`
3. คลิกที่เมนู "ข้อมูลจัดส่ง"
4. กรอก: ชื่อผู้รับ, เบอร์โทร, ที่อยู่
5. กดบันทึก

**Expected:**
- ข้อมูลถูกบันทึกสำเร็จ (Toast แจ้ง)
- Reload หน้า แล้วข้อมูลยังคงอยู่
- ไม่เกิด 400 Bad Request (bug TC012 เดิม — ต้องผ่าน)

---

## TC014 — Checkout ครบ Flow (Login → Cart → Payment QR)

**Type:** E2E  
**Priority:** Critical  
**Flow:** Full Purchase Journey

**Steps:**
1. Login ด้วย YOUR_USER_EMAIL
2. เพิ่มสินค้า 1 ชิ้นลงตะกร้า
3. เปิด CartSidebar → คลิก "ชำระเงิน"
4. ตรวจสอบว่าหน้า `/payment` โหลด

**Expected:**
- หน้า `/payment` แสดง Order Summary (ชื่อสินค้า, ราคา) ก่อน QR Code
- QR Code PromptPay แสดงผล (รูป QR จริง ไม่ใช่ Placeholder)
- แสดงยอดเงินที่ต้องโอน
- แสดงชื่อบัญชีผู้รับ

---

## TC015 — บันทึกสลิป QR (Save PNG)

**Type:** E2E  
**Priority:** Medium  
**Flow:** User บันทึก QR Slip

**Steps:**
1. Login และไปหน้า `/payment` (ต่อจาก TC014)
2. คลิกปุ่ม "💾 บันทึกสลิป"

**Expected:**
- Browser Download ไฟล์รูป PNG อัตโนมัติ
- ชื่อไฟล์มีรูปแบบ `siwabeetle-payment-{orderId}.png`

---

## TC016 — ยืนยันการโอนเงิน (Confirm Transfer)

**Type:** E2E  
**Priority:** Critical  
**Flow:** User กด "ฉันโอนแล้ว"

**Steps:**
1. Login และไปหน้า `/payment`
2. คลิกปุ่ม "ฉันโอนแล้ว" หรือ "ยืนยันการโอน"

**Expected:**
- สถานะ Order เปลี่ยนเป็น `confirming` หรือ `pending_confirmation`
- แสดง Toast หรือข้อความยืนยันสำเร็จ
- ไม่มี Error 4xx/5xx

---

## TC017 — ดูประวัติคำสั่งซื้อ

**Type:** E2E  
**Priority:** High  
**Flow:** User ตรวจสอบ Order History

**Steps:**
1. Login ด้วย YOUR_USER_EMAIL
2. ไปหน้า `/profile`
3. คลิกเมนู "ประวัติสั่งซื้อ"

**Expected:**
- แสดงรายการ Order (ถ้ามี)
- แต่ละ Order แสดง Order ID, ยอดรวม, สถานะ
- Order Timeline แสดงขั้นตอนสถานะถูกต้อง

---

## TC018 — Order Timeline บน Mobile

**Type:** E2E  
**Priority:** Medium  
**Flow:** ตรวจสอบ Responsive Timeline

**Steps:**
1. Login ด้วย YOUR_USER_EMAIL
2. ตั้งหน้าจอเป็น Mobile (375px width)
3. ไปดู Order ที่มี Timeline
4. ตรวจสอบ connector lines

**Expected:**
- Connector lines ไม่เลื่อน ตรงกัน
- Labels อยู่ตรงกลางใต้ icon (text-align: center)
- ไม่มี Layout แตก

---

## TC019 — Wishlist (Logged-in User)

**Type:** E2E  
**Priority:** Medium  
**Flow:** User กดหัวใจสินค้า

**Steps:**
1. Login ด้วย YOUR_USER_EMAIL
2. คลิกปุ่มหัวใจ (❤️) บนการ์ดสินค้า
3. ไปที่หน้า `/wishlist`

**Expected:**
- สินค้าปรากฏในหน้า Wishlist
- กดหัวใจซ้ำ → สินค้าหายออกจาก Wishlist (Toggle)

---

## TC020 — Guest กดหัวใจ ต้อง Login ก่อน

**Type:** E2E  
**Priority:** Medium  
**Flow:** Access Guard — Wishlist

**Steps:**
1. ไม่ Login
2. คลิกปุ่มหัวใจบนการ์ดสินค้า

**Expected:**
- Redirect ไปหน้า Login
- หรือ Toast แจ้งว่าต้อง Login ก่อน

---

## TC021 — แจ้งเตือนเมื่อสินค้ากลับมามีสต็อก

**Type:** E2E  
**Priority:** Low  
**Flow:** Stock Notification

**Steps:**
1. ไปที่สินค้าที่ "หมดสต็อก"
2. กรอก Email ลงในช่อง "แจ้งเตือนเมื่อมีสต็อก"
3. กดปุ่ม Confirm

**Expected:**
- Toast หรือข้อความยืนยันว่าลงทะเบียนสำเร็จ
- ไม่มี Error

---

## TC022 — Admin Login และเข้า Dashboard

**Type:** E2E  
**Priority:** Critical  
**Flow:** Admin Authentication

**Steps:**
1. Login ด้วย YOUR_ADMIN_EMAIL / YOUR_ADMIN_PASSWORD
2. ไปหน้า `/profile`

**Expected:**
- Badge "Admin" แสดงบนโปรไฟล์
- เห็นเมนู "จัดการสินค้า" (Product Management)
- เห็นเมนู "ตั้งค่า 2FA"

---

## TC023 — Admin ดู Analytics ไม่ต้องใช้ 2FA

**Type:** E2E  
**Priority:** High  
**Flow:** Admin Read Operation (No 2FA required)

**Steps:**
1. Login ด้วย Admin account
2. ไปหน้า `/profile`
3. คลิกเมนู Analytics หรือ Dashboard

**Expected:**
- ข้อมูลยอดขายแสดงโดยไม่มี 2FA Popup
- แสดง: ยอดขายวันนี้, เดือนนี้, ทั้งหมด, Top 5 สินค้า

---

## TC024 — Admin เพิ่มสินค้า (ต้องใช้ 2FA)

**Type:** E2E  
**Priority:** Critical  
**Flow:** Admin Mutation + 2FA

**Steps:**
1. Login ด้วย Admin account
2. ไปที่ส่วนจัดการสินค้า
3. คลิก "เพิ่มสินค้า"
4. กรอกข้อมูลสินค้า: ชื่อ, ราคา, หมวดหมู่, สต็อก
5. กดบันทึก

**Expected:**
- ระบบแสดง Popup ขอรหัส 2FA (TOTP 6 หลัก)
- กรอกรหัสถูก → บันทึกสำเร็จ สินค้าใหม่ปรากฏในรายการ
- กรอกรหัสผิด → แสดง Error ไม่บันทึก

---

## TC025 — Admin อัปเดตสถานะ Order

**Type:** E2E  
**Priority:** Critical  
**Flow:** Admin Confirm Payment

**Steps:**
1. Login ด้วย Admin account
2. ไปที่รายการ Orders ที่มีสถานะ `confirming`
3. คลิก Confirm หรืออัปเดตสถานะเป็น `paid`
4. ยืนยัน 2FA

**Expected:**
- สถานะ Order เปลี่ยนเป็น `paid`
- Audit Log บันทึก Action นี้ไว้

---

## TC026 — Admin อัปเดต Tracking Number

**Type:** E2E  
**Priority:** High  
**Flow:** Admin ใส่เลขพัสดุ

**Steps:**
1. Login ด้วย Admin account
2. ไปที่ Order ที่มีสถานะ `paid`
3. กรอก Tracking Number และเลือก Carrier (เช่น Thailand Post)
4. บันทึก (ต้องยืนยัน 2FA)

**Expected:**
- Tracking Number บันทึกสำเร็จ
- Order Status เปลี่ยนเป็น `shipped`
- ลิงก์ Track พัสดุแสดงถูก URL ตาม Carrier ที่เลือก

---

## TC027 — Logout

**Type:** E2E  
**Priority:** High  
**Flow:** User Logout

**Steps:**
1. Login ด้วย User account
2. ไปหน้า `/profile`
3. คลิกปุ่ม "ออกจากระบบ"

**Expected:**
- Session ถูกล้าง
- Redirect ไปหน้าแรก
- Navbar ไม่แสดงชื่อ User อีกต่อไป
- เข้า `/profile` โดยไม่ Login → Redirect ไป Login

---

## TC028 — Rate Limiting (Brute Force Protection)

**Type:** E2E  
**Priority:** Medium  
**Flow:** Security Test

**Steps:**
1. ไปหน้า `/auth/login`
2. พยายาม Login ด้วยรหัสผ่านผิดมากกว่า 30 ครั้งใน 5 นาที

**Expected:**
- ระบบ Block หรือแสดง Error Rate Limit
- ไม่ Crash

---

## TC029 — Security Headers ถูกต้อง

**Type:** E2E  
**Priority:** Medium  
**Flow:** Security Check

**Steps:**
1. เปิด http://localhost:3000
2. ตรวจ Response Headers ผ่าน Browser DevTools (Network tab)

**Expected:**
- `X-Frame-Options: DENY`
- `X-Content-Type-Options: nosniff`
- `Referrer-Policy: strict-origin-when-cross-origin`
- `Content-Security-Policy` มีค่า

---

## TC030 — Payment Page LCP

**Type:** E2E  
**Priority:** Medium  
**Flow:** Performance Check

**Steps:**
1. Login และ Checkout ไปหน้า `/payment`
2. วัดเวลาที่ Order Summary (text) ปรากฏ

**Expected:**
- Order Summary (ชื่อสินค้า, ราคา) แสดงก่อน QR Code
- LCP ไม่เกิน 4 วินาที
- Shimmer Skeleton แสดงระหว่างโหลด

---

## Summary

| TC | Test Case | Priority |
|----|-----------|----------|
| TC001 | หน้าแรกโหลดสำเร็จ | Critical |
| TC002 | ค้นหาสินค้า Real-time | High |
| TC003 | Filter ตาม Category | High |
| TC004 | เพิ่มสินค้าลงตะกร้า (Guest) | Critical |
| TC005 | เพิ่มสินค้าจากหน้า Detail | Critical |
| TC006 | ตะกร้า Guest คงอยู่หลัง Refresh | Medium |
| TC007 | สินค้าหมด ปุ่มซื้อ Disabled | High |
| TC008 | Guest Checkout → Redirect Login | Critical |
| TC009 | Register สมาชิกใหม่ | Critical |
| TC010 | Login Email/Password | Critical |
| TC011 | Login รหัสผ่านผิด | High |
| TC012 | User ดูโปรไฟล์ | High |
| TC013 | บันทึกข้อมูลจัดส่ง | High |
| TC014 | Full Checkout Flow | Critical |
| TC015 | บันทึกสลิป QR PNG | Medium |
| TC016 | ยืนยันการโอนเงิน | Critical |
| TC017 | ดูประวัติ Order | High |
| TC018 | Order Timeline Mobile | Medium |
| TC019 | Wishlist Logged-in | Medium |
| TC020 | Guest กดหัวใจ → Login | Medium |
| TC021 | แจ้งเตือนสต็อก | Low |
| TC022 | Admin Login + Dashboard | Critical |
| TC023 | Admin Analytics ไม่ต้อง 2FA | High |
| TC024 | Admin เพิ่มสินค้า + 2FA | Critical |
| TC025 | Admin Confirm Payment | Critical |
| TC026 | Admin ใส่ Tracking Number | High |
| TC027 | Logout | High |
| TC028 | Rate Limiting | Medium |
| TC029 | Security Headers | Medium |
| TC030 | Payment Page LCP | Medium |
