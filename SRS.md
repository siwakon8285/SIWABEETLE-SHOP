# Software Requirements Specification (SRS)

**Project:** Siwabeetle Shop
**Description:** ระบบ E-commerce สำหรับขายด้วงสายพันธุ์แปลกตา (ตัวเต็มวัย, ตัวอ่อน) และอุปกรณ์สำหรับการเลี้ยงครบวงจร พร้อมระบบจัดการหลังบ้านที่มีความปลอดภัยสูง
**Last Updated:** 2026-03-11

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
- **Icons:** FontAwesome 6.4.0
- **Fonts:** Google Fonts (Outfit, Prompt)
- **Deployment:** Vercel

### 1.2 Backend (ฝั่งเซิร์ฟเวอร์)

- **Framework:** Rust + Axum 0.7
- **Runtime:** Tokio
- **Database ORM:** SQLx 0.8 (PostgreSQL driver)
- **Authentication:** JWT Verification (รองรับ ES256 + HS256), 2FA (TOTP via `totp-rs`)
- **HTTP Client:** `reqwest` 0.13 (สำหรับเชื่อมต่อ Omise API + Supabase JWKS)
- **Security:** CORS support, Content-Security-Policy, Strict RLS Lockdown
- **Deployment:** Railway (หรือรันแบบ Localhost)

### 1.3 Database & BaaS (ฐานข้อมูลและคลาวด์)

- **Provider:** Supabase
- **Database:** PostgreSQL
- **Storage:** Supabase Storage (เก็บรูปภาพใน Bucket `product-images` แบบ Public)
- **Security Features:** Row Level Security (RLS) ปกป้องข้อมูล — อนุญาตเฉพาะ SELECT จากการร้องขอภายนอก บังคับให้การเขียนข้อมูลทั้งหมด (รวมถึงแก้ไข Profile Username/Avatar) ต้องผ่าน Service Role ของฝั่ง Backend เท่านั้น เพื่อบังคับใช้ Zero-Trust Architecture 100%

---

## 2. Core Features & Capabilities (ฟีเจอร์หลัก)

### 2.1 User Authentication & Profile (ระบบโปรไฟล์และความปลอดภัย)

- **Registration/Login:** เข้าสู่ระบบและสมัครสมาชิกด้วยอีเมลและรหัสผ่านผ่าน Supabase Auth
- **User Profiles:** เปลี่ยนแปลงชื่อ (Username) และรูปโปรไฟล์ (Avatar) ได้
- **Two-Factor Authentication (2FA):**
  - ระบบยืนยันตัวตนแบบ 2 ขั้นตอน (TOTP 6 หลัก) พิเศษสำหรับบัญชี `role: admin`
  - สร้าง QR Code ผูกกับแอพ Google Authenticator ข้อมูล Secret ส่งเช็คที่ฝั่ง Backend
  - **2FA Re-setup Protection:** หาก Admin เปิดใช้งาน 2FA แล้ว (`totp_enabled = true`) การเข้าถึงหน้าตั้งค่า 2FA ใหม่ต้องยืนยันรหัส TOTP 6 หลักจากแอป Authenticator ที่ผูกไว้ก่อน ป้องกันผู้ไม่หวังดีเข้ามาเปลี่ยน secret
  - หาก Admin ลืมกรอกรหัส 2FA หรือ Session หมดอายุ ระบบเบราว์เซอร์จะมี Prompt เด้งถาม (Auto Retry) ก่อนรันคำสั่งแก้ไขข้อมูลให้ลื่นไหล
  - TOTP code ที่เก็บใน localStorage จะ auto-clear หลัง 60 วินาทีเพื่อป้องกันรหัสหมดอายุสร้าง 401 ซ้ำ
- **Delivery Information:** บันทึกที่อยู่จัดส่งสินค้าฝังไว้กับโปรไฟล์เพื่อความสะดวกในการซื้อครั้งต่อไป

### 2.2 Product Catalog & Display (ระบบแคตตาล็อกสินค้า)

- **Categories:** แบ่งหมวด: ตัวเต็มวัย, ตัวอ่อน, ชุดเพาะพันธุ์, อุปกรณ์
- **Stock Management & Indicator:**
  - แสดงสถานะสต็อกแบบลดหลั่นสี (เหลือเยอะ, ใกล้หมด, หมดสต็อก)
  - ผูกสต็อกจริงกับการคำนวณในตะกร้าหน้าเว็บ
