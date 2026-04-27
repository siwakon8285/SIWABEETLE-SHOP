# Software Requirements Specification (SRS)

**Project:** Siwabeetle Shop  
**Description:** ระบบ E-commerce สำหรับขายด้วงสายพันธุ์แปลกตา (ตัวเต็มวัย, ตัวอ่อน) และอุปกรณ์สำหรับการเลี้ยงครบวงจร พร้อมระบบจัดการหลังบ้านที่มีความปลอดภัยสูง  
**Last Updated:** 2026-04-27

---

## 1. System Architecture & Tech Stack (โครงสร้างระบบและเทคโนโลยี)

ระบบถูกออกแบบในลักษณะ Decoupled Architecture แบ่ง Frontend และ Backend ควบคู่กับบริการคลาวด์:

### 1.1 Frontend (ฝั่งผู้ใช้งาน)

- **Framework:** Next.js 16.2.4 (App Router)
- **Library:** React 19.2.3
- **Language:** TypeScript
- **Styling:** Tailwind CSS (ตั้งค่าระบบสี/Glassmorphism ธีม "Siwabeetle Forest" ผ่าน `tailwind.config.ts`)
- **State Management:** React Hooks Context (`useCart`, `useWishlist`, `useAuth`)
- **Authentication:** Supabase Auth (ยืนยันอีเมล/รหัสผ่าน และ Google OAuth)
- **Payment Library:** `promptpay-qr`, `qrcode.react` สำหรับสร้างและแสดงผล QR Code PromptPay
- **QR Slip Export:** `html2canvas` สำหรับบันทึกสลิปการชำระเงินเป็นรูปภาพ PNG
- **Icons:** FontAwesome 6.4.0
- **Fonts:** Google Fonts (Outfit, Prompt)
- **Image Optimization:** `next/image` Component พร้อม `remotePatterns` สำหรับ Supabase Storage
- **Performance Monitoring:** Vercel Speed Insights (`@vercel/speed-insights`)
- **Deployment:** Vercel

### 1.2 Backend (ฝั่งเซิร์ฟเวอร์)

- **Framework:** Rust + Axum 0.7
- **Runtime:** Tokio
- **Database ORM:** SQLx 0.8 (PostgreSQL driver)
- **Caching Layer:** Upstash Redis (ผ่าน Crate `redis` รองรับ TLS `rediss://`) แบบ Optional Failsafe
- **Authentication:** JWT Verification (รองรับ ES256 + HS256), 2FA (TOTP via `totp-rs`)
- **HTTP Client:** `reqwest` 0.13 (สำหรับเชื่อมต่อ Supabase JWKS + Storage Upload)
- **Security:** 
  - CORS อนุญาตเฉพาะ `ALLOWED_ORIGINS`
  - Rate Limiting 2 ชั้น (Global 100/min, Sensitive 20/min per IP) ผ่าน Redis Fixed Window (Distributed) + `governor`/`dashmap` Fallback
  - API Security Headers (`Strict-Transport-Security`, `Content-Security-Policy`, `X-Content-Type-Options`, `X-Frame-Options`)
  - Strict RLS Lockdown
- **Deployment:** Render (หรือรันแบบ Localhost)

### 1.3 Database & BaaS (ฐานข้อมูลและคลาวด์)

- **Provider:** Supabase
- **Database:** PostgreSQL
- **Storage:** Supabase Storage (เก็บรูปภาพใน Bucket `product-images` แบบ Public)
- **Security Features:** Row Level Security (RLS) ปกป้องข้อมูล — อนุญาตเฉพาะ SELECT จากการร้องขอภายนอก บังคับให้การเขียนข้อมูลทั้งหมด (รวมถึงแก้ไข Profile Username/Avatar) ต้องผ่าน Service Role ของฝั่ง Backend เท่านั้น เพื่อบังคับใช้ Zero-Trust Architecture 100%

---

## 2. Core Features & Capabilities (ฟีเจอร์หลัก)

### 2.1 User Authentication & Profile (ระบบโปรไฟล์และความปลอดภัย)

- **Registration/Login/Recovery:** 
  - เข้าสู่ระบบและสมัครสมาชิกด้วยอีเมลรหัสผ่าน และระบบ Google Single Sign-On (OAuth) ผ่าน Supabase Auth
  - สมัครสมาชิกใหม่พร้อมระบบรอตรวจสอบ (Email Confirmation View) ป้องกันการนำกลับไปหน้าแรกทันทีเพื่อเสริม UX ให้ผู้ใช้งานไปยืนยันตัวตนในอีเมล
  - ระบบกู้คืนรหัสผ่าน (Forgot Password / Reset Password) แบบ Secure Flow เต็มรูปแบบ (อีเมลลิงก์ใช้งานได้ครั้งเดียว)
- **Login Flow UX (Redirect Persistence):** รองรับระบบส่งกลับไปยังหน้าล่าสุดก่อนถูกบล็อกสิทธิ์ (เช่น ส่งไปชำระเงิน) ผ่านพารามิเตอร์ `?next=/payment` ผสมผสานกับการประทับค่าลง `sessionStorage` ภายใต้โหมด `useEffect` (Safe render) เพื่อป้องกันปัญหา Render phase infinite looping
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
- **Image Optimization:** ใช้ `next/image` Component สำหรับ Automatic Image Optimization (WebP, resizing, lazy loading) พร้อม `priority` prop สำหรับรูปที่อยู่ above the fold
- **Image Fallback:** มี placeholder image สำหรับรูปที่ไม่สามารถโหลดได้
- **Additional Info Display:** แสดงข้อมูลเทคนิคหรือรายละเอียดเพิ่มเติมพิเศษ (เช่น วิธีการเลี้ยง, ถิ่นกำเนิด) ในกล่องข้อความสีแดง/ขาวแบบเต็มความกว้าง (Full-width) ใต้รูปภาพสินค้า เพื่อให้ข้อมูลที่ชัดเจนและอ่านง่ายบนทุกอุปกรณ์

### 2.3 Shop Interactions (ระบบค้นหา, ช้อปปิ้ง, ข้อมูลผู้ใช้)

- **Search:** ระบบค้นหาข้อมูล Dropdown เจาะจงด้วยชื่อแบบเรียลไทม์ และเลื่อนหน้าจอไปหาการ์ดสินค้านั้นอัตโนมัติ รวมถึงการกระจายผลลัพธ์ผ่านพารามิเตอร์ URL (`/?search=query`) เพื่อกรองสินค้าในหน้าแรกหลักทั้งหมดอย่างรวดเร็ว (มีแถบบอกสถานะเลิกค้นหา)
- **Wishlist:** ระบบกดหัวใจรายการโปรด (sync กับ Backend สำหรับ logged-in users, localStorage สำหรับ guests)
- **Shopping Cart (Anonymous Usage):** ตะกร้าสินค้า Slide-in อนุญาตให้ลูกค้าทั่วไป (Guest) กดหยิบสินค้าคำนวณราคาแบบลื่นไหล โดยฝังข้อมูลใน `localStorage` ไว้ข้ามมื้อ ข้ามวัน ระบบจะมาขอให้ล็อกอินเฉพาะจังหวะที่กดปุ่ม "ชำระเงิน" เท่านั้น พร้อมฟังก์ชัน `cartLoading` ดึงข้อมูลเก่าแบบไร้รอยต่อ
- **Access Guard:** ต้องเป็นสมาชิกและเข้าสู่ระบบเท่านั้นที่จะสามารถกดหัวใจหรือทำรายการผูกออเดอร์ เพื่อปกป้องฐานข้อมูล แต่จุดแวะชมหรือใส่ตะกร้านำเสนอแบบไร้ขีดจำกัด

### 2.4 Checkout & Payment (ระบบชำระเงิน)

