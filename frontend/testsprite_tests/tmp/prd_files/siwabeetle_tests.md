# Siwabeetle Shop — TestSprite E2E Test Specification

**Base URL:** http://localhost:3000  
**Backend URL:** http://localhost:8080

---

## Test Accounts (แทนค่าก่อน run)

| Role | Email | Password |
|---|---|---|
| Admin | `YOUR_ADMIN_EMAIL` | `YOUR_ADMIN_PASSWORD` |
| User | `YOUR_USER_EMAIL` | `YOUR_USER_PASSWORD` |

---

## TC-01: Guest สามารถเข้าชมร้านและเพิ่มสินค้าลงตะกร้าได้โดยไม่ต้อง Login

**Precondition:** ไม่ได้ login  
**Priority:** High

### Steps
1. เปิด http://localhost:3000
2. ตรวจสอบว่าเห็นรายการสินค้า (Product Cards) แสดงอยู่
3. กดปุ่ม "เพิ่มลงตะกร้า" บนสินค้าตัวใดตัวหนึ่ง
4. ตรวจสอบว่า Cart Sidebar เปิดขึ้นมาและแสดงสินค้าที่เพิ่ม
5. ตรวจสอบว่ายอดรวมแสดงถูกต้อง

### Expected Result
- ✅ สินค้าถูกเพิ่มลงตะกร้าได้โดยไม่ต้อง login
- ✅ Cart badge แสดงจำนวนสินค้าที่ถูกต้อง
- ✅ ราคารวมคำนวณถูกต้อง

---

## TC-02: Guest กดปุ่ม Checkout แล้วต้อง Redirect ไป Login

**Precondition:** ไม่ได้ login, มีสินค้าในตะกร้าแล้ว  
**Priority:** High (Security)

### Steps
1. เพิ่มสินค้าลงตะกร้า (จาก TC-01)
2. เปิด Cart Sidebar
3. กดปุ่ม "ชำระเงิน" หรือ "Checkout"
4. ตรวจสอบ URL ที่ redirect ไป

### Expected Result
- ✅ Redirect ไปหน้า `/auth/login`
- ✅ URL มี query param `?next=/payment` หรือ similar
- ✅ หลัง login สำเร็จ ระบบพากลับมาที่หน้า payment ได้

---

## TC-03: User Login ด้วย Email/Password สำเร็จ

**Precondition:** มี account อยู่แล้ว  
**Priority:** High

### Steps
1. เปิด http://localhost:3000/auth/login
2. กรอก Email: `YOUR_USER_EMAIL`
3. กรอก Password: `YOUR_USER_PASSWORD`
4. กดปุ่ม Login
5. รอ redirect

### Expected Result
- ✅ Redirect กลับมาหน้าแรก `/`
- ✅ แสดงชื่อ user หรือรูป avatar ที่ Navbar
- ✅ ไม่แสดง error message

---

## TC-04: Login ด้วย Password ผิด — ต้องแสดง Error

**Precondition:** ไม่ได้ login  
**Priority:** Medium

### Steps
1. เปิด http://localhost:3000/auth/login
2. กรอก Email: `YOUR_USER_EMAIL`
3. กรอก Password: `WRONG_PASSWORD_123`
4. กดปุ่ม Login

### Expected Result
- ✅ ไม่ redirect ออกจากหน้า login
- ✅ แสดง error message (เช่น "รหัสผ่านไม่ถูกต้อง")
- ✅ ไม่มี crash หรือ blank screen

---

## TC-05: User Login แล้ว Checkout ได้สำเร็จ — เห็น QR Code

**Precondition:** Login ด้วย user account สำเร็จแล้ว  
**Priority:** High (Core Flow)

### Steps
1. Login สำเร็จ (จาก TC-03)
2. กลับหน้าแรก เพิ่มสินค้าลงตะกร้า
3. เปิด Cart Sidebar กดปุ่ม "ชำระเงิน"
4. กรอกข้อมูลจัดส่ง (ชื่อ, เบอร์, ที่อยู่)
5. กดยืนยัน Order
6. รอหน้า Payment โหลด