- **Stock Notifications:** แจ้งเตือนลูกค้าผ่านอีเมลเมื่อสินค้ากลับมามีในสต็อก
- **Cloud Image Display:** เรียกดูภาพสินค้าผ่าน URL จาก Supabase Storage CDN ช่วยให้โหลดหน้าเว็บเร็วขึ้น
- **Image Fallback:** มี placeholder image สำหรับรูปที่ไม่สามารถโหลดได้

### 2.3 Shop Interactions (ระบบค้นหา, ช้อปปิ้ง, ข้อมูลผู้ใช้)

- **Search:** ระบบค้นหาข้อมูล Dropdown เจาะจงด้วยชื่อแบบเรียลไทม์ และเลื่อนหน้าจอไปหาการ์ดสินค้านั้นอัตโนมัติ (Scroll-to-product + Highlight animation)
- **Wishlist:** ระบบกดหัวใจรายการโปรด (sync กับ Backend สำหรับ logged-in users, localStorage สำหรับ guests)
- **Shopping Cart:** ตะกร้า Slide-in คำนวณยอดและสต็อกทันที เก็บข้อมูลใน localStorage
- **Access Guard:** ต้องเป็นสมาชิกเข้าสู่ระบบเท่านั้นที่จะสามารถกดหัวใจหรือซื้อสินค้า

### 2.4 Checkout & Payment (ระบบชำระเงิน)

- **PromptPay QR Integration:** เชื่อมต่อกับ Omise API (ผ่าน Backend) เปลี่ยนสกุลเงินเป็น Satang และสร้าง Dynamic QR Code ตามยอดสั่งซื้อ
- **Transaction Flow:** ใช้ "การแจ้งโอนผ่าน Facebook" เพิ่ม Touchpoint เพื่อให้ผู้ดูแลร้านค้า (แอดมิน) ช่วยตรวจสอบความถูกต้องและคอนเฟิร์มก่อนแพ็คของลงกล่อง
- **Omise Webhook:** รองรับ webhook สำหรับ auto-confirm payment ในอนาคต

### 2.5 Admin Control Panel (ระบบควบคุมและบันทึกสำหรับผู้ดูแล)

- **Product/Order Management:** Dashboard อนุมัติสิทธิ์สำหรับ `role: admin`
- **Centralized Security (Lockdown):** การเพิ่ม ลบ หรือแก้ไขข้อมูลของ Products และ Orders ถูกย้ายจาก Frontend ไปจัดการผ่าน Rust Backend 100% เพื่อเข้ารหัสความปลอดภัย ฝ่าด่าน 2FA
- **Image Upload via Backend:** Admin อัปโหลดรูปสินค้าแบบ Base64 → Backend แปลงและอัปโหลดเข้า Supabase Storage ให้อัตโนมัติ
- **Analytics:** สรุปยอดขาย, จำนวนคำสั่งซื้อ (วันนี้/เดือนนี้/ทั้งหมด) และสินค้ายอดฮิต (Top 5)
- **Tracking Updates:** อัปเดตสถานะขนส่งพัสดุ (Tracking Numbers) ลงระบบให้ลูกค้าตรวจสอบได้
- **Audit Logging System:**
  - เก็บบันทึกประวัติการเปลี่ยนแปลงข้อมูลทั้งหมดของร้านค้า (Audit Log)
  - ติดตามว่า Admin คนใด (User ID), ช่วงเวลาไหน, ทำ Action อะไร (เช่น CREATE_PRODUCT, UPDATE_ORDER, 2FA_RE_SETUP) ไว้ตรวจสอบย้อนหลังได้

### 2.6 UI/UX Design (การออกแบบส่วนผู้ใช้)

- **Theme & Graphics:** ธีมป่าไม้ "Siwabeetle Forest" (ดำ/เขียว/ทอง), งานออกแบบ Glassmorphism พรีเมียม และ Animation นุ่มนวลตลอดการใช้คลิก
- **Optimised Images:** มีระบบ Placeholder, Lazy Loading, และ onError fallback ให้ประสิทธิภาพดีเยี่ยม
- **Responsive Web:** รองรับการใช้งานมือถือ, แท็บเล็ต, PC อย่างสมบูรณ์แบบ
- **Toast Notifications:** ระบบแจ้งเตือนแบบ slide-in พร้อม auto-dismiss

---

## 3. Database Schema (Supabase PostgreSQL)