- **PromptPay QR Integration:** สร้าง EMVCo QR Payload ตรงจากฝั่ง Rust Backend (ไม่พึ่ง API ภายนอก) โดยใช้เบอร์ PromptPay + ยอดชำระเงินเพื่อ generate Dynamic QR Code ตามมาตรฐาน BOT PromptPay (CRC16-CCITT) รองรับ Idempotent Payment เพื่อป้องกันการสร้าง QR ซ้ำซ้อน
- **QR Slip Design:** หน้าชำระเงินแสดง QR Code ในรูปแบบสลิป Thai QR Payment สมจริง ประกอบด้วย:
  - Header แบรนด์ "Thai QR Payment" พร้อม Logo PromptPay
  - ข้อมูลชื่อบัญชีรับเงิน (Account Name), Order ID, และยอดชำระเงิน
  - QR Code ขนาดใหญ่ชัดเจนสำหรับสแกนจ่ายผ่านแอปธนาคาร
  - ปุ่ม "💾 บันทึกสลิป" ใช้ `html2canvas` แปลงสลิปทั้งส่วนเป็นรูป PNG คุณภาพสูงสำหรับดาวน์โหลด
- **Confirm Transfer:** ปุ่มยืนยันการโอนเงิน อัปเดตสถานะ Order เป็น `confirming` และสร้าง Notification แจ้ง Admin อัตโนมัติ
- **Checkout Fields (Shipping Details):** เพิ่มฟอร์มกล่องให้กรอกที่อยู่สำหรับจัดส่งสินค้าและผู้รับบนหน้า Checkout อย่างครบถ้วน ซึ่งดึงข้อมูลจาก Profile ผู้ใช้มาตั้งต้นให้ทันที
- **LCP Optimized Payment Page:** หน้าชำระเงินถูกออกแบบให้แสดง Order Summary (text) ก่อน QR Code เพื่อลด Largest Contentful Paint (LCP) จาก ~18 วินาที เหลือ ~1 วินาที พร้อม Loading Skeleton ระหว่างโหลดหน้า
- **Transaction Flow:** ใช้ "การแจ้งโอนผ่าน Facebook" เพิ่ม Touchpoint เพื่อให้ผู้ดูแลร้านค้า (แอดมิน) ช่วยตรวจสอบความถูกต้องและคอนเฟิร์มก่อนแพ็คของลงกล่อง
- **Payment Migration (Omise → Local):** ระบบชำระเงินถูกย้ายจากการพึ่งพา Omise API มาเป็นการสร้าง QR Payload ภายใน Rust Backend ทั้งหมด ลด External Dependency, ลด latency, และตัดค่าใช้จ่าย API ออก พร้อมลบ Omise environment variables, webhook endpoint, CSP rules, และ next/image remotePatterns ที่ไม่จำเป็นออกทั้งหมด

### 2.5 Admin Control Panel (ระบบควบคุมและบันทึกสำหรับผู้ดูแล)

- **Product/Order Management:** Dashboard อนุมัติสิทธิ์สำหรับ `role: admin`
- **Centralized Security (Lockdown):** การเพิ่ม ลบ หรือแก้ไขข้อมูลของ Products และ Orders ถูกย้ายจาก Frontend ไปจัดการผ่าน Rust Backend 100% เพื่อเข้ารหัสความปลอดภัย ฝ่าด่าน 2FA
- **Image Upload via Backend:** Admin อัปโหลดรูปสินค้าแบบ Base64 → Backend แปลงและอัปโหลดเข้า Supabase Storage ให้อัตโนมัติ
- **Analytics:** สรุปยอดขาย, จำนวนคำสั่งซื้อ (วันนี้/เดือนนี้/ทั้งหมด) และสินค้ายอดฮิต (Top 5)
- **Real-Time Admin Notifications:** แจ้งเตือนแอดมินทันทีที่มีผู้ใช้ยืนยันการชำระเงิน (Confirm Payment) โดยบันทึกลงฐานข้อมูล `notifications` และรอพิจารณาออเดอร์
- **Tracking Updates:** อัปเดตสถานะขนส่งพัสดุ (Tracking Numbers) ลงระบบให้ลูกค้าตรวจสอบได้ รองรับ Carrier หลายค่าย:
  - **Thailand Post** — ลิงก์ไปยัง track.thailandpost.co.th
  - **Flash Express** — ลิงก์ไปยัง flashexpress.com
  - **KEX Express (Kerry)** — ลิงก์ไปยัง kex-express.com (อัปเดตจาก Kerry ตาม Rebranding)
  - **J&T Express** — ลิงก์ไปยัง jtexpress.co.th
  - **Ninja Van** — ลิงก์ไปยัง ninjavan.co/th
  - **DHL Express** — ลิงก์ไปยัง dhl.com
  - **อื่นๆ (Other)** — กรอกชื่อ Carrier เอง
- **Flexible Product Fields:** รองรับฟิลด์ `additional_info` (ข้อมูลเพิ่มเติม) สำหรับแนบรายละเอียดพิเศษใต้รูปภาพสินค้า
- **Audit Logging System:**
  - เก็บบันทึกประวัติการเปลี่ยนแปลงข้อมูลทั้งหมดของร้านค้า (Audit Log)
  - ติดตามว่า Admin คนใด (User ID), ช่วงเวลาไหน, ทำ Action อะไร (เช่น CREATE_PRODUCT, UPDATE_ORDER, 2FA_RE_SETUP) ไว้ตรวจสอบย้อนหลังได้

### 2.6 UI/UX Design (การออกแบบส่วนผู้ใช้)

- **Theme & Graphics:** ธีมป่าไม้ "Siwabeetle Forest" (ดำ/เขียว/ทอง), งานออกแบบ Glassmorphism พรีเมียม และ Animation นุ่มนวลตลอดการใช้คลิก
- **Optimised Images:** ใช้ `next/image` Component สำหรับ Automatic WebP conversion, resizing, lazy loading พร้อม `priority` preload สำหรับ above-the-fold images, Image fallback placeholder และ onError handling
- **Responsive Web:** รองรับการใช้งานมือถือ, แท็บเล็ต, PC อย่างสมบูรณ์แบบ
- **Explicit Error Handling (Inline Form Errors):** เพิ่ม UX โดยการแสดงข้อความตีกลับสีแดงแจ้งเตือนใกล้กับจุดพิมพ์ input/ปุ่มกดทันทีที่ใส่รหัสผิด ลดการพึ่งพา Toast เล็กๆ ที่ปลิวหายไปเองได้
- **Toast Notifications:** ระบบแจ้งเตือนแบบ slide-in พร้อม auto-dismiss
- **Loading States:** Shimmer Skeleton Components (`ProductGridSkeleton`, `ProfileSkeleton`, `OrderListSkeleton`) สำหรับหน้า Home, Profile, Wishlist และ Payment — แทนที่ Spinner ทั้งหมด ให้ loading state มีโครงร่างสอดคล้องกับเนื้อหาจริง (`animate-pulse` + `bg-white/[0.07]`)
- **Custom 404 Page:** หน้า Not Found พรีเมียมธีมป่า Siwabeetle — ครอบเต็มจอ (`fixed inset-0 z-[9999]`) ปิดทับ Navbar ตกแต่งด้วย Firefly Canvas Animation (หิ่งห้อย 35 ตัว), Floating Leaves (🍃 ร่วงจากบน), Animated Beetle (🪲 ลอยขึ้นลง), Gradient-shifting 404 text ขนาดใหญ่ และปุ่ม "กลับหน้าแรก" + "ย้อนกลับ"
- **Order Tracking Timeline:** แสดงสถานะคำสั่งซื้อแบบ Visual Timeline (Pending → Confirmed → Shipped → Delivered) พร้อม connector lines และ pulse animation บน active step รองรับ Mobile Responsive ด้วย `align-items: flex-start` + centered labels เพื่อป้องกันปัญหา connector เลื่อนเมื่อ text มีความยาวต่างกัน
- **QR Slip Save:** ปุ่ม "💾 บันทึกสลิป" บนหน้า Payment แปลง Thai QR Payment slip ทั้ง DOM element เป็นรูปภาพ PNG คุณภาพสูง (scale 2x) ผ่าน `html2canvas` ดาวน์โหลดอัตโนมัติตั้งชื่อไฟล์: `siwabeetle-payment-{orderId}.png`

