# Software Requirements Specification (SRS)

**Project:** Siwabeetle Shop
**Description:** ระบบ E-commerce สำหรับขายด้วงสายพันธุ์แปลกตา (ตัวเต็มวัย, ตัวอ่อน) และอุปกรณ์สำหรับการเลี้ยงครบวงจร

---

## 1. System Architecture & Tech Stack (โครงสร้างระบบและเทคโนโลยี)

ระบบถูกออกแบบในลักษณะ Decoupled Architecture แบ่ง Frontend และ Backend ชัดเจน:

### 1.1 Frontend (ฝั่งผู้ใช้งาน)

- **Framework:** Next.js 16.1.6 (App Router)
- **Library:** React 19.2.3
- **Language:** TypeScript
- **Styling:** Custom Vanilla CSS (Global variables, Glassmorphism design, ธีม "Siwabeetle Forest")
- **State Management:** React Hooks Context (`useCart`, `useWishlist`, `useAuth`)
- **Authentication:** Supabase Auth (ยืนยันอีเมล/รหัสผ่าน)
- **Icons:** FontAwesome

### 1.2 Backend (ฝั่งเซิร์ฟเวอร์)

- **Framework:** Rust + Axum 0.7
- **Runtime:** Tokio
- **Database ORM/Query Builder:** SQLx (ใช้ PostgreSQL driver)
- **Authentication:** JWT Verification (ตรวจจับสิทธิ์ผู้ใช้จาก Supabase)
- **Features:** CORS support, Tracing/Logging สำหรับเก็บข้อมูลการทำงาน

### 1.3 Database & BaaS (ฐานข้อมูลและบริการหลังบ้าน)

- **Provider:** Supabase
- **Database:** PostgreSQL
- **Features Used:**
  - Auth (ระบบจัดการผู้ใช้)
  - Database (โครงสร้างข้อมูลตารางสัมพันธ์)
  - Row Level Security (RLS) ปกป้องและจำกัดการเข้าถึงข้อมูลตามสิทธิ์
  - Direct DML: หน้าเว็บสามารถยิงคำสั่งตรงหา Supabase ได้ผ่าน Supabase JS (เพื่อความรวดเร็วและแก้ปัญหา Auth ของ Rust ในบางจุด)

---

## 2. Core Features & Capabilities (ฟีเจอร์หลัก)

### 2.1 User Authentication & Profile (ระบบยืนยันตัวตนและโปรไฟล์)

- **Registration/Login:** เข้าสู่ระบบและสมัครสมาชิกด้วยอีเมลและรหัสผ่านผ่าน Supabase Auth
- **User Profiles:** จัดการชื่อผู้ใช้งาน (Username) และเปลี่ยนรูปโปรไฟล์ (Avatar) ได้
- **Avatar Handling:**
  - อัพโหลดรูปภาพด้วยการคลิก ระบบจะแปลงภาพเป็น Base64 Data URL สำหรับบันทึกลง Database
  - Graceful fallbacks: หากโหลดรูปไม่ขึ้น จะแสดงรูปด้วงตัวเบสิค (`default-avatar.png`) และหากไม่มีรูปใดๆ จะแสดงไอคอน User (คน)
- **Interactive Modals:** มี Popup แจ้งเตือนสวยงามสำหรับแก้ไขข้อมูลจัดส่ง และดูประวัติการสั่งซื้อ

### 2.2 Product Catalog & Display (ระบบแสดงสินค้า)

- **Product Categories:** แบ่งหมวดหมู่ดังนี้: ตัวเต็มวัย (Adults), ตัวอ่อน (Larvae), ชุดเซ็ต (Sets), อุปกรณ์ (Accessories)
- **Product Cards:** แสดงรูปสินค้า, ชื่อ, หมวดหมู่, ราคา, สถานะสต็อก และคำอธิบายย่อ (ตัดบรรทัดเมื่อยาวเกิน 2 บรรทัด)
- **Dynamic Stock Indicators:**
  - 🟢 "คงเหลือ X ชิ้น" (มีสินค้าปกติ)
  - 🟡 "เหลือ X ชิ้น" (Low Stock: เหลือ 1-3 ชิ้น)
  - 🔴 "หมด" (Out of Stock: สต็อกเป็น 0 หรือถูกเพิ่มลงตะกร้าจนหมดสิทธิ์ผู้ใช้นั้น)
- **Real-time Cart Stock Calculation:** สต็อกบนหน้าเว็บจะลดลบทันทีตามจำนวนที่ผู้ใช้เพิ่มสินค้าลงใน "ตะกร้าของตัวเอง" ป้องกันการกดสั่งเกินสต็อกจริง
- **Responsive Grid:** ปรับการแสดงผลจาก 4-5 คอลัมน์บน PC ไปจนถึง 2 คอลัมน์บนมือถือโดยอัตโนมัติ

### 2.3 Search Functionality (ระบบค้นหา)

- **Inline Dropdown Search:** ไอคอนแว่นขยายบน Navbar จะเลื่อนหน้าต่างการค้นหาลงมาแบบ Dropdown เมนู
- **Live Filtering:** ค้นหาสินค้าจาก "ชื่อ" แบบเรียลไทม์ระหว่างผู้ใช้พิมพ์
- **Scroll & Highlight Navigation:** หากกดคลิกสินค้าจากเมนูค้นหา ระบบจะเลื่อนหน้าจอไปยังการ์ดสินค้านั้นๆ โดยอัตโนมัติ (พร้อมกรอบแสงกระพริบชี้เป้า 1.5 วินาที)

### 2.4 Shopping Cart & Wishlist (ตะกร้าและรายการโปรด)