| ชื่อตาราง             | รายละเอียดข้อมูล                                  | คอลัมน์สำคัญ (Key Fields)                                                   |
| :-------------------- | :------------------------------------------------ | :-------------------------------------------------------------------------- |
| `profiles`            | ข้อมูลผู้ใช้, สิทธิ์เข้าถึง และรหัสลับความปลอดภัย | `id`, `username`, `email`, `role`, `totp_enabled`, `totp_secret`            |
| `products`            | รายการสินค้าร้าน Siwabeetle                       | `id`, `name`, `category`, `price`, `image`, `stock`, `description`          |
| `orders`              | ประวัติใบเสร็จสั่งซื้อและสถานะพัสดุ               | `id`, `order_id` (UUID), `user_id`, `total`, `status`, `tracking_number`    |
| `order_items`         | รายละเอียดสินค้าย่อยในบิลแต่ละใบ                  | `id`, `order_id`, `product_id`, `product_name`, `price`, `quantity`         |
| `delivery_info`       | ที่อยู่จัดส่งลูกค้า                               | `id`, `user_id`, `full_name`, `phone`, `address`                            |
| `wishlist`            | คอลเลกชันสินค้ากดหัวใจของลูกค้า                   | `id`, `user_id`, `product_id`                                               |
| `stock_notifications` | การลงทะเบียนอีเมลรอสินค้า                         | `id`, `email`, `product_id`                                                 |
| `audit_logs`          | ประวัติการเปลี่ยนแปลงข้อมูลของฝั่ง Admin          | `id`, `admin_id`, `action`, `target_type`, `target_id`, `details`            |

---

## 4. API Endpoints

