# Siwabeetle Shop Mobile App - Design & Implementation Plan ✅

## 1. Overview & Architecture

แอปพลิเคชันมือถือสำหรับ Siwabeetle Shop จะถูกพัฒนาด้วย **React Native (Expo)** โดยจะเชื่อมต่อกับ Backend (Rust) และ Database (Supabase) เดิมที่มีอยู่แล้ว 100% โดยไม่ต้องแก้โครงสร้าง Database หรือสถาปัตยกรรม Backend หลัก การทำงานทั้งหมดจะเป็นไปตามหลัก Zero-Trust Architecture ที่กำหนดไว้ใน SRS

**รูปแบบการทำงาน:**
`Mobile App (Expo)` ➔ `REST API (Rust /api/v1/*)` ➔ `Supabase (Database & Storage)`

---

## 2. Tech Stack

- **Framework:** React Native + Expo (SDK 53+)
- **Routing:** Expo Router (File-based routing)
- **Language:** TypeScript
- **Styling:** NativeWind (Tailwind CSS สำหรับ React Native)
- **State Management:** Zustand (แทนที่ React Context เดิมเพื่อลด re-render)
- **Authentication:** Supabase Auth SDK + AsyncStorage
- **Storage:** AsyncStorage (แทน localStorage)
- **API Client:** fetch / Axios + Bearer Token
- **Image Handling:** `expo-image` (แทน `next/image`)
- **Payment & Uploads:** `react-native-qrcode-svg` (แสดง QR) และ `expo-image-picker` (อัปโหลดสลิป)

---

## 3. Project Structure

โครงสร้างโปรเจกต์จะใช้แบบ Flat Structure ภายใต้โฟลเดอร์ `mobile/` ซึ่งอ่านง่ายและเหมาะกับ Mobile App:

```text
mobile/
├── app/
│   ├── _layout.tsx              # Root layout (Tab nav, Auth guard)
│   ├── index.tsx                # หน้าแรก (Home/Product Catalog)
│   ├── login.tsx                # หน้าเข้าสู่ระบบ
│   ├── register.tsx             # หน้าสมัครสมาชิก
│   ├── products/
│   │   └── [id].tsx             # รายละเอียดสินค้า
│   ├── cart.tsx                 # ตะกร้าสินค้า
│   ├── checkout.tsx             # ยืนยันคำสั่งซื้อ
│   ├── orders/
│   │   ├── index.tsx            # ประวัติคำสั่งซื้อ
│   │   └── [id].tsx             # รายละเอียด order + Tracking timeline
│   ├── profile.tsx              # โปรไฟล์และที่อยู่จัดส่ง
│   └── settings.tsx             # ตั้งค่า
├── components/
│   ├── ProductCard.tsx
│   ├── CartItem.tsx
│   ├── OrderTimeline.tsx        # Port จาก shared component ของเว็บ
│   └── LoadingSkeleton.tsx
├── lib/
│   ├── api/
│   │   ├── client.ts            # apiFetch + auth interceptor
│   │   ├── products.ts
│   │   ├── orders.ts
│   │   ├── payment.ts
│   │   ├── profile.ts
│   │   ├── wishlist.ts
│   │   └── delivery.ts
│   ├── auth.ts                  # Supabase RN setup
│   └── storage.ts               # AsyncStorage wrappers
├── store/
│   ├── cartStore.ts             # Zustand cart state
│   ├── authStore.ts             # Zustand auth state
│   └── wishlistStore.ts         # Zustand wishlist state
├── types/
│   └── index.ts                 # Copy จาก Frontend เดิม 100%
├── app.json
├── package.json
└── tsconfig.json
```

---

## 4. Implementation Phases & Tasks

แบ่งเป็น Phase ตามฟีเจอร์ เพื่อให้สามารถแตก Branch ใน Git ทำงานได้อย่างเป็นระบบ

### Phase 1: Project Setup & Foundation ✅
**Branch name:** `feature/mobile-setup`

- [✅] **Task 1.1:** สร้าง Expo project ด้วย `npx create-expo-app mobile --template expo-template-blank-typescript` 
- [✅] **Task 1.2:** ติดตั้ง dependencies ที่จำเป็น (Zustand, Supabase, NativeWind, AsyncStorage, Expo Router)
- [✅] **Task 1.3:** Setup NativeWind (Tailwind CSS) และใส่ธีมสี `Siwabeetle Forest` ใน `tailwind.config.js`
- [✅] **Task 1.4:** Copy โฟลเดอร์ `types/index.ts` จาก Web มาใช้ที่ Mobile
- [✅] **Task 1.5:** สร้าง `app/_layout.tsx` กำหนด Navigation เบื้องต้น (Tabs)

### Phase 2: API Client & State Management
**Branch name:** `feature/mobile-core-api`

- [ ] **Task 2.1:** สร้าง `lib/storage.ts` เป็น wrapper สำหรับ AsyncStorage
- [ ] **Task 2.2:** Setup Supabase client (`lib/auth.ts`) ให้ใช้ AsyncStorage เป็น storage adapter
- [ ] **Task 2.3:** พอร์ต `lib/api/client.ts` จากเว็บ ปรับไปใช้ `EXPO_PUBLIC_API_URL` และเชื่อมกับ Auth session
- [ ] **Task 2.4:** สร้าง `store/authStore.ts` เพื่อเก็บสถานะ Login (User, Profile)
- [ ] **Task 2.5:** อัปเดต CORS บน Backend (ไฟล์ `main.rs`) ให้รองรับ origin ของ Mobile dev server (เช่น `http://localhost:8081`) ถ้าจำเป็นสำหรับการเทส