- **Cart Sidebar:** ตะกร้าสินค้าอยู่ขอบขวาของจอ (Slide-in)
- **Wishlist System:** บันทึกสินค้าโปรดผ่านไอคอนรูปหัวใจ
- **Action Guards:** **_ต้องเข้าสู่ระบบก่อน_** จึงจะสามารถเพิ่มสินค้าใส่ตะกร้าหรือกดหัวใจได้ หากยังไม่ Login การกดปุ่มใดๆ จะพาไปยังหน้า Login ก่อนเสมอ

### 2.5 Admin Capabilities (ระบบสำหรับแอดมิน)

- **Role-Based Access:** หาก User มี `role` เป็น `admin` (เซ็ตในฐานข้อมูล) จะเห็นปุ่ม "จัดการสินค้า" ในหน้าโปรไฟล์
- **Direct Database Access:** สามารถ เพิ่ม (Create), แก้ไข (Update), ลบ (Delete) ข้อมูลสินค้าได้ผ่านหน้าเว็บพอร์ทัล
- **Image Uploads:** รองรับการอัพโหลดรูปสินค้าได้โดยตรงด้วยปุ่มอัพโหลดภาพ (ระบบเปลี่ยนไฟล์ภาพเป็น Base64 แบบบีบอัดอัตโนมัติ ไม่ต้องกรอก URL ภาพอีกต่อไป)

### 2.6 UI/UX Design System (การออกแบบส่วนติดต่อผู้ใช้)

- **Theme:** ธีม "ป่าไม้ (Forest)" เน้นใช้สีเขียวเข้ม, เขียวมอส, และลวดลายเน้นไปในโทนสว่างสีทองเพื่อความพรีเมียม
- **Glassmorphism:** ใช้กล่องกึ่งโปร่งแสงแบบเบลอหลัง (Backdrop blur) ในจุดสำคัญ เช่น Navbar (โปร่งใสแบบล่องหน), Modals แบบซ้อนจอ
- **Animations:**
  - Effect ค่อยๆ เฟดโผล่ขึ้นมา (`fadeInUp`) ทุกครั้งที่แสดงการ์ดสินค้า
  - Effect สั่นและลอยตัวเวลา Hover ปุ่ม Action (Pulse, Float)
- **Responsiveness:** ออกแบบให้ใช้งานได้ดีทั้งใน PC และ Mobile (รวมปุ่มต่างๆ ย่อขนาดและหดตัวลงหน้าจอเล็ก 480px และ 768px อย่างสวยงาม)

---

## 3. Database Schema (Supabase PostgreSQL)

| ชื่อตาราง (Table Name) | รายละเอียด (Description)                 | คอลัมน์สำคัญ (Key Fields)                                                               |
| :--------------------- | :--------------------------------------- | :-------------------------------------------------------------------------------------- |
| `profiles`             | ข้อมูลผู้ใช้งาน, ผูกกับ Supabase Auth    | `id` (UUID), `username`, `email`, `avatar`, `role` (customer/admin)                     |
| `products`             | สินค้าภายในร้านค้า                       | `id`, `name`, `category`, `price`, `image`, `stock`, `description`                      |
| `orders`               | ประวัติบิลคำสั่งซื้อสินค้า               | `id` (UUID), `order_id` (SWB-...), `user_id`, `subtotal`, `shipping`, `total`, `status` |
| `order_items`          | ไอเทมสินค้าที่อยู่ในแต่ละบิลคำสั่งซื้อ   | `id`, `order_id`, `product_id`, `product_name`, `price`, `quantity`, `subtotal`         |
| `delivery_info`        | ที่อยู่สำหรับการจัดส่งที่ User บันทึกไว้ | `id`, `user_id`, `full_name`, `phone`, `address`, `note`                                |
| `wishlist`             | สินค้าที่ User กดถูกใจ                   | `id`, `user_id`, `product_id`                                                           |
| `stock_notifications`  | ส่งแจ้งเตือนเมื่อสินค้าเข้ามาเติมสต็อก   | `id`, `email`, `product_id`                                                             |

---

## 4. Workarounds & Technical Decisions (การตัดสินใจทางเทคนิคอื่นๆ)

- **Frontend API Bypass:** เนื่องจากก่อนหน้ามีปัญหากับระบบ JWT Authentication ในการเรียกใช้งานระบบ Backend ฝั่ง Rust ทำให้ปัจจุบัน Data การดึงข้อมูล/จัดการ สินค้าตะกร้าและรายการโปรด ถูกเปลี่ยนมาใช้งาน `Supabase JS SDK` แบบ Direct Database Query โดยตรงเพื่อความรวดเร็วและแก้ปัญหาเบื้องต้น (ขณะที่ Rust เตรียมไว้รับมือฝั่ง Order/Payment สั่งซื้อที่มีความซับซ้อน)
- **Image Storage:** การจัดเก็บภาพ (รูปโปรไฟล์/รูปสินค้า) ขณะนี้ทำการเข้ารหัสแปลงรูปเป็น `Base64` String บันทึกลงตาราง Database โดยตรง (เพื่อความง่าย ไม่ต้องจำกัด/ติดตั้งระบบ Supabase Storage Buckets เพิ่มเติม)
- **⚠️ Omise API Keys:** ระบบใช้งานการชำระเงินของ Omise (Opn Payments) ซึ่ง Secret Key **จะต้องถูกเก็บไว้ใน `backend/.env` เท่านั้น** ห้ามอัปโหลดหรือให้ AI ช่วยแคปหน้าจอ/คัดลอกไฟล์ `.env` โดยเด็ดขาดเพื่อความปลอดภัย