---

## 3. Performance Optimization (การเพิ่มประสิทธิภาพ)

### 3.1 LCP Optimization (Largest Contentful Paint)

| Metric | ก่อนปรับ | หลังปรับ |
|--------|---------|---------|
| **Real Experience Score** | 70 | 91 |
| **LCP (Overall)** | 18.19s | 3.38s → ~2.5s |
| **FCP** | 1.25s | 0.92s |
| **`/` LCP** | 1.25s | 1.14s ✅ |
| **`/payment` LCP** | 18.19s | 4.16s → ลดลงต่อ |

### 3.2 เทคนิคที่ใช้

- **Payment Page Restructuring:** ย้าย Order Summary (text) ให้แสดงก่อน QR Code ทำให้ LCP element เป็น text (~1s) แทน QR image (~18s)
- **`next/image` Adoption:** เปลี่ยน `<img>` ทุกตัวเป็น `next/image` เพื่อ Automatic WebP, resizing, lazy loading
- **Image Priority Preloading:** เพิ่ม `priority` prop ให้ 4 ProductCards แรกบนหน้าแรกเพื่อ preload above-the-fold images
- **Remote Image Config:** เพิ่ม `images.remotePatterns` ใน `next.config.ts` สำหรับ Supabase Storage
- **Payment Skeleton (`loading.tsx`):** Shimmer animation แสดงทันทีก่อน page JS โหลดเสร็จ ลด perceived load time
- **Cart Hydration Guard (`cartLoading`):** ป้องกัน "ไม่มีสินค้า" flash ระหว่างโหลด cart จาก localStorage

### 3.3 Redis Caching Strategy

- **Two-Tier JWKS Caching:** แคช Public Key ของ Supabase ไว้สองระดับคือ 1) Memory (ไม่มี I/O delay) 2) Redis (ใช้ร่วมกันทั่วทั้งคลัสเตอร์) ลดการยิง HTTP ไป Supabase `jwks.json` ตอน Verify Token
- **Product Catalog Cache:** เก็บข้อมูลสินค้าหน้าแรก แยกแยะตามโหมด `all`, `category:{name}`, และ `id:{uuid}` มี TTL สูงสุด 5 นาที เพื่อลดภาระของ PostgreSQL ในหน้าเว็บไซต์ที่มีผู้เยี่ยมชมมากที่สุด
- **Wishlist Cache:** แคชรายการโปรดต่อ User (`wishlist:{user_id}`) TTL 300 วินาที พร้อม Cache Invalidation อัตโนมัติเมื่อมีการ Add หรือ Remove — ลดภาระ PostgreSQL ในส่วน GET /wishlist
- **Orders Cache:** แคชประวัติออเดอร์ต่อ User (`orders:{user_id}`) TTL 300 วินาที พร้อม Invalidation อัตโนมัติเมื่อสร้างออเดอร์ใหม่, ยืนยันการโอน, หรือ Admin อัปเดตสถานะ
- **Distributed Rate Limiting:** ย้าย Rate Limiting state จาก In-Memory `DashMap` ไปเป็น Redis Fixed Window Counter (`ratelimit:{kind}:{ip}:{minute}`) ทำให้ทุก Instance นับโควต้ารวมกันได้ถูกต้องเมื่อ Render Scale หลาย Instance — ยังคง DashMap เป็น Fallback หาก Redis ล่ม
- **Optional Failsafe Architecture:** โค้ดถูกออกแบบให้ Redis เป็นเพียง `Option<ConnectionManager>` หาก Server ไม่สามารถเชื่อมต่อ Redis ได้ ไม่ว่ากรณีใด ระบบจะแค่แสดง Warning แล้วข้ามการดึง/เขียนข้อมูล Redis โดยอัตโนมัติ ทำให้เว็บสามารถทำงานต่อได้ 100% โดยไม่ล่ม (Panic)

---

## 4. Database Schema (Supabase PostgreSQL)

| ชื่อตาราง             | รายละเอียดข้อมูล                                  | คอลัมน์สำคัญ (Key Fields)                                                   |
| :-------------------- | :------------------------------------------------ | :-------------------------------------------------------------------------- |
| `profiles`            | ข้อมูลผู้ใช้, สิทธิ์เข้าถึง และรหัสลับความปลอดภัย | `id`, `username`, `email`, `role`, `totp_enabled`, `totp_secret`            |
| `products`            | รายการสินค้าร้าน Siwabeetle                       | `id`, `name`, `category`, `price`, `image`, `stock`, `description`, `additional_info`, `is_featured`, `is_new`, `is_bestseller`, `gallery_images` |
| `orders`              | ประวัติใบเสร็จสั่งซื้อและสถานะพัสดุ               | `id`, `order_id` (UUID), `user_id`, `subtotal`, `shipping`, `total`, `status`, `tracking_number`, `note`, `payment_amount`, `paid_at` |
| `order_items`         | รายละเอียดสินค้าย่อยในบิลแต่ละใบ                  | `id`, `order_id`, `product_id`, `product_name`, `price`, `quantity`, `subtotal` |
| `delivery_info`       | ที่อยู่จัดส่งลูกค้า                               | `id`, `user_id`, `full_name`, `phone`, `address`, `note`                    |
| `wishlist`            | คอลเลกชันสินค้ากดหัวใจของลูกค้า                   | `id`, `user_id`, `product_id`                                               |
| `stock_notifications` | การลงทะเบียนอีเมลรอสินค้า                         | `id`, `email`, `product_id`, `notified`, `notified_at`                      |
| `notifications`       | แจ้งเตือนแบบ Real-time (เช่น ยืนยันโอนเงิน)         | `id`, `user_id` (null=admin), `title`, `message`, `order_id`, `is_read`     |
| `audit_logs`          | ประวัติการเปลี่ยนแปลงข้อมูลของฝั่ง Admin          | `id`, `admin_id`, `action`, `target_type`, `target_id`, `details`, `ip_address` |

### 4.1 Triggers & Functions

| ชื่อ | รายละเอียด |
|------|-----------|
| `handle_new_user()` | สร้าง Profile อัตโนมัติเมื่อ user สมัครใหม่ผ่าน Supabase Auth |
| `update_updated_at()` | อัพเดท timestamp `updated_at` อัตโนมัติเมื่อมีการแก้ไขข้อมูลในตาราง `profiles`, `products`, `orders` |

### 4.2 Row Level Security (RLS) Policies

| ตาราง | Policy | สิทธิ์ |
|-------|--------|--------|
| `profiles` | SELECT ทุกคน, INSERT/UPDATE เฉพาะเจ้าของ | Public Read, Owner Write |
| `products` | SELECT ทุกคน, ALL เฉพาะ admin | Public Read, Admin Write |
| `orders` | SELECT/INSERT เจ้าของ, SELECT/UPDATE admin | Owner Read/Write, Admin Full |
| `order_items` | SELECT/INSERT ตามเจ้าของ order, SELECT admin | Owner Read, Admin Read |
| `delivery_info` | ALL เฉพาะเจ้าของ | Owner Full |
| `wishlist` | ALL เฉพาะเจ้าของ | Owner Full |
| `stock_notifications` | INSERT ทุกคน, SELECT admin | Public Insert, Admin Read |
| `notifications` | SELECT/UPDATE เจ้าของ, ALL admin | Owner Read, Admin Full |

---

