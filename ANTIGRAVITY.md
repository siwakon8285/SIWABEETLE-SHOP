ภาพระบบของ Siwabeetle Mobile App

ควรเป็นแบบนี้:

Mobile App
   ↓
Rust Backend API
   ↓
Supabase PostgreSQL + Supabase Storage

ไม่ควรเป็น:

Mobile App
   ↓
Supabase Database โดยตรง

เพราะ SRS ของคุณตั้งใจทำ Zero-Trust Architecture ไว้แล้ว คือการเขียนข้อมูลสำคัญ เช่น order, product, profile, payment ต้องผ่าน Backend ที่ถือ Service Role และตรวจ JWT/สิทธิ์ก่อน

ของเดิมที่ใช้ต่อได้เลย

จาก SRS คุณมี API พร้อมเยอะมากแล้ว เช่น:

GET    /api/v1/products
GET    /api/v1/products/:id
GET/PUT /api/v1/profile
GET/POST /api/v1/orders
GET    /api/v1/orders/:order_id
POST   /api/v1/orders/:order_id/payment-slip
GET/POST /api/v1/wishlist
POST   /api/v1/payment/promptpay
GET    /api/v1/delivery/addresses

ดังนั้น Mobile App สามารถใช้ API เดิมทำฟีเจอร์หลักได้เลย:

หน้าแสดงสินค้า
หน้ารายละเอียดสินค้า
ระบบ Login
Wishlist
ตะกร้า
สร้าง Order
PromptPay QR
อัปโหลดสลิป
ดูประวัติคำสั่งซื้อ
ดู Tracking
Profile / Address

พูดง่าย ๆ คือ Backend คุณพร้อมสำหรับ Mobile มากแล้ว ไม่ต้องเริ่มใหม่

สิ่งที่ต้องสร้างใหม่ใน Mobile

สิ่งที่ต้องสร้างใหม่คือ “หน้าบ้านมือถือ” ทั้งหมด เช่น:

mobile/
├── app/
│   ├── index.tsx
│   ├── login.tsx
│   ├── register.tsx
│   ├── products/
│   │   └── [id].tsx
│   ├── cart.tsx
│   ├── checkout.tsx
│   ├── orders.tsx
│   ├── profile.tsx
│   └── settings.tsx
├── components/
│   ├── ProductCard.tsx
│   ├── CartItem.tsx
│   ├── OrderTimeline.tsx
│   └── LoadingSkeleton.tsx
├── lib/
│   ├── api/
│   │   ├── client.ts
│   │   ├── products.ts
│   │   ├── orders.ts
│   │   ├── payment.ts
│   │   ├── profile.ts
│   │   ├── wishlist.ts
│   │   └── delivery.ts
│   ├── auth.ts
│   └── storage.ts
├── store/
│   ├── cartStore.ts
│   ├── authStore.ts
│   └── wishlistStore.ts
├── types/
│   └── index.ts
├── app.json
├── package.json
└── tsconfig.json

ถ้าใช้ React Native + Expo โครงสร้างนี้เหมาะมากครับ

Stack ที่เหมาะกับ Mobile ของคุณ

ผมแนะนำ:

React Native + Expo
TypeScript
Expo Router
Axios หรือ fetch
Zustand หรือ Context API
Expo SecureStore
AsyncStorage
Expo ImagePicker
react-native-qrcode-svg

เหตุผลคือคุณมีพื้นฐาน Web/React/Next.js อยู่แล้ว จะต่อยอดง่ายกว่า Flutter

Mapping จาก Web เดิม → Mobile ใหม่
1. Auth

Web เดิมใช้ Supabase Auth
Mobile ก็ใช้ Supabase Auth ได้เหมือนกัน

Flow:

Mobile Login
↓
Supabase Auth signInWithPassword()
↓
ได้ access_token
↓
ส่ง Bearer Token ไป Rust Backend
↓
Backend ตรวจ JWT

สิ่งที่ต่างจาก Web:

Web ใช้ localStorage/sessionStorage
Mobile ใช้ SecureStore หรือ storage adapter ที่ปลอดภัยกว่า
2. Product

Web เดิมมี Product Catalog
Mobile เรียก API เดิม:

GET /api/v1/products
GET /api/v1/products/:id

Mobile สร้างหน้าใหม่:

HomeScreen
ProductListScreen
ProductDetailScreen
3. Cart

Web เดิมใช้ localStorage สำหรับ guest cart
Mobile ใช้:

AsyncStorage หรือ MMKV

Flow:

เพิ่มสินค้าลงตะกร้า
↓
เก็บในเครื่องมือถือ
↓
กด Checkout
↓
ถ้ายังไม่ Login ให้ไป Login
↓
สร้าง Order ผ่าน Backend
4. Checkout / PromptPay

SRS ระบุว่า Backend เป็นคนสร้าง PromptPay QR Payload เองจาก Rust Backend แล้ว frontend แค่แสดง QR

Mobile ก็ทำเหมือนกัน:

POST /api/v1/orders
↓
POST /api/v1/payment/promptpay
↓
Mobile เอา payload ไปแสดงเป็น QR Code

Web ใช้:

qrcode.react
html2canvas

Mobile ควรใช้:

react-native-qrcode-svg
expo-sharing / react-native-view-shot ถ้าจะบันทึก QR เป็นรูป
5. Upload Slip

Web เดิมอัปโหลดสลิปผ่าน Backend ไป Supabase Storage
Mobile ทำแบบเดียวกัน:

เปิด Image Picker
↓
เลือกรูปสลิป
↓
POST /api/v1/orders/:order_id/payment-slip
↓
Backend อัปโหลดเข้า Supabase Storage
↓
Order status = pending_confirmation

Mobile ใช้:

Expo ImagePicker
FormData
fetch/axios upload
ต้องแก้ Backend ไหม?

ส่วนใหญ่ ไม่ต้องแก้ใหญ่ แต่ต้องเช็ก 4 จุดนี้

1. API Response เหมาะกับ Mobile ไหม

บาง response อาจใหญ่เกินไปสำหรับมือถือ เช่น product มีข้อมูลเยอะมาก

อาจเพิ่ม query ได้ เช่น:

GET /api/v1/products?view=compact

หรือยังไม่ต้องเพิ่มก็ได้ในเวอร์ชันแรก

2. CORS

Native Mobile App ปกติไม่ได้ติด CORS แบบ browser แต่ถ้าคุณใช้ Expo Web หรือทดสอบผ่าน browser อาจต้องเพิ่ม origin dev เช่น:

http://localhost:8081
http://localhost:19006

ใน ALLOWED_ORIGINS

3. Upload File Format

Web อัปโหลดไฟล์จาก input file
Mobile อัปโหลดจาก image picker

Backend ต้องรับ multipart/form-data ได้เหมือนเดิม ถ้ารับได้อยู่แล้วก็ใช้ต่อได้

4. Auth Token

Mobile ต้องแนบ token แบบนี้:

Authorization: Bearer <supabase_access_token>

ซึ่งตรงกับ Backend เดิมที่ใช้ JWT Verification อยู่แล้ว

แผนสร้างจริงแบบไม่หลงทาง
Phase 1: ตั้ง Mobile Project

ใน root project:

npx create-expo-app mobile
cd mobile
npm install

ถ้าจะใช้ TypeScript:

npx create-expo-app mobile --template

เลือก template TypeScript

Phase 2: ตั้ง API Client

สร้าง:

mobile/lib/api/client.ts

ไว้เก็บ base URL:

const API_URL = process.env.EXPO_PUBLIC_API_URL;

export async function apiFetch(path: string, options: RequestInit = {}) {
  const res = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
  });

  if (!res.ok) {
    throw new Error(`API error: ${res.status}`);
  }

  return res.json();
}

แล้ว .env ของ mobile:

EXPO_PUBLIC_API_URL=https://your-backend.onrender.com
EXPO_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=xxxx

ระวัง: ห้ามใส่ SUPABASE_SERVICE_KEY, DATABASE_URL, PROMPTPAY_PHONE, TOTP_ENCRYPTION_KEY ใน Mobile เด็ดขาด

Phase 3: ทำ Product List ก่อน

เริ่มจากฟีเจอร์ง่ายสุด:

GET /api/v1/products

หน้าที่ต้องทำ:

Home
Product List
Product Detail

ถ้าสามหน้านี้โหลดข้อมูลจริงจาก Backend ได้ ถือว่าเริ่มถูกทางแล้ว

Phase 4: ทำ Cart บนมือถือ

เก็บ cart ในเครื่องก่อน:

product_id
name
price
image
quantity
stock

ยังไม่ต้อง sync cart กับ backend ในช่วงแรก เพราะ SRS เว็บเดิมก็ใช้ anonymous cart ฝังใน localStorage สำหรับ guest อยู่แล้ว

บน Mobile เปลี่ยนเป็น AsyncStorage แทน

Phase 5: Login + Checkout

ทำลำดับนี้:

Login ด้วย Supabase
↓
เก็บ session/token
↓
กด Checkout
↓
POST /api/v1/orders
↓
ได้ order_id
↓
ไปหน้า Payment
Phase 6: Payment QR + Upload Slip

ทำ:

POST /api/v1/payment/promptpay
↓
แสดง QR
↓
เลือกรูปสลิป
↓
POST /api/v1/orders/:order_id/payment-slip

นี่จะเป็นฟีเจอร์ที่ทำให้ Mobile App ดูสมบูรณ์มาก

สรุปคำตอบแบบตัดสินใจให้เลย

คุณควรทำแบบนี้ครับ:

ใช้ Project/Repo เดิม
เพิ่มโฟลเดอร์ mobile/ ที่ root
สร้าง Frontend Mobile ใหม่ด้วย React Native + Expo
ใช้ Backend Rust/Axum เดิม
ใช้ Supabase Database เดิม
ใช้ API Endpoint เดิมจาก SRS
เพิ่ม/ปรับ Backend เฉพาะ endpoint ที่ Mobile ต้องการแต่ยังไม่มี

โครงสร้างสุดท้าย:

siwabeetle-shop/
├── frontend/     ← Web เดิม
├── backend/      ← API เดิม ใช้ร่วมกัน
├── mobile/       ← Mobile ใหม่
├── docs/
└── README.md