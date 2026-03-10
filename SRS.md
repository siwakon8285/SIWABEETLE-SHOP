# Software Requirements Specification (SRS)

**Project:** Siwabeetle Shop
**Description:** ระบบ E-commerce สำหรับขายด้วงสายพันธุ์แปลกตา (ตัวเต็มวัย, ตัวอ่อน) และอุปกรณ์สำหรับการเลี้ยงครบวงจร พร้อมระบบจัดการหลังบ้านที่มีความปลอดภัยสูง

---

## 1. System Architecture & Tech Stack (โครงสร้างระบบและเทคโนโลยี)

ระบบถูกออกแบบในลักษณะ Decoupled Architecture แบ่ง Frontend และ Backend ควบคู่กับบริการคลาวด์:

### 1.1 Frontend (ฝั่งผู้ใช้งาน)

- **Framework:** Next.js 16.1.6 (App Router)
- **Library:** React 19.2.3
- **Language:** TypeScript
- **Styling:** Custom Vanilla CSS (Global variables, Glassmorphism design, ธีม "Siwabeetle Forest")
- **State Management:** React Hooks Context (`useCart`, `useWishlist`, `useAuth`)
- **Authentication:** Supabase Auth (ยืนยันอีเมล/รหัสผ่าน)
- **Payment Library:** `promptpay-qr`, `qrcode.react` สำหรับสร้างและแสดงผล QR Code PromptPay
- **Icons:** FontAwesome
- **Deployment:** Vercel

### 1.2 Backend (ฝั่งเซิร์ฟเวอร์)

- **Framework:** Rust + Axum 0.7
- **Runtime:** Tokio
- **Database ORM:** SQLx (PostgreSQL driver)
- **Authentication:** JWT Verification, 2FA (TOTP באמצעות `totp-rs`)
- **HTTP Client:** `reqwest` (สำหรับเชื่อมต่อ Omise API)
- **Security:** CORS support, Rate limiting protection, Strict Content-Security-Policy
- **Deployment:** Render.com (หรือรันแบบ Localhost)

### 1.3 Database & BaaS (ฐานข้อมูลและคลาวด์)

- **Provider:** Supabase
- **Database:** PostgreSQL
- **Storage:** Supabase Storage (เก็บรูปภาพและไฟล์มีเดียแทน Base64 เดิมเพื่อประสิทธิภาพ)
- **Security Features:** Row Level Security (RLS) ปกป้องข้อมูลอนุญาตเฉพาะการดึงดูข้อมูล (SELECT) จากการร้องขอภายนอก และบังคับให้การเขียนข้อมูลต้องผ่าน Service Role ของฝั่ง Backend เท่านั้น แบบ Lockdown 100%

---

## 2. Core Features & Capabilities (ฟีเจอร์หลัก)

### 2.1 User Authentication & Profile (ระบบโปรไฟล์และความปลอดภัย)

- **Registration/Login:** เข้าสู่ระบบและสมัครสมาชิกด้วยอีเมลและรหัสผ่านผ่าน Supabase Auth
- **User Profiles:** เปลี่ยนแปลงชื่อ (Username) และรูปโปรไฟล์ (Avatar) ได้
- **Two-Factor Authentication (2FA):**
  - ระบบยืนยันตัวตนแบบ 2 ขั้นตอน (TOTP 6 หลัก) พิเศษสำหรับบัญชี `role: admin`
  - สร้าง QR Code ผูกกับแอพ Google Authenticator ข้อมูล Secret ส่งเช็คที่ฝั่ง Backend รัดกุม
  - หาก Admin ลืมกรอกรหัส 2FA หรือ Session หมดอายุ ระบบเบราว์เซอร์จะมี Prompt เด้งถาม (Auto Retry) ก่อนรันคำสั่งแก้ไขข้อมูลให้ลื่นไหล
- **Delivery Information:** บันทึกที่อยู่จัดส่งสินค้าฝังไว้กับโปรไฟล์เพื่อความสะดวกในการซื้อครั้งต่อไป

### 2.2 Product Catalog & Display (ระบบแคตตาล็อกสินค้า)

- **Categories:** แบ่งหมวด: ตัวเต็มวัย, ตัวอ่อน, ชุดเพาะพันธุ์, อุปกรณ์
- **Stock Management & Indicator:**
  - แสดงสถานะสต็อกแบบลดหลั่นสี (เหลือเยอะ, ใกล้หมด, หมดสต็อก)
  - ผูกสต็อกจริงกับการคำนวณในตะกร้าหน้าเว็บ
- **Stock Notifications:** แจ้งเตือนลูกค้าผ่านอีเมลเมื่อสินค้ากลับมามีในสต็อก
- **Cloud Image Display:** เรียกดูภาพสินค้าผ่าน URL จาก Supabase Storage CDN ช่วยให้โหลดหน้าเว็บเร็วขึ้น

### 2.3 Shop Interactions (ระบบค้นหา, ช้อปปิ้ง, ข้อมูลผู้ใช้)

- **Search:** ระบบค้นหาข้อมูล Dropdown เจาะจงด้วยชื่อแบบเรียลไทม์ และเลื่อนหน้าจอไปหาการ์ดสินค้านั้นอัตโนมัติ
- **Wishlist:** ระบบกดหัวใจรายการโปรด
- **Shopping Cart:** ตะกร้า Slide-in คำนวณยอดและสต็อกทันที
- **Access Guard:** ต้องเป็นสมาชิกเข้าสู่ระบบเท่านั้นที่จะสามารถกดหัวใจหรือซื้อสินค้า

### 2.4 Checkout & Payment (ระบบชำระเงิน)

- **PromptPay QR Integration:** เชื่อมต่อกับ Omise API (ผ่าน Backend) เปลี่ยนสกุลเงินเป็น Satang และสร้าง Dynamic QR Code ตามยอดสั่งซื้อ
- **Transaction Flow:** เลี่ยงการรัน Webhook อัตโนมัติในทันที โดยใช้ "การแจ้งโอนผ่านแชท Facebook/Line" เพิ่ม Touchpoint เพื่อให้ผู้ดูแลร้านค้า (แอดมิน) ช่วยตรวจสอบความถูกต้องและคอนเฟิร์มอีกครั้งก่อนแพ็คของลงกล่อง

### 2.5 Admin Control Panel (ระบบควบคุมและบันทึกสำหรับผู้ดูแล)

- **Product/Order Management:** Dashboard อนุมัติสิทธิ์สำหรับ `role: admin`
- **Centralized Security (Lockdown):** การเพิ่ม ลบ หรือแก้ไขข้อมูลของ Products และ Orders ถูกย้ายจาก Frontend ไปจัดการผ่าน Rust Backend 100% เพื่อเข้ารหัสความปลอดภัย ฝ่าด่าน 2FA
- **Analytics:** สรุปยอดขาย, จำนวนคำสั่งซื้อ และสินค้ายอดฮิต (Top 5)
- **Tracking Updates:** อัปเดตสถานะขนส่งพัสดุ (Tracking Numbers) ลงระบบให้ลูกค้าตรวจสอบได้
- **Audit Logging System:**
  - มีระบบเก็บบันทึกประวัติการเปลี่ยนแปลงข้อมูลทั้งหมดของร้านค้า (Audit Log)
  - ติดตามว่า Admin คนใด (User ID), ช่วงเวลาไหน, ทำ Action อะไรกับข้อมูลสินค้า/ออเดอร์รายการใด (เช่น CREATE_PRODUCT, UPDATE_ORDER) ไว้ตรวจสอบการทุจริตย้อนหลังได้

### 2.6 UI/UX Design (การออกแบบส่วนผู้ใช้)

- **Theme & Graphics:** ธีมป่าไม้ "Siwabeetle Forest" (ดำ/เขียว/ทอง), งานออกแบบ Glassmorphism พรีเมียม และ Animation นุ่มนวลตลอดการใช้คลิก
- **Optimised Images:** มีระบบ Placeholder และ Lazy Loading ให้ประสิทธิภาพดีเยี่ยม ลดผลกระทบ UX จากปัญหา Network Timeout
- **Responsive Web:** รองรับการใช้งานมือถือ, แท็บเล็ต, PC อย่างสมบูรณ์แบบ

---

## 3. Database Schema (Supabase PostgreSQL)

| ชื่อตาราง             | รายละเอียดข้อมูล                                  | คอลัมน์สำคัญ (Key Fields)                                                   |
| :-------------------- | :------------------------------------------------ | :-------------------------------------------------------------------------- |
| `profiles`            | ข้อมูลผู้ใช้, สิทธิ์เข้าถึง และรหัสลับความปลอดภัย | `id`, `username`, `email`, `role`, `totp_enabled`, `totp_secret`            |
| `products`            | รายการสินค้าร้าน Siwabeetle                       | `id`, `name`, `category`, `price`, `image_url`, `stock`, `description`      |
| `orders`              | ประวัติใบเสร็จสั่งซื้อและสถานะพัสดุ               | `id`, `order_id` (SWB-...), `user_id`, `total`, `status`, `tracking_number` |
| `order_items`         | รายละเอียดสินค้าย่อยในบิลแต่ละใบ                  | `id`, `order_id`, `product_id`, `product_name`, `price`, `quantity`         |
| `delivery_info`       | ที่อยู่จัดส่งลูกค้า                               | `id`, `user_id`, `full_name`, `phone`, `address`                            |
| `wishlist`            | คอลเลกชันสินค้ากดหัวใจของลูกค้า                   | `id`, `user_id`, `product_id`                                               |
| `stock_notifications` | การลงทะเบียนอีเมลรอสินค้า                         | `id`, `email`, `product_id`                                                 |
| `audit_logs`          | ประวัติการเปลี่ยนแปลงข้อมูลของฝั่ง Admin          | `id`, `admin_id`, `action`, `table_name`, `record_id`, `details`            |

---

## 4. Workarounds & Technical Decisions (สถาปัตยกรรมและการตัดสินใจทางเทคนิค)

- **Image Migration to Supabase Storage:** จากอดีตที่แพ็คก้อนภาพเป็น Base64 String ฝังใน Database ทำให้พื้นที่บวม ระบบได้ทำ Migration โยกย้ายรูปไปใส่ใน Supabase Storage Bucket (ต้องสร้าง Bucket ชื่อ `product-images` แบบ Public) ทำให้โครงสร้างฐานข้อมูลเบาขึ้น
- **Zero-Trust Backend via RLS:** จากเดิมที่ใช้สถาปัตยกรรมแบบ Frontend ติดต่อฐานข้อมูล (Supabase JS) โครงสร้างใหม่ได้ทำ Database Lockdown จำกัด Read-only ป้องกันไม่ให้แฮกเกอร์เขียนสคริปต์แก้ฐานข้อมูลฝั่ง Browser ทุกคำสั่งเปลี่ยนข้อมูลถูกบังคับให้วิ่งทะลุผ่าน Rust Backend + Supabase Service_Role Key เท่านั้น เพื่อรักษามาตรฐานความปลอดภัยให้แน่นหนาที่สุด
- **CORS Handling:** มีการติดตั้งและรับมือกับ Content Security Policy ที่ซับซ้อนของ Next.js และ CORS ฝั่ง API ของ Rust อย่างละเอียดเพื่อป้องกันโจมตีจากผู้ไม่ประสงค์ดี และให้ Backend สามารถรับข้อมูลแบบยืดหยุ่นได้ระหว่าง Production Domains กับ Localhost
- **Omise Live Keys Security:** การเก็บรหัส API Keys ของผู้ให้บริการชำระเงิน (Secret Key) ต่างๆ จำกัดอยู่ในชั้นของ Rust Backend Environment Variables เท่านั้น ปิดโอกาส Access Token ถูกเปิดเผยจาก Client-side อย่างสิ้นเชิง
- **Supabase JWT ES256 Migration:** อัปเกรดระบบยืนยันตัวตนใน Backend `auth.rs` ให้รองรับ Asymmetric JWT Algorithm (ES256) ซึ่งเป็นมาตรฐานใหม่ล่าสุดของ Supabase โดยระบบจะดึง Public Key จาก JWKS Endpoint (`/.well-known/jwks.json`) มาแคชไว้ในเซิร์ฟเวอร์แบบอัตโนมัติ เพื่อรองรับความปลอดภัยขั้นสูงสุด
- **Unblocking 2FA Prompt Flow:** ปรับปรุง UX สำหรับเครื่องมือผู้ดูแลระบบให้ลื่นไหล โดยใช้ `Promise` พร้อมระบบหน่วงเวลา (`setTimeout`) ในการจับค่า 401 HTTP Response เพื่อป้องกันไม่ให้ Browser (เช่น Chrome/Safari) บล็อก Popup กรอกรหัส TOTP เมื่อมีการเรียนกใช้คำสั่งลบหรือแก้ไขสินค้าติดๆ กัน