## 5. API Endpoints

### Public Routes
| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/v1/products` | ดึงรายการสินค้าทั้งหมด (filter by `?category=`) |
| GET | `/api/v1/products/:id` | ดึงสินค้าตาม ID |
| POST | `/api/v1/notifications/stock` | สมัครรับแจ้งเตือนสินค้ากลับมามีสต็อก |
| GET | `/health` | Health check |

### Authenticated Routes (ต้อง Bearer Token)
| Method | Path | Description |
|--------|------|-------------|
| GET/PUT | `/api/v1/profile` | ดึง/แก้ไขโปรไฟล์ |
| GET/POST | `/api/v1/orders` | ดูประวัติ/สร้างคำสั่งซื้อ |
| GET | `/api/v1/orders/:order_id` | ดูรายละเอียดคำสั่งซื้อ |
| GET/POST | `/api/v1/delivery` | ดู/บันทึกข้อมูลจัดส่ง |
| GET/POST | `/api/v1/wishlist` | ดู/เพิ่มรายการโปรด |
| DELETE | `/api/v1/wishlist/:product_id` | ลบรายการโปรด |
| POST | `/api/v1/payment/promptpay` | สร้าง QR Code PromptPay (generate payload จาก Rust) |
| POST | `/api/v1/orders/:order_id/confirm-transfer` | ยืนยันการโอนเงิน (อัปเดตสถานะ Order + แจ้งเตือน Admin) |
| GET | `/api/v1/notifications` | ดึงรายการแจ้งเตือนของผู้ใช้ (Admin ดูทั้งหมด) |
| PUT | `/api/v1/notifications/:id/read` | อ่านแจ้งเตือนแล้ว (mark as read) |

### Admin Routes (ต้อง Bearer Token + role: admin + 2FA)
| Method | Path | 2FA Required | Description |
|--------|------|:---:|-------------|
| PUT | `/api/v1/admin/stock/:id` | ✅ | อัปเดตสต็อก |
| POST | `/api/v1/admin/products` | ✅ | เพิ่มสินค้า |
| PUT | `/api/v1/admin/products/:id` | ✅ | แก้ไขสินค้า |
| DELETE | `/api/v1/admin/products/:id` | ✅ | ลบสินค้า |
| GET | `/api/v1/admin/orders` | ✅ | ดูคำสั่งซื้อทั้งหมด |
| GET | `/api/v1/admin/orders/:order_id` | ✅ | ดูรายละเอียดคำสั่งซื้อ (พร้อม items) |
| PUT | `/api/v1/admin/orders/:order_id` | ✅ | อัปเดตสถานะ/tracking/carrier |
| DELETE | `/api/v1/admin/orders/:order_id` | ✅ | ลบคำสั่งซื้อ (พร้อม Audit Log) |
| GET | `/api/v1/admin/analytics` | ✅ | สรุปยอดขาย |
| GET | `/api/v1/admin/audit-logs` | ✅ | ดูประวัติ audit |
| POST | `/api/v1/admin/2fa/setup` | ✅* | ตั้งค่า 2FA (ต้องยืนยัน TOTP เดิมถ้าเปิดไว้แล้ว) |
| POST | `/api/v1/admin/2fa/verify` | ❌ | ยืนยันรหัส 2FA (ผูกกับ profile) |
| POST | `/api/v1/admin/2fa/check` | ❌ | ตรวจสอบรหัส TOTP 6 หลัก → สร้าง Redis Session 30 นาที |
| POST | `/api/v1/admin/2fa/logout` | ❌ | ลบ 2FA Session จาก Redis |


---

## 6. Frontend File Structure

```
frontend/src/
├── app/
│   ├── layout.tsx              # Root layout (SEO metadata, fonts, CSP, SpeedInsights)
│   ├── globals.css             # Global CSS (ย้ายมาใช้ Tailwind directives และ base layers)
│   ├── page.tsx                # หน้าหลัก (Product catalog + ProductGridSkeleton loading)
│   ├── not-found.tsx           # Custom 404 page (Firefly canvas + animated beetle + gradient text)
│   ├── auth/
│   │   ├── login/page.tsx      # หน้าเข้าสู่ระบบ
│   │   └── register/page.tsx   # หน้าสมัครสมาชิก
│   ├── payment/
│   │   ├── page.tsx            # หน้าชำระเงิน PromptPay QR (Thai QR slip + Save PNG + LCP optimized)
│   │   └── loading.tsx         # Shimmer skeleton ระหว่างโหลดหน้า
│   ├── products/
│   │   └── [id]/page.tsx       # หน้ารายละเอียดสินค้า
│   ├── profile/page.tsx        # หน้าโปรไฟล์ + Admin Dashboard (ProfileSkeleton loading)
│   └── wishlist/page.tsx       # หน้ารายการโปรด (OrderListSkeleton loading)
├── components/
│   ├── Header.tsx              # Navbar + ค้นหา + user menu
│   ├── Footer.tsx              # Footer (Facebook link, copyright)
│   ├── ProductCard.tsx         # การ์ดสินค้า (next/image, priority prop, stock indicator)
│   ├── CartSidebar.tsx         # ตะกร้าสินค้า slide-in
│   ├── Toast.tsx               # ระบบแจ้งเตือน
│   ├── ClientProviders.tsx     # Provider wrapper (Auth, Cart, Wishlist, Toast)
│   └── shared/
│       └── skeletons/
│           └── index.tsx       # Skeleton components (ProductCardSkeleton, ProductGridSkeleton, OrderItemSkeleton, OrderListSkeleton, ProfileSkeleton)
├── hooks/
│   ├── useAuth.tsx             # Auth context (Supabase Auth + Profile management)
│   ├── useCart.tsx              # Cart context (localStorage + stock sync + cartLoading)
│   └── useWishlist.tsx         # Wishlist context (Backend sync / localStorage fallback)
├── lib/
│   ├── api/                    # Domain-based API modules (Clean Architecture)
│   │   ├── client.ts           # Shared infrastructure (apiFetch, getAuthHeaders, TOTP session)
│   │   ├── products.ts         # fetchProducts, fetchProduct
│   │   ├── orders.ts           # createOrder, fetchOrders, fetchOrder
│   │   ├── payment.ts          # generatePromptPayQR, confirmTransfer
│   │   ├── delivery.ts         # fetchDeliveryInfo, upsertDeliveryInfo
│   │   ├── wishlist.ts         # fetchWishlist, addToWishlist, removeFromWishlist
│   │   ├── profile.ts          # fetchProfile, updateProfile
│   │   ├── notifications.ts    # fetchAppNotifications, markNotificationAsRead, subscribeStockNotification
│   │   ├── admin/
│   │   │   ├── products.ts     # adminCreateProduct, adminUpdateProduct, adminDeleteProduct, adminUpdateStock
│   │   │   ├── orders.ts       # adminFetchOrders, adminGetOrder, adminUpdateOrder, adminDeleteOrder
│   │   │   ├── analytics.ts    # adminFetchAnalytics
│   │   │   └── two-factor.ts   # admin2FASetup, admin2FAVerify, admin2FACheck, admin2FALogout
│   │   └── index.ts            # Barrel re-export (backward compatible — import from '@/lib/api' ยังใช้ได้)
│   └── supabase.ts             # Supabase client initialization
└── types/
    └── index.ts                # TypeScript type definitions