### Expected Result
- ✅ เห็นหน้า Payment พร้อม QR Code PromptPay
- ✅ แสดง Order ID และยอดชำระเงินถูกต้อง
- ✅ มีปุ่ม "บันทึกสลิป"
- ✅ มีปุ่ม "ยืนยันการโอน"
- ✅ LCP ไม่เกิน 3 วินาที

---

## TC-06: ระบบ Search สินค้าทำงานถูกต้อง

**Precondition:** เปิดหน้าแรก  
**Priority:** Medium

### Steps
1. เปิด http://localhost:3000
2. คลิกไอคอน Search บน Navbar
3. พิมพ์ชื่อสินค้าที่มีในระบบ (เช่น "ด้วง")
4. ดูผลลัพธ์ใน Dropdown
5. คลิกสินค้าในผลลัพธ์

### Expected Result
- ✅ Dropdown แสดงสินค้าที่ตรงกับคำค้นหา
- ✅ คลิกสินค้าแล้วหน้าเลื่อนไปหาการ์ดสินค้านั้น
- ✅ มีการ Highlight สินค้าที่ค้นหา
- ✅ พิมพ์คำที่ไม่มีในระบบ → แสดง "ไม่พบสินค้า"

---

## TC-07: สินค้าหมดสต็อก — ปุ่มซื้อต้อง Disabled

**Precondition:** มีสินค้าที่ stock = 0 ในระบบ  
**Priority:** High (Business Logic)

### Steps
1. เปิดหน้าแรก
2. หาสินค้าที่แสดงสถานะ "หมด" (🔴)
3. ตรวจสอบปุ่ม "เพิ่มลงตะกร้า"

### Expected Result
- ✅ ปุ่มถูก disable (กดไม่ได้)
- ✅ แสดงสถานะ "หมด" ชัดเจน
- ✅ มีปุ่มลงทะเบียนรับแจ้งเตือนเมื่อสินค้ากลับมา

---

## TC-08: Wishlist ทำงานได้สำหรับ User ที่ Login แล้ว

**Precondition:** Login สำเร็จแล้ว  
**Priority:** Medium

### Steps
1. Login สำเร็จ
2. กดไอคอนหัวใจบนสินค้าตัวใดตัวหนึ่ง
3. ไปหน้า `/wishlist`
4. ตรวจสอบว่าสินค้าที่กดอยู่ในรายการ
5. กดหัวใจอีกครั้งเพื่อลบออก
6. ตรวจสอบว่าหายออกจาก wishlist

### Expected Result
- ✅ หัวใจเปลี่ยนสีเมื่อกด (active state)
- ✅ สินค้าปรากฏในหน้า wishlist
- ✅ กดลบแล้วหายออกจาก wishlist ทันที

---

## TC-09: Admin Login และเข้า Dashboard ได้

**Precondition:** มี account ที่มี role: admin  
**Priority:** High (Admin Flow)

### Steps
1. เปิด http://localhost:3000/auth/login
2. กรอก Email: `YOUR_ADMIN_EMAIL`
3. กรอก Password: `YOUR_ADMIN_PASSWORD`
4. Login สำเร็จ
5. ไปที่หน้า Profile
6. ตรวจสอบว่าเห็นเมนู Admin Dashboard

### Expected Result
- ✅ Login สำเร็จ
- ✅ เห็นเมนู Admin ใน Profile page
- ✅ เข้า Admin Dashboard ได้
- ✅ เห็น Analytics (ยอดขาย, จำนวน order)

---

## TC-10: Admin เพิ่มสินค้าใหม่ได้ (ต้องกรอก 2FA)

**Precondition:** Login ด้วย Admin account, setup 2FA แล้ว  
**Priority:** High (Admin + Security)

### Steps
1. Login admin สำเร็จ
2. เข้า Admin Dashboard
3. กดปุ่ม "เพิ่มสินค้า"
4. กรอกข้อมูลสินค้า (ชื่อ, ราคา, สต็อก, หมวดหมู่)
5. กด Submit
6. ระบบจะขอรหัส 2FA (6 หลัก)
7. กรอกรหัสจาก Google Authenticator
8. กด Confirm

### Expected Result
- ✅ Popup 2FA ขึ้นมาก่อน submit จริง
- ✅ กรอกรหัสถูก → สินค้าถูกเพิ่มสำเร็จ
- ✅ สินค้าใหม่ปรากฏในหน้าหลัก
- ✅ กรอกรหัสผิด → แสดง error ไม่ให้บันทึก

---

## TC-11: Admin ลบสินค้าได้ (ต้องกรอก 2FA)

**Precondition:** Login admin, มีสินค้าในระบบ  
**Priority:** High

### Steps
1. Login admin สำเร็จ
2. เข้า Admin Dashboard → รายการสินค้า
3. กดปุ่มลบสินค้าตัวใดตัวหนึ่ง
4. กรอกรหัส 2FA
5. กด Confirm

### Expected Result
- ✅ 2FA popup ขึ้นก่อนลบจริง
- ✅ ลบสำเร็จ → สินค้าหายออกจากรายการ
- ✅ สินค้าไม่แสดงบนหน้าแรกอีกต่อไป

---

## TC-12: User ที่ไม่ใช่ Admin ไม่สามารถเข้า Admin endpoint ได้

**Precondition:** Login ด้วย user ธรรมดา (ไม่ใช่ admin)  
**Priority:** High (Security)

### Steps
1. Login ด้วย user ธรรมดา
2. พยายามเข้า URL admin โดยตรง
3. ตรวจสอบ response

### Expected Result
- ✅ ไม่เห็นเมนู Admin ใน Profile
- ✅ ถ้าพยายาม call API admin โดยตรง → ได้ 403 Forbidden
- ✅ ไม่มีข้อมูล sensitive หลุดออกมา

---

## TC-13: Responsive — หน้าแรกแสดงผลถูกต้องบนมือถือ

**Precondition:** ไม่มี  
**Priority:** Medium

### Steps
1. เปิด http://localhost:3000
2. ปรับขนาด viewport เป็น 390x844 (iPhone 14)
3. ตรวจสอบ Navbar
4. ตรวจสอบ Product Cards
5. เปิด Cart Sidebar

### Expected Result
- ✅ Navbar ไม่ล้นหน้าจอ
- ✅ Product Cards แสดงผลถูกต้อง
- ✅ Cart Sidebar เปิดได้บนมือถือ
- ✅ ไม่มี horizontal scroll

---

## TC-14: หน้า Payment แสดง QR และบันทึกสลิปได้

**Precondition:** มี order ที่สร้างแล้ว, Login สำเร็จ  
**Priority:** High

### Steps
1. Checkout สำเร็จจนมาถึงหน้า Payment
2. ตรวจสอบว่า QR Code แสดงอยู่
3. กดปุ่ม "บันทึกสลิป"
4. ตรวจสอบว่ามีไฟล์ PNG download ลงเครื่อง

### Expected Result
- ✅ QR Code แสดงชัดเจน สแกนได้
- ✅ กดบันทึกสลิป → ดาวน์โหลด PNG สำเร็จ
- ✅ สลิปมีข้อมูล Order ID และยอดชำระ

---

## TC-15: Logout สำเร็จและ Session ถูกลบ

**Precondition:** Login สำเร็จอยู่  
**Priority:** Medium

### Steps
1. Login สำเร็จ
2. กดปุ่ม Logout
3. ตรวจสอบหน้าที่ redirect ไป
4. พยายามเข้าหน้าที่ต้อง auth

### Expected Result
- ✅ Redirect ไปหน้าแรกหรือ login
- ✅ Navbar แสดงปุ่ม Login แทน profile
- ✅ พยายามเข้าหน้า payment โดยตรง → redirect ไป login

---

## สรุป Test Coverage

| หมวด | จำนวน TC | Priority |
|---|---|---|
| Auth (Login/Logout) | TC-03, 04, 15 | High |
| Guest Flow | TC-01, 02 | High |
| Checkout & Payment | TC-05, 14 | High |
| Admin & 2FA | TC-09, 10, 11 | High |
| Security | TC-02, 12 | High |
| Search & Wishlist | TC-06, 08 | Medium |
| Stock Management | TC-07 | High |
| Responsive | TC-13 | Medium |

**รวมทั้งหมด: 15 Test Cases**