### Public Routes
| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/products` | ดึงรายการสินค้าทั้งหมด (filter by `?category=`) |
| GET | `/api/products/:id` | ดึงสินค้าตาม ID |
| POST | `/api/notifications/stock` | สมัครรับแจ้งเตือนสินค้ากลับมามีสต็อก |
| GET | `/health` | Health check |

### Authenticated Routes (ต้อง Bearer Token)
| Method | Path | Description |
|--------|------|-------------|
| GET/PUT | `/api/profile` | ดึง/แก้ไขโปรไฟล์ |
| GET/POST | `/api/orders` | ดูประวัติ/สร้างคำสั่งซื้อ |
| GET | `/api/orders/:order_id` | ดูรายละเอียดคำสั่งซื้อ |
| GET/POST | `/api/delivery` | ดู/บันทึกข้อมูลจัดส่ง |
| GET/POST | `/api/wishlist` | ดู/เพิ่มรายการโปรด |
| DELETE | `/api/wishlist/:product_id` | ลบรายการโปรด |
| POST | `/api/payment/promptpay` | สร้าง QR Code PromptPay (ผ่าน Omise) |

### Admin Routes (ต้อง Bearer Token + role: admin + 2FA)
| Method | Path | 2FA Required | Description |
|--------|------|:---:|-------------|
| PUT | `/api/admin/stock/:id` | ❌ | อัปเดตสต็อก |
| POST | `/api/admin/products` | ✅ | เพิ่มสินค้า |
| PUT | `/api/admin/products/:id` | ✅ | แก้ไขสินค้า |
| DELETE | `/api/admin/products/:id` | ✅ | ลบสินค้า |
| GET | `/api/admin/orders` | ❌ | ดูคำสั่งซื้อทั้งหมด |
| PUT | `/api/admin/orders/:order_id` | ✅ | อัปเดตสถานะ/tracking |
| GET | `/api/admin/analytics` | ❌ | สรุปยอดขาย |
| GET | `/api/admin/audit-logs` | ❌ | ดูประวัติ audit |
| POST | `/api/admin/2fa/setup` | ✅* | ตั้งค่า 2FA (ต้องยืนยัน TOTP เดิมถ้าเปิดไว้แล้ว) |
| POST | `/api/admin/2fa/verify` | ❌ | ยืนยันรหัส 2FA |

### Webhook
| Method | Path | Description |
|--------|------|-------------|
| POST | `/api/webhooks/omise` | รับ webhook จาก Omise เมื่อชำระเงินสำเร็จ |

---

## 5. Workarounds & Technical Decisions (สถาปัตยกรรมและการตัดสินใจทางเทคนิค)

- **Image Migration to Supabase Storage:** จากอดีตที่แพ็คก้อนภาพเป็น Base64 String ฝังใน Database ระบบได้ทำ Migration โยกย้ายรูปไปใส่ใน Supabase Storage Bucket (`product-images` แบบ Public) ทำให้โครงสร้างฐานข้อมูลเบาขึ้น
- **Zero-Trust Backend via RLS:** จากเดิมที่ใช้ Frontend ติดต่อฐานข้อมูลตรง ได้ทำ Database Lockdown จำกัด Read-only ป้องกัน Client-side injection ทุกคำสั่งเปลี่ยนข้อมูลถูกบังคับให้วิ่งผ่าน Rust Backend + Supabase Service_Role Key เท่านั้น
- **CORS & CSP Handling:** มี Content Security Policy บน Next.js และ CORS บน Axum อย่างละเอียด รองรับทั้ง Production Domain และ Localhost
- **Omise API Keys Security:** Secret Key จำกัดอยู่ใน Rust Backend Environment Variables ปิดโอกาส Access Token ถูกเปิดเผยจาก Client-side
- **Supabase JWT ES256 Migration:** Backend `auth.rs` รองรับ Asymmetric JWT (ES256) โดยดึง Public Key จาก JWKS Endpoint (`.well-known/jwks.json`) มาแคชอัตโนมัติ พร้อม fallback กลับเป็น HS256 ถ้าจำเป็น
- **2FA Re-setup Protection:** ป้องกันการตั้งค่า 2FA ใหม่โดยไม่ได้รับอนุญาต — ต้องยืนยันรหัส TOTP ปัจจุบันก่อนจึงจะสร้าง QR ใหม่ได้ เมื่อ setup ใหม่ ระบบจะ reset `totp_enabled = false` บังคับให้ verify รหัสใหม่
- **Unblocking 2FA Prompt Flow:** ปรับปรุง UX สำหรับเครื่องมือ Admin ให้ลื่นไหล โดยใช้ `Promise` + `setTimeout` ป้องกัน Browser บล็อก Popup กรอกรหัส TOTP
- **TOTP Code Auto-expiry:** รหัส TOTP ที่เก็บใน localStorage จะถูกลบอัตโนมัติหลัง 60 วินาที และถูกลบทันทีถ้า retry ไม่สำเร็จ ป้องกันรหัสหมดอายุสร้าง 401 error ซ้ำ
- **Strict Stock Guard (Cart & Checkout):** ป้องกันปัญหาสินค้าติดลบ — หน้าตะกร้ามีการ Sync สต๊อกล่าสุดจาก Backend เสมอเวลากดเพิ่มสินค้า และฝั่ง Rust มี Double-check แจ้งเตือนหากของหมดกะทันหัน (`rows_affected = 0`) ระบบจะ Rollback ธุรกรรมอัตโนมัติ
- **Profile RLS Enforced:** ปิดช่องโหว่การยิง API ตรงเข้า Supabase จากหน้าบ้านไปยังตาราง Profiles โดยบังคับฟังก์ชันเปลี่ยนชื่อและรูปโปรไฟล์ให้อัปเดตผ่าน Rust Backend แทนเพื่อความปลอดภัย
- **Stale Closure Prevention:** ปรับการอัปเดต State ของระบบตะกร้าและรายการโปรด (Wishlist) โดยใช้ Functional Updates ใน React Hooks เพื่อเลี่ยงปัญหาข้อมูลผิดพลาดเวลากดปุ่มต่อเนื่องอย่างรวดเร็ว (Race conditions)
- **Secured API Payload:** ป้องกันปัญหารหัสลับรั่วไหล โดยใช้ `#[serde(skip_serializing)]` ควบคุม Rust Model โมเดลของ Profile เพื่อปิดกั้นการแนบ `totp_secret` ลงใน JSON Response
- **Idempotent SQL Schema:** ปรับปรุงสคริปต์ `schema.sql` ให้เคลียร์ Policy และ Trigger ตัวเก่าออกก่อนเสมอ (`DROP ... IF EXISTS`) ก่อนที่จะ `CREATE` ใหม่ ทำให้สามารถรันทับกี่รอบก็ได้บน Supabase SQL Editor โดยไม่เจอ Error ซ้ำซ้อน

---

## 6. Environment Variables

### Backend (.env)
| Variable | Description |
|----------|-------------|
| `DATABASE_URL` | PostgreSQL connection string |
| `SUPABASE_URL` | Supabase project URL |
| `SUPABASE_JWT_SECRET` | JWT secret สำหรับ HS256 fallback |
| `SUPABASE_SERVICE_KEY` | Service Role Key สำหรับ write operations |
| `HOST` | Server bind address (default: 0.0.0.0) |
| `PORT` | Server port (default: 8080) |
| `OMISE_SECRET_KEY` | Omise payment API key |

### Frontend (.env.local)
| Variable | Description |
|----------|-------------|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase anonymous key |
| `NEXT_PUBLIC_API_URL` | Backend API URL |