```

---

## 7. Backend File Structure (Clean Architecture Pattern)

```
backend/src/
├── main.rs         # Entry point (Axum router, CORS, API wiring, server startup)
├── config.rs       # Typed configuration struct (ศูนย์รวม Environment Variables)
├── errors.rs       # Centralized AppError (แปลง Internal/DB Error ไม่ให้ Leak ออกไปสู่ Client)
├── state.rs        # AppState สำหรับแชร์ Database Pool และ Config ไปยัง Handlers
├── domain/         # Domain Layer: Core Entities (อิสระจาก DB) และ Repository Interfaces/Traits
├── application/    # Application Layer: Use Cases บรรจุ Business Logic (แยก 1 งานต่อ 1 ไฟล์)
├── infrastructure/ # Infrastructure Layer: บริหารส่วนประกอบนอกเหนือจาก Business Logic หลัก
│   ├── database/   # Database Implementations (SQLx) สำหรับต่อกับ PostgreSQL
│   ├── http/       # HTTP Transport Layer รวบรวมข้อมูลเกี่ยวข้องกับเส้นทางข้อมูล HTTP ทั้งหมด (handlers, middleware, routers, schemas)
│   └── services/   # บริการภายนอกและ 3rd Party APIs ตัวอย่างเช่น `promptpay_qr.rs`
```

### 7.1 HTTP Layer (`infrastructure/http/`)
| กลุ่มข้อมูล | ความรับผิดชอบ |
|-------------|---------------|
| `products.rs` | ดึงรายการสินค้า, สินค้ารายตัว |
| `orders.rs` | สร้างคำสั่งซื้อ, ดูประวัติ, ดูรายละเอียด |
| `admin.rs` | CRUD สินค้า, จัดการออเดอร์, Analytics, 2FA, Audit Logs |
| `payment.rs` | สร้าง PromptPay QR Payload (EMVCo standard, generate locally) + ยืนยันการโอนเงิน |
| `profile.rs` | ดู/แก้ไขโปรไฟล์ผู้ใช้ |
| `delivery.rs` | CRUD ที่อยู่จัดส่ง |
| `wishlist.rs` | CRUD รายการโปรด |
| `notifications.rs` | จัดการเรื่องแจ้งเตือน (รอสินค้ามีสต็อก, In-App Notifications ดึงรายการ/mark as read) |

---

## 8. Workarounds & Technical Decisions (สถาปัตยกรรมและการตัดสินใจทางเทคนิค)

- **Image Migration to Supabase Storage:** จากอดีตที่แพ็คก้อนภาพเป็น Base64 String ฝังใน Database ระบบได้ทำ Migration โยกย้ายรูปไปใส่ใน Supabase Storage Bucket (`product-images` แบบ Public) ทำให้โครงสร้างฐานข้อมูลเบาขึ้น
- **Zero-Trust Backend via RLS:** จากเดิมที่ใช้ Frontend ติดต่อฐานข้อมูลตรง ได้ทำ Database Lockdown จำกัด Read-only ป้องกัน Client-side injection ทุกคำสั่งเปลี่ยนข้อมูลถูกบังคับให้วิ่งผ่าน Rust Backend + Supabase Service_Role Key เท่านั้น
- **AGENTS.md & Clean Architecture 100%:** ฝั่ง Backend ถูกอัปเกรดเป็น Clean Architecture เต็มรูปแบบ แยก `domain/`, `application/`, และ `infrastructure/` ออกจากกันชัดเจน (ลบโฟลเดอร์ `models/` แบบเก่าทิ้งทั้งหมด) เพื่อให้ Business Logic บริสุทธิ์และสามารถทำ Unit Test ได้ง่ายขึ้น และไร้คำสั่ง `unwrap()` ในระดับ Production Code ป้องกัน Server Panic
- **Thin Handlers:** โฟลเดอร์ `handlers/` ปัจจุบันทำหน้าที่เพียงรับ HTTP Request และโยกงานต่อไปยัง `application/use_cases/` 
- **Centralized AppError:** ปรับการทำงานของการขว้าง Error เป็น `AppError` ส่วนกลาง เพื่อให้ HTTP Response มีมาตรฐานเดียวกัน และซ่อนเร้น Error Log จริงของ Database บน Backend ไม่ให้ส่งถึง Client
- **CORS & CSP Handling:** นำไปใช้จริงอย่างเข้มงวด
  - **CORS บน Axum:** จำกัดเฉพาะระบุโดเมน (ผ่าน `ALLOWED_ORIGINS`) ไม่เปิด Any ป้องกันการดึงข้อมูลจากเว็บเถื่อน
  - **CSP บน Next.js:** ล็อก `img-src` แบบชี้เจาะจงไปที่ `*.supabase.co` รวมถึงล็อก `connect-src` เฉพาะ Server ของระบบ ปิดช่องโหว่ XSS ระดับสูง
- **DDoS & Brute Force Protection (Rate Limiting):** เขียน Custom Middleware บน Axum ทำงานคู่กับ In-memory store `dashmap` มัดรวมกับ `governor` crate (แทนที่ tower_governor เนื่องจากปัญหาติด Compatibility กับ Axum 0.7) แบ่งโควต้า Global (100 ครั้ง/นาที) และ Strict สำหรับหน้า Sensitive อย่าง Payment/Admin (20 ครั้ง/นาที) บล็อกตาม IP
- **Security Headers Injection:** ซ้อน Layer ป้องกัน Clickjacking และ MIME-sniffing ลงในทุก API response ของ Backend (`X-Content-Type-Options` และ `X-Frame-Options`)
- **PromptPay Phone Security:** เบอร์ PromptPay จำกัดอยู่ใน Rust Backend Environment Variables ป้องกันข้อมูลส่วนตัวรั่วออกจาก Client-side
- **Supabase JWT ES256 Migration:** Backend `auth.rs` รองรับ Asymmetric JWT (ES256) โดยดึง Public Key จาก JWKS Endpoint (`.well-known/jwks.json`) มาแคชอัตโนมัติ พร้อม fallback กลับเป็น HS256 ถ้าจำเป็น
- **2FA Re-setup Protection:** ป้องกันการตั้งค่า 2FA ใหม่โดยไม่ได้รับอนุญาต — ต้องยืนยันรหัส TOTP ปัจจุบันก่อนจึงจะสร้าง QR ใหม่ได้ เมื่อ setup ใหม่ ระบบจะ reset `totp_enabled = false` บังคับให้ verify รหัสใหม่
- **Encrypted 2FA Secrets (AES-256-GCM):** รหัสผ่าน `totp_secret` ในตาราง `profiles` จะไม่ถูกเก็บเป็น Plaintext อีกต่อไป แต่จะถูกเข้ารหัสผ่านอัลกอริทึม AES-256-GCM ฝั่ง Rust ก่อนโยนลง Database และใช้ตัวแปร `TOTP_ENCRYPTION_KEY` ใน `.env` เป็นเครื่องถอดรหัส (แม้ Database หลุด แฮกเกอร์ก็ไม่สามารถเอา Secret ไปเจนโค้ด 2FA ได้) พร้อมระบบ Explicit Error Handling คืนค่า `HTTP 500` และ Logging ทันทีหากถอดรหัสล้มเหลวเพื่อป้องกัน Silent Failures บน Production
- **Unblocking 2FA Prompt Flow (Auto-retry):** ปรับปรุง UX สำหรับเครื่องมือ Admin ให้ลื่นไหล ระบบสามารถรับมือกับ HTTP 401 Error อัตโนมัติ โดยใช้ `Promise` + `setTimeout` ป้องกัน Browser บล็อก Popup แจ้งเตือนรหัส TOTP หากใส่รหัสถูกต้องโค้ดจะส่ง Request ที่สองและทำงานได้ประดุจไม่มีสะดุด ช่วยรักษากราฟกการทำงาน (UX) และความปลอดภัยสูง (Security) ได้ในเวลาเดียวกัน
- **TOTP Code Auto-expiry:** รหัส TOTP ที่เก็บใน localStorage จะถูกลบอัตโนมัติหลัง 60 วินาที และถูกลบทันทีถ้า retry ไม่สำเร็จ ป้องกันรหัสหมดอายุสร้าง 401 error ซ้ำ
- **Strict Stock Guard (Cart & Checkout):** ป้องกันปัญหาสินค้าติดลบ — หน้าตะกร้ามีการ Sync สต๊อกล่าสุดจาก Backend เสมอเวลากดเพิ่มสินค้า และฝั่ง Rust มี Double-check แจ้งเตือนหากของหมดกะทันหัน (`rows_affected = 0`) ระบบจะ Rollback ธุรกรรมอัตโนมัติ
- **Profile RLS Enforced:** ปิดช่องโหว่การยิง API ตรงเข้า Supabase จากหน้าบ้านไปยังตาราง Profiles โดยบังคับฟังก์ชันเปลี่ยนชื่อและรูปโปรไฟล์ให้อัปเดตผ่าน Rust Backend แทนเพื่อความปลอดภัย
- **Stale Closure Prevention:** ปรับการอัปเดต State ของระบบตะกร้าและรายการโปรด (Wishlist) โดยใช้ Functional Updates ใน React Hooks เพื่อเลี่ยงปัญหาข้อมูลผิดพลาดเวลากดปุ่มต่อเนื่องอย่างรวดเร็ว (Race conditions)
- **Secured API Payload:** ป้องกันปัญหารหัสลับรั่วไหล โดยใช้ `#[serde(skip_serializing)]` ควบคุม Rust Model โมเดลของ Profile เพื่อปิดกั้นการแนบ `totp_secret` ลงใน JSON Response
- **Idempotent SQL Schema:** ปรับปรุงสคริปต์ `schema.sql` ให้เคลียร์ Policy และ Trigger ตัวเก่าออกก่อนเสมอ (`DROP ... IF EXISTS`) ก่อนที่จะ `CREATE` ใหม่ ทำให้สามารถรันทับกี่รอบก็ได้บน Supabase SQL Editor โดยไม่เจอ Error ซ้ำซ้อน
- **LCP Optimization for Payment Page:** ย้าย QR code generation ให้เป็น async (ไม่บล็อค render) และให้ Order Summary text แสดงก่อน QR image เพื่อให้ LCP element เป็น text ที่แสดงผลได้ทันที แทน QR image ที่ต้องรอ API response
- **Cart Hydration Guard:** เพิ่ม `cartLoading` state ใน `useCart` hook เพื่อป้องกันปัญหา "ไม่มีสินค้าในตะกร้า" แว็บขณะ localStorage ยังไม่โหลดเสร็จ
- **Request Loop Prevention (Stability Fix):** แก้ไขปัญหา Infinite Request Loop ในหน้า Profile โดยเปลี่ยนการเช็ค Dependency จาก Object `user` เป็น `user.id` เพื่อป้องกัน HTTP 429 Error และลดภาระของเซิร์ฟเวอร์
- **Responsive Layout Optimization:** ปรับปรุงหน้า Product Detail ให้รองรับหน้าจอคอมพิวเตอร์กว้างถึง `1200px` และจัดวางรูปภาพแบบ Top-left เพื่อให้เนื้อหาและปุ่มสั่งซื้ออยู่ในตำแหน่งที่เข้าถึงง่ายที่สุด (Above the fold)
- **Auth Refresh Token Recovery:** ป้องกัน `AuthApiError: Invalid Refresh Token` จากการแสดงผล Error บนหน้าจอ โดยเพิ่มการตรวจ error จาก `getSession()` ใน `useAuth` hook — หาก refresh token หมดอายุหรือ invalid ระบบจะ sign out เงียบๆ และเคลียร์ session ทั้งหมดทันที แทนที่จะ throw error ให้ผู้ใช้เห็น
- **Crypto & TOTP Consolidation:** ย้ายไฟล์ `crypto.rs` (AES-256-GCM encryption) และ `totp.rs` (TOTP generation/verification) จากโฟลเดอร์ `utils/` เข้ารวมอยู่ใน `middleware/` เพื่อให้โครงสร้างของ Backend ตรงตาม AGENTS.md อย่างสมบูรณ์ โดยไม่มีโมดูลนอกเหนือจากที่ระบุไว้
- **Idempotent Payment Generation:** ออกแบบให้ระบบชำระเงิน PromptPay มีการตรวจสอบว่า Order เดิมถูกสร้าง QR ไปแล้วหรือไม่ หากมีระบบจะทำการ Return QR Payload อันเดิมกลับไปให้ Client เพื่อไม่ให้ระบบสร้าง QR ซ้ำซ้อนสำหรับ Order เดิม
- **Payment System Migration (Omise → Local PromptPay):** ตัดการพึ่งพา Omise API ออกทั้งหมด เปลี่ยนไปใช้ `infrastructure/services/promptpay_qr.rs` สำหรับ generate EMVCo QR Payload ตรงจากฝั่ง Rust Backend ข้อดี: (1) ไม่มีค่าใช้จ่าย API (2) ลด latency จากการเรียก 3rd party (3) ลดพื้นผิวโจมตี (attack surface) ของระบบ (4) ไม่ต้องจัดการ webhook signature verification สิ่งที่ถูกลบออก: `OMISE_SECRET_KEY`, `OMISE_WEBHOOK_SECRET` env vars, `/api/v1/webhooks/omise` endpoint, `api.omise.co` จาก CSP/remotePatterns, `webhooks.rs` handler
- **Order Tracking Timeline (Mobile Fix):** แก้ปัญหา connector lines เลื่อนบนมือถือเมื่อ label text มีความยาวต่างกัน — เปลี่ยนจาก `align-items: center` เป็น `flex-start` และ center labels ด้วย `text-align: center` แยก
- **Carrier Rebranding (Kerry → KEX Express):** อัปเดต tracking URL จาก `kerryexpress.com` เป็น `kex-express.com` ตาม rebranding อย่างเป็นทางการ และเปลี่ยนชื่อแสดงผลเป็น "KEX Express (Kerry)" เพื่อให้ลูกค้าจำได้
- **QR Slip Save (html2canvas):** เพิ่มฟีเจอร์บันทึกสลิป Thai QR Payment เป็นรูปภาพ PNG ผ่าน `html2canvas` library — ใช้ `useRef` จับ DOM element ของ slip → render เป็น canvas (scale 2x) → แปลงเป็น data URL → trigger download อัตโนมัติ ช่วยให้ผู้ใช้นำรูปไปเปิดในแอปธนาคารเพื่อสแกนจ่ายได้สะดวก
- **Frontend Styling Migration (Vanilla → Tailwind):** ย้ายระบบออกแบบของแอปพลิเคชันจาก Custom Vanilla CSS (`page.module.css`) ไปเป็น Tailwind CSS Utility Classes ทั้งหมด และฝังค่าสีกราฟิก "Siwabeetle Forest" (แบรนด์ ดำ-ทอง-เขียวป่า) ลงใน `tailwind.config.ts` ลดปัญหา CSS ปะทะกัน (scope collisions) ได้ 100% พร้อมจัดการ Responsive ได้ลื่นไหลขึ้น
- **Backend Clean Architecture Consolidation:** ลบโครงสร้าง Legacy (`handlers/`, `middleware/`, `routes/`, และ `schemas/`) ออกแบบถอนรากถอนโคน และยกทั้งหมดมาทำงานภายใต้กรอบของ `infrastructure/http/` เพื่อให้ระบบเป็น Clean Architecture สมบูรณ์แบบทุกอณู โดยผูก Router ศูนย์กลางสำเร็จและบังคับการเข้าถึงของ HTTP ให้อยู่ถูกที่ทาง สร้าง `application/dtos/` แยก Data Transfer Object ของ Repository เพื่อให้ Application Layer เป็นอิสระจาก Infrastructure ขั้นสูงสุดตามกฎ AGENTS.md
- **Aggressive Garbage Collection:** ลบไฟล์ขยะที่ไม่ได้ใช้จากช่วงแปรเปลี่ยน (Dead Code) อาทิ Package `promptpay-qr` ฝั่ง Frontend, ไฟล์ทดสอบ `.sql` ดัมมี่, สคริปต์ Python โบราณสำหรับจัดการฐานข้อมูล, และไฟล์ log ค้างจ่าย ออกทั้งหมดเพื่อให้พื้นที่เก็บรักษาสะอาดหมดจดและพร้อมต่อยอดฟีเจอร์ใหม่
- **2FA Gateway with Redis Session (Frontend UX Optimization):** ปรับแก้ UX ของหน้า Profile สำหรับ Admin ให้สามารถเข้าหน้า Profile ได้โดยไม่ต้องใส่รหัส 2FA ทันที — ฝั่ง Frontend จะดึงข้อมูลผ่าน User API (`fetchOrders`) แทน Admin API ตอนโหลดหน้า เพื่อไม่ trigger 2FA ส่วนฝั่ง Backend ยังคงบังคับ `require_2fa: true` สำหรับ **ทุก Admin endpoint** (ทั้ง GET และ Mutation) ตามกฎ Zero-Trust — การใส่ 2FA จะถูกบังคับเฉพาะเมื่อ Admin กดไอคอนเข้าเมนู (จัดการสินค้า / ประวัติสั่งซื้อ / ติดตามสินค้า) ผ่าน Frontend `requireAdmin2FA` gate เท่านั้น พร้อม Redis Session 30 นาทีเพื่อไม่ต้องกรอกซ้ำ
- **Search Navigation Pattern (UX Refinement)**: ปรับปรุงระบบช่องค้นหาสินค้าด้านบน (Global Search) ให้เน้นแสดงผลแบบ Jump & Scroll — เมื่อค้นเจอและคลิกที่สินค้า ระบบจะไม่พากระโดดไปหน้า Detail แต่อัตโนมัติพากลับไปหน้า Home (`/`) และเลื่อนลงไปหาสินค้านั้นพร้อมระบบ Animation Highlight จุดสนใจให้โดดเด่นขึ้น
- **React Render-Phase Safe Execution**: แก้ไขการเข้าสู่ Infinite rendering loop (`Maximum update depth exceeded`) บนหน้า Auth Login / Register ด้วยการย้ายตัวแปร `sessionStorage` และ State updates ทั้งหมดเข้าไปอยู่ภายในบล็อก `useEffect` ตามมาตรฐาน Strict Mode ของ React 19 อย่างเคร่งครัด
- **Auth Recovery Clean Implicit Flow**: ใช้มาตรการส่ง URL `#access_token` ในการตั้งรหัสผ่านใหม่ เพื่อให้ `@supabase/ssr` ดัก Token ก่อนถึง `/auth/callback` และรับรองสิทธิ์ Session อัตโนมัติที่หน้า `/auth/reset-password` ปฏิเสธปัญหาการ Redirect ตกหล่นของผู้ใช้ที่เพิ่งคลิกอีเมล
- **Seamless Frontend Architecture Compliance**: ป้องกันการทะลุ Backend โดยตรง (Bypass) ของ Frontend ผ่าน Supabase Client (`supabase.from(..)`) ข้อมูลทั้งหมดอย่าง Products และ Profile ถูกเปลี่ยนการเชื่อมโยงให้ยิง HTTP ผ่าน `/api/v1/..` (Rust) คืนสมดุลการอัปเดตแคช (Redis Cache Invalidation) เข้ากระแสข้อมูลหลักของ Clean Architecture ทุกประการ
- **Wishlist & Orders Redis Caching with Invalidation (2026-04-21):** เพิ่ม Redis Cache Layer สำหรับ GET /wishlist และ GET /orders ด้วย TTL 300 วินาที พร้อมระบบ Cache Invalidation ที่ทำงานอัตโนมัติเมื่อมีการเพิ่ม/ลบรายการโปรด, สร้างออเดอร์, ยืนยันการโอน, หรือ Admin อัปเดตสถานะออเดอร์ — ทำให้ข้อมูลสด 100% โดยไม่ต้องรอ TTL หมด
- **Distributed Rate Limiting via Redis (2026-04-21):** ย้าย Rate Limiting State จาก In-Memory DashMap ไปใช้ Redis Fixed Window Counter เพื่อให้โควต้านับรวมกันได้ถูกต้องเมื่อ Render Scale เป็นหลาย Instance — ยังคง DashMap เป็น Failsafe Fallback
- **Wishlist Stale Closure Fix (2026-04-21):** แก้บั๊ก `toggleWishlist` ใน `useWishlist.tsx` ที่ใช้ Stale Closure ทำให้กดลบรายการโปรดแล้ว UI ไม่อัปเดต (Backend เรียก Add แทน Remove) — แก้โดยเพิ่ม `wishlist` เข้า Dependency Array ของ `useCallback`
- **SQLx Prepared Statement Conflict Fix (2026-04-21):** แก้ปัญหา `prepared statement "sqlx_s_1" already exists` ใน `notifications.rs` โดย Extract Query ซ้ำออกเป็น Helper Function `get_user_role()` และเพิ่ม `statement_cache_capacity(0)` ใน `PgConnectOptions` ของ `main.rs`
- **ESLint Config Added (2026-04-21):** เพิ่ม `.eslintrc.json` และ `"lint": "next lint"` script ใน `package.json` ตาม AGENTS.md standards
- **console.error Monkey-Patch Removed (2026-04-21):** ลบ Global `console.error` override ออกจาก `useAuth.tsx` เพราะเป็น pattern เปราะบาง — `onAuthStateChange` จัดการ Token Refresh failures ได้อย่างถูกต้องแล้ว
- **Redis 0.27 + rustls CryptoProvider Fix (2026-04-21):** Upgrade `redis` crate จาก 0.25.4 เป็น 0.27.6 เพื่อแก้ future-incompatibility warning ของ Rust compiler — redis 0.27 ใช้ `rustls` 0.23 ซึ่งต้องการ `CryptoProvider` ที่ชัดเจน จึงเพิ่ม `rustls = { version = "0.23", features = ["ring"] }` เป็น direct dependency และเรียก `rustls::crypto::ring::default_provider().install_default()` เป็นบรรทัดแรกใน `main()`
- **Vitest Testing Framework (2026-04-24):** เพิ่ม Vitest + React Testing Library + jsdom เป็น Test Runner สำหรับ Frontend พร้อม Smoke Test (`src/__tests__/smoke.test.ts`) ที่ยืนยันว่า environment ทำงานถูกต้อง — เพิ่ม scripts `"test": "vitest run"` และ `"test:watch": "vitest"` ใน `package.json`
- **CI/CD Pipeline (2026-04-24):** สร้าง GitHub Actions Workflow (`.github/workflows/ci.yml`) สำหรับ Continuous Integration ครอบคลุมทั้ง Frontend (`npm ci` → `npm run test` → `npm run build`) และ Backend (`cargo check` → `cargo test` → `cargo audit`) — ทำงานอัตโนมัติเมื่อ push/PR เข้า `main` branch
- **ESLint Status (2026-04-24):** ESLint ใช้งานไม่ได้ชั่วคราวเนื่องจาก Upstream Bug ของ `eslint-plugin-react` กับ Next.js 16 (Circular JSON Structure) — ไม่ใช่ปัญหาของ Codebase เรา ข้ามไปก่อนจนกว่า eslint-config-next จะ fix
- **Clean Architecture Compliance Audit (2026-04-24):** ตรวจสอบ Codebase ทั้งโปรเจกต์ตาม AGENTS SETUP.md ทุกข้อ — ผ่าน 100% ไม่พบ `.unwrap()`, `.expect()` นอก test block, ไม่มี `any` type ใน TypeScript, Handler ไม่มี SQL ตรง, Security Headers ครบ 5/5, Cache Invalidation ครบทุก mutation, Redis เป็น Optional Failsafe
- **notifications.rs Clean Architecture Refactor (2026-04-24):** ลบฟังก์ชัน `get_user_role()` ที่ยิง SQL ตรงใน Handler ออก เปลี่ยนไปใช้ `ProfileDb` ผ่าน `GetProfileUseCase` แทนเพื่อให้เป็นไปตามหลัก Clean Architecture (Domain Layer > Application Layer > Infrastructure Layer)
- **CSP Dev-Mode Fix (2026-04-27):** เพิ่ม `'unsafe-eval'` ใน `script-src` ของ CSP header เฉพาะ `NODE_ENV === 'development'` — React 19 + Next.js 16 dev mode ต้องการ `eval()` สำหรับ callstack debugging ส่วน Production ยังปลอดภัย 100% ไม่มี eval
- **Skeleton Loading Components (2026-04-27):** สร้าง Shared Skeleton Library ที่ `components/shared/skeletons/index.tsx` — ประกอบด้วย `ProductCardSkeleton`, `ProductGridSkeleton` (8 cards), `OrderItemSkeleton`, `OrderListSkeleton`, `ProfileSkeleton` — แทนที่ Spinner เดิมในหน้า Home (ProductGrid), Profile (Layout), Wishlist (Auth + Products) ทุกจุด ใช้ `animate-pulse` + `bg-white/[0.07]` ให้สอดคล้องกับธีม Glassmorphism
- **Custom 404 Page (2026-04-27):** สร้าง `not-found.tsx` แบบ Premium — ครอบเต็มจอ `fixed inset-0 z-[9999]` ทับ Navbar ออกแบบธีมป่ามืด ประกอบด้วย: Canvas-based Firefly Animation (หิ่งห้อย 35 ตัวเรืองแสง), CSS Floating Leaves (🍃🌿☘️🍂), Animated Beetle (🪲 ลอยขึ้นลง), Gradient-shifting 404 text ขนาดใหญ่ (8-14rem responsive), Ambient Glow Orbs พร้อมปุ่ม "กลับหน้าแรก" (Link) และ "ย้อนกลับ" (history.back)
- **Frontend API Domain Refactor (2026-04-27):** แยก `lib/api.ts` (356 บรรทัด) ออกเป็น 13 ไฟล์ตาม Domain ภายใต้ `lib/api/` — `client.ts` (shared apiFetch + auth + TOTP), 7 user domains (products, orders, payment, delivery, wishlist, profile, notifications), 4 admin domains (admin/products, admin/orders, admin/analytics, admin/two-factor) — พร้อม `index.ts` barrel re-export สำหรับ backward compatibility ทำให้ import เดิม `from '@/lib/api'` ยังใช้งานได้ทั้งหมด สอดคล้องกับกฎ AGENTS SETUP.md "1 Use Case = 1 ไฟล์ ทำทั้ง Frontend และ Backend"