### Phase 3: Core UI & Product Catalog
**Branch name:** `feature/mobile-products`

- [ ] **Task 3.1:** พอร์ต API calls: `lib/api/products.ts`
- [ ] **Task 3.2:** สร้าง Shared Components: `ProductCard`, `LoadingSkeleton`
- [ ] **Task 3.3:** สร้างหน้าจอ `app/index.tsx` (Home Screen) ดึงข้อมูลจาก `/api/v1/products`
- [ ] **Task 3.4:** สร้างหน้าจอ `app/products/[id].tsx` (Product Detail) แสดงรูปภาพ (ใช้ `expo-image`), สต็อก, ข้อมูลสินค้า

### Phase 4: Authentication Flow
**Branch name:** `feature/mobile-auth`

- [ ] **Task 4.1:** สร้างหน้าจอ `app/login.tsx` และ `app/register.tsx`
- [ ] **Task 4.2:** เชื่อม API Login / Register (Email & Password) กับ Supabase Auth
- [ ] **Task 4.3:** นำ Auth State ไปผูกกับ Navigation (เช่น ถ้ายังไม่ login ให้เด้งไปหน้า Login เมื่อกด Checkout)
- [ ] **Task 4.4:** เชื่อม Google OAuth (ใช้ `expo-auth-session` หรือ SDK ที่เหมาะสมสำหรับ Native)

### Phase 5: Cart & Wishlist (Local & Sync)
**Branch name:** `feature/mobile-cart-wishlist`

- [ ] **Task 5.1:** สร้าง `store/cartStore.ts` ใช้ Zustand + AsyncStorage ทำ Offline Cart
- [ ] **Task 5.2:** พอร์ต Business Logic ของตะกร้า (เช็ค Stock คงเหลือ, คำนวณราคารวม, ค่าส่ง 100 บาท)
- [ ] **Task 5.3:** สร้างหน้าจอ `app/cart.tsx` (แสดงรายการตะกร้า, ปรับเพิ่มลดจำนวน, ลบสินค้า)
- [ ] **Task 5.4:** สร้าง `store/wishlistStore.ts` และเชื่อม `lib/api/wishlist.ts`
- [ ] **Task 5.5:** สร้างปุ่ม Favorite ในหน้า Product Detail และผูกกับ Wishlist Store

### Phase 6: Checkout & Payment (PromptPay QR)
**Branch name:** `feature/mobile-checkout`

- [ ] **Task 6.1:** พอร์ต API `orders.ts` (สร้าง Order พร้อม Idempotency Key) และ `payment.ts`
- [ ] **Task 6.2:** สร้างหน้า `app/checkout.tsx` ให้ผู้ใช้ยืนยันที่อยู่และสรุปยอดเงิน
- [ ] **Task 6.3:** สร้างหน้าจอ Payment: เรียก API ขอ PromptPay QR และแสดง QR Code ด้วย `react-native-qrcode-svg`
- [ ] **Task 6.4:** ทำฟีเจอร์ "บันทึก QR" โดยใช้ `react-native-view-shot` เซฟรูปลงเครื่อง
- [ ] **Task 6.5:** ทำฟีเจอร์อัปโหลดสลิป: ใช้ `expo-image-picker` เลือกรูป และแปลงเป็น `FormData` ยิง API `/payment-slip`

### Phase 7: Orders, Tracking & Profile
**Branch name:** `feature/mobile-orders-profile`

- [ ] **Task 7.1:** สร้างหน้า `app/orders/index.tsx` ดึงประวัติคำสั่งซื้อมาแสดง
- [ ] **Task 7.2:** สร้าง `components/OrderTimeline.tsx` พอร์ตลอจิก Stepper จากเว็บมาเป็น UI มือถือ
- [ ] **Task 7.3:** สร้างหน้า `app/orders/[id].tsx` แสดงรายละเอียดคำสั่งซื้อ และ Timeline สถานะ
- [ ] **Task 7.4:** สร้างหน้า `app/profile.tsx` แสดงข้อมูลผู้ใช้, สมุดที่อยู่จัดส่ง, ปุ่ม Logout
- [ ] **Task 7.5:** พอร์ต API สำหรับดึง/แก้ไข ที่อยู่จัดส่ง (`delivery.ts`) และ โปรไฟล์ (`profile.ts`)

---

## 5. การพิจารณาด้าน Backend (Backend Considerations)
1. **API Endpoints:** ใช้ Endpoint เดิมทั้งหมด ไม่ต้องสร้างใหม่
2. **CORS:** Mobile Native App ไม่ส่ง Origin header จึงไม่ติด CORS แต่ถ้ารันบน Expo Web ต้องเพิ่ม `http://localhost:8081` ใน `ALLOWED_ORIGINS` 
3. **Idempotency Key:** ฝั่ง Mobile จะสร้าง UUID (ผ่าน `expo-crypto`) แนบไปตอนสร้าง Order
4. **Slip Upload:** รูปสลิปจาก Mobile จะถูกอ่านด้วย URI ผ่าน Image Picker และส่งเป็น `multipart/form-data` ซึ่ง Backend รองรับอยู่แล้ว