---

## 9. Security Headers (next.config.ts)

| Header | Value |
|--------|-------|
| `Content-Security-Policy` | Restrict `img-src` (เฉพาะ Supabase) และ `connect-src` (เฉพาะ Backend/Supabase) ป้องกัน XSS |
| `X-Frame-Options` | DENY |
| `X-Content-Type-Options` | nosniff |
| `Referrer-Policy` | strict-origin-when-cross-origin |

---

## 10. Environment Variables

### Backend (.env)
| Variable | Description |
|----------|-------------|
| `DATABASE_URL` | PostgreSQL connection string |
| `SUPABASE_URL` | Supabase project URL |
| `SUPABASE_JWT_SECRET` | JWT secret สำหรับ HS256 fallback |
| `SUPABASE_SERVICE_KEY` | Service Role Key สำหรับ write operations |
| `HOST` | Server bind address (default: 0.0.0.0) |
| `PORT` | Server port (default: 8080) |
| `PROMPTPAY_PHONE` | เบอร์โทรศัพท์ PromptPay สำหรับรับชำระเงิน |
| `TOTP_ENCRYPTION_KEY` | AES-256-GCM 32-byte hex key สำหรับเข้ารหัส `totp_secret` |
| `REDIS_URL` | (Optional) URL สำหรับเชื่อม Upstash Redis (เช่น `rediss://...`) |

### Frontend (.env.local)
| Variable | Description |
|----------|-------------|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase anonymous key |
| `NEXT_PUBLIC_API_URL` | Backend API URL |

---

## 11. Dependency Versions

### Frontend (package.json)
| Package | Version |
|---------|---------|
| `next` | 16.2.4 |
| `react` / `react-dom` | 19.2.3 |
| `@supabase/supabase-js` | ^2.98.0 |
| `@vercel/speed-insights` | ^2.0.0 |
| `qrcode.react` | ^4.2.0 |
| `html2canvas` | ^1.4.1 |
| `tailwindcss` | ^3.4.1 |
| `typescript` | ^5 |
| `vitest` | ^3.2.1 |
| `@testing-library/react` | ^16.3.0 |

### Backend (Cargo.toml)
| Crate | Version |
|-------|---------|
| `axum` | 0.7 |
| `tokio` | 1 |
| `sqlx` | 0.8 |
| `jsonwebtoken` | 9 |
| `reqwest` | 0.13.2 |
| `totp-rs` | 5.7.0 |
| `governor` | 0.8 |
| `dashmap` | 6 |
| `serde` / `serde_json` | 1 |
| `chrono` | 0.4 |
| `uuid` | 1 |
| `rust_decimal` | 1 |
| `base64` | 0.22.1 |
| `redis` | 0.27.6 |
| `rustls` | 0.23 (ring CryptoProvider) |


---

## 12. Trust Boundaries & Data Flow

เพื่ออธิบายขอบเขตการเข้าถึงข้อมูลของระบบ (Zero-Trust Architecture) การเชื่อมต่อระหว่างแหล่งข้อมูลขอกำหนดรูปแบบให้ชัดเจนดังนี้:

### 12.1 การสื่อสารที่ผ่าน Backend (Rust/Axum)
การกระทำที่มีผลต่อข้อมูลที่มีความท้าทายด้านความปลอดภัย ทรานแซคชันหลัก และการจัดการสิทธิ์ ต้องวิ่งผ่าน Backend เพื่อตรวจสอบผ่าน JWT Auth และ 2FA เท่านั้น:
- สินค้า (Product CRUD)
- คำสั่งซื้อทั้งหมด (Order Creation, Syncing, Status update)
- รายการโปรดแบบ Sync (Wishlist ข้ามอุปกรณ์)
- บันทึกส่วนบุคคล (ที่อยู่จัดส่ง, อัปเดตข้อมูล Profile)
- การสร้างและแฮนด์เดิล Payment QR
- เครื่องมือ Admin (รวมตรวจสอบ 2FA/Audit Logs)

### 12.2 การสื่อสารกับ Supabase ฝั่ง Client (Frontend)
เพื่อลดภาระของ Backend ระบบมีการใช้งาน Supabase Client SDK เฉพาะเท่าที่จำเป็นสำหรับการจัดการเซสชั่น:
- **Authentication:** `signInWithPassword()`, ล็อกอินด้วย Google, Log out
- **Session Management:** การเช็คและรีเฟรช Token อัตโนมัติด้วย Supabase Auth

**หมายเหตุสำคัญด้าน RLS:** การเขียนข้อมูล (INSERT/UPDATE/DELETE) บนตารางหลักทั้งหมดถูกตั้งค่า Row Level Security (RLS) ไว้ให้เป็น Read-only สำหรับ Client ดังนั้น Client แม้จะมี Token ก็ไม่สามารถปรับแก้ข้อมูลใน Database ตรงๆ ได้ จะต้องไป Execute ผ่าน API ฝั่ง Backend ที่ถือสิทธิ์ระดับ Service_Role Key เท่านั้น 🛡️