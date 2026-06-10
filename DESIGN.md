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

- [✅] **Task 2.1:** สร้าง infrastructure/storage/secureStorage.ts เป็น wrapper สำหรับ Expo SecureStore (สำหรับ Token เท่านั้น) และ infrastructure/storage/asyncStorage.ts สำหรับข้อมูลทั่วไปที่ไม่ sensitive
- [✅] **Task 2.2:** Setup Supabase client (infrastructure/supabase/client.ts) ให้ใช้ AsyncStorage เป็น storage adapter สำหรับ session — Token จริงต้องย้ายเข้า SecureStore ทันทีหลังได้รับ
- [✅] **Task 2.3:** สร้าง infrastructure/http/client.ts ใช้ EXPO_PUBLIC_API_URL และ Platform-aware base URL (Android Emulator ใช้ http://10.0.2.2:8080, iOS/Web ใช้ http://localhost:8080) พร้อม Request interceptor แนบ Token จาก SecureStore และ Response interceptor จัดการ 401
- [✅] **Task 2.4:** สร้าง store/useAuthStore.ts เก็บเฉพาะ User Profile (non-sensitive) — ห้ามเก็บ Token ใน Zustand Token อยู่ใน SecureStore เท่านั้น
- [✅] **Task 2.5:** สร้าง store/useCartStore.ts ใช้ Zustand + AsyncStorage รองรับ Offline Cart
- [✅] **Task 2.6:** อัปเดต ALLOWED_ORIGINS ใน Backend .env.example เพิ่ม http://localhost:8081 สำหรับ Expo Web dev เท่านั้น — Native App ไม่ส่ง Origin header จึงไม่ติด CORS

### Phase 3: Core UI & Product Catalog
**Branch name:** `feature/mobile-products`

- [✅] **Task 3.0:** สร้าง Domain Layer ก่อนเริ่ม — domain/entities/product.ts, domain/entities/order.ts, domain/repositories/productRepository.ts เพื่อให้ Use Cases มี interface ใช้งาน
- [✅] **Task 3.1:** สร้าง application/use-cases/get-products.ts และ application/use-cases/get-product-detail.ts — Business logic อยู่ที่นี่ ไม่อยู่ใน Screen
- [✅] **Task 3.2:** สร้าง infrastructure/repositories/productRepositoryImpl.ts implement interface จาก Domain โดยใช้ apiClient
- [✅] **Task 3.3:** สร้าง Shared Components: components/shared/ProductCard.tsx, components/shared/LoadingSkeleton.tsx
- [✅] **Task 3.4:** สร้างหน้าจอ app/(tabs)/index.tsx (Home Screen) เรียกผ่าน Use Case เท่านั้น ไม่ยิง API ตรงจาก Screen
- [✅] **Task 3.5:** สร้างหน้าจอ app/products/[id].tsx (Product Detail) แสดงรูปภาพด้วย expo-image, สต็อก, ข้อมูลสินค้า

### Phase 4: Authentication Flow
**Branch name:** `feature/mobile-auth`

- [✅] **Task 4.1:** สร้างหน้าจอ app/(auth)/login.tsx และ app/(auth)/register.tsx
- [✅] **Task 4.2:** สร้าง application/use-cases/login.ts และ application/use-cases/register.ts — หลัง login สำเร็จให้เก็บ Token ลง SecureStore ทันที ไม่ใช่ AsyncStorage
- [✅] **Task 4.3:** ตรวจ Auth ใน app/(auth)/_layout.tsx และ app/(tabs)/_layout.tsx — ถ้าไม่มี Token ใน SecureStore ให้ redirect ไป login
- [✅] **Task 4.4:** เชื่อม Google OAuth ด้วย expo-auth-session — ต้องเพิ่ม Redirect URL https://siwabeetle-shop.vercel.app/auth/callback และ exp:// scheme ใน Supabase Dashboard → Authentication → URL Configuration ก่อน

### Phase 5: Cart & Wishlist (Local & Sync)
**Branch name:** `feature/mobile-cart-wishlist`

- [✅] **Task 5.1:** สร้าง `store/cartStore.ts` ใช้ Zustand + AsyncStorage ทำ Offline Cart
- [✅] **Task 5.2:** พอร์ต Business Logic ของตะกร้า (เช็ค Stock คงเหลือ, คำนวณราคารวม, ค่าส่ง 100 บาท)
- [✅] **Task 5.3:** สร้างหน้าจอ `app/cart.tsx` (แสดงรายการตะกร้า, ปรับเพิ่มลดจำนวน, ลบสินค้า)
- [✅] **Task 5.4:** สร้าง `store/wishlistStore.ts` และเชื่อม `lib/api/wishlist.ts`
- [✅] **Task 5.5:** สร้างปุ่ม Favorite ในหน้า Product Detail และผูกกับ Wishlist Store

### Phase 6: Checkout & Payment (PromptPay QR)
**Branch name:** `feature/mobile-checkout`

- [✅] **Task 6.0:** ตรวจ default delivery address ก่อน สร้าง app/checkout.tsx ต้องเช็คว่ามี default address ไหม ถ้าไม่มีให้แสดง warning และลิงก์ไปหน้า profile เหมือน behavior ของเว็บที่มีอยู่แล้ว
- [✅] **Task 6.1:** พอร์ต API `orders.ts` (สร้าง Order พร้อม Idempotency Key) และ `payment.ts`
- [✅] **Task 6.2:** สร้างหน้า `app/checkout.tsx` ให้ผู้ใช้ยืนยันที่อยู่และสรุปยอดเงิน
- [✅] **Task 6.3:** สร้างหน้าจอ Payment: เรียก API ขอ PromptPay QR และแสดง QR Code ด้วย `react-native-qrcode-svg`
- [✅] **Task 6.4:** ทำฟีเจอร์ "บันทึก QR" โดยใช้ `react-native-view-shot` เซฟรูปลงเครื่อง
- [✅] **Task 6.5:** ทำฟีเจอร์อัปโหลดสลิป: ใช้ `expo-image-picker` เลือกรูป และแปลงเป็น `FormData` ยิง API `/payment-slip`

### Phase 7: Orders, Tracking & Profile
**Branch name:** `feature/mobile-orders-profile`

- [✅] **Task 7.1:** สร้างหน้า `app/orders/index.tsx` ดึงประวัติคำสั่งซื้อมาแสดง
- [✅] **Task 7.2:** สร้าง `components/OrderTimeline.tsx` พอร์ตลอจิก Stepper จากเว็บมาเป็น UI มือถือ
- [✅] **Task 7.3:** สร้างหน้า `app/orders/[id].tsx` แสดงรายละเอียดคำสั่งซื้อ และ Timeline สถานะ
- [✅] **Task 7.4:** สร้างหน้า `app/profile.tsx` แสดงข้อมูลผู้ใช้, สมุดที่อยู่จัดส่ง, ปุ่ม Logout
- [✅] **Task 7.5:** พอร์ต API สำหรับดึง/แก้ไข ที่อยู่จัดส่ง (`delivery.ts`) และ โปรไฟล์ (`profile.ts`)


## Phase 8: Mobile Web Visual Parity & Image Reliability

**Branch name:** `feature/mobile-web-visual-parity`

เป้าหมาย:
ปรับ Mobile App ให้หน้าตาใกล้ Web Responsive มากที่สุด โดยเน้นหน้า Home, ProductCard, Header, Hero Background และการแสดงรูปสินค้าให้เสถียร

### Task 8.0: Product Image Reliability Fix

* ตรวจสอบโครงสร้าง field รูปสินค้าจาก Backend เช่น `image`, `gallery_images`, Supabase Storage URL
* สร้าง helper กลางสำหรับ normalize รูปสินค้า เช่น `getProductImageUrl(product)`
* ตรวจว่า `expo-image` ได้รับ URI ที่ถูกต้องเสมอ
* เพิ่ม fallback image ถ้ารูปโหลดไม่ได้
* เพิ่ม loading placeholder/skeleton ขณะโหลดรูป
* ตรวจปัญหารูปไม่ขึ้นบน Android Emulator และมือถือจริง

ไฟล์ที่คาดว่าจะเกี่ยวข้อง:

* `mobile/domain/entities/product.ts`
* `mobile/components/shared/ProductCard.tsx`
* `mobile/app/products/[id].tsx`
* `mobile/utils/productImage.ts` หรือ path ที่เหมาะสม

### Task 8.1: Web-like Hero Background for Mobile Home

* Port concept Hero section จาก Web Responsive มาใช้ใน Mobile
* เพิ่มภาพพื้นหลังป่า/ด้วงแบบ Web บนหน้า Home
* ใส่ dark overlay เพื่อให้อ่านข้อความง่าย
* เพิ่มข้อความแบรนด์ เช่น `SIWABEETLES`
* เพิ่ม headline/subtitle แบบ Web
* เพิ่ม CTA button เช่น “เลือกชมสินค้า”
* ต้อง responsive กับหน้าจอมือถือหลายขนาด

ไฟล์ที่คาดว่าจะเกี่ยวข้อง:

* `mobile/app/(tabs)/index.tsx`
* `mobile/components/shared/MobileHero.tsx`

### Task 8.2: Header / Top Action Bar Parity

* ปรับ Top Header ให้ใกล้ Web responsive:

  * Logo / Brand name
  * Search icon
  * Wishlist icon
  * Notification icon
  * Profile avatar
  * Cart icon + badge
* ใช้ glassmorphism button เหมือน Web
* ตรวจให้ spacing ไม่แน่นเกินไปบนจอเล็ก
* Badge ต้องอัปเดตตาม Cart/Wishlist/Notification state

ไฟล์ที่คาดว่าจะเกี่ยวข้อง:

* `mobile/components/shared/MobileHeader.tsx`
* `mobile/app/(tabs)/_layout.tsx`
* `mobile/app/(tabs)/index.tsx`

### Task 8.3: ProductCard Web Parity Polish

* ปรับ ProductCard ให้ใกล้ Web มากขึ้น:

  * รูปสินค้าชัดเจนด้านบน
  * Badge `มีสินค้า`, `ใกล้หมด`, `สินค้าหมด`
  * Category pill
  * ชื่อสินค้า 2 บรรทัด
  * ราคาเป็นสีทอง
  * Stock indicator
  * Wishlist button
  * Add to Cart quick action ถ้าเหมาะกับ UX
* ปรับ card ratio ให้คล้าย Web responsive grid
* เพิ่ม fallback เมื่อรูปไม่โหลด
* Skeleton ต้องมี shape เหมือน ProductCard จริง

ไฟล์ที่คาดว่าจะเกี่ยวข้อง:

* `mobile/components/shared/ProductCard.tsx`
* `mobile/components/shared/LoadingSkeleton.tsx`

### Task 8.4: Home Grid Responsive Polish

* ปรับ grid ให้เหมือน Web responsive ที่ย่อมาเป็น Mobile
* ตรวจ spacing, card width, gap, padding
* บนมือถือทั่วไปใช้ 2 columns
* บนจอเล็กมากอาจปรับเป็น 1 column หรือ compact card
* เพิ่ม section title ให้เหมือน Web เช่น “สินค้าทั้งหมด”
* เพิ่ม category filter pills ที่ style ใกล้ Web

ไฟล์ที่คาดว่าจะเกี่ยวข้อง:

* `mobile/app/(tabs)/index.tsx`

### Verification

หลังทำเสร็จให้รัน:

* `npx tsc --noEmit`
* `npm run lint`

Manual Test:

* Home โหลดรูปสินค้าได้ครบ
* ProductCard แสดงรูป/ชื่อ/ราคา/stock ถูกต้อง
* รูปที่โหลดไม่ได้แสดง fallback
* Header badge ทำงานถูกต้อง
* Layout ไม่แตกบน Pixel emulator และจอเล็ก
* UI ใกล้ Web responsive มากขึ้นอย่างชัดเจน

---

## Phase 9: Mobile Search, Category Filter & Notification Parity

**Branch name:** `feature/mobile-search-notifications`

เป้าหมาย:
Port ฟีเจอร์ Interaction สำคัญจาก Web มายัง Mobile ได้แก่ Search, Category Filter, Notification Center และ Toast Notification เพื่อให้ Mobile มี flow ใกล้ Web มากขึ้น

### Task 9.0: Search UI & Logic

* สร้าง Search Modal หรือ Search Sheet สำหรับ Mobile
* ค้นหาสินค้าจากชื่อแบบ real-time
* แสดง dropdown/list result คล้าย Web
* เมื่อเลือกสินค้า:

  * ไปที่ Product Detail
  * หรือ scroll/highlight สินค้าใน Home ตาม pattern ที่เหมาะกับ Mobile
* รองรับ empty state “ไม่พบสินค้า”
* ใช้ UI glassmorphism

ไฟล์ที่คาดว่าจะเกี่ยวข้อง:

* `mobile/components/shared/SearchModal.tsx`
* `mobile/app/(tabs)/index.tsx`
* `mobile/components/shared/MobileHeader.tsx`

### Task 9.1: Category Filter Parity

* ปรับ category pills ให้เหมือน Web:

  * ทั้งหมด
  * ตัวเต็มวัย
  * ตัวอ่อน
  * ชุดเพาะพันธุ์
  * อุปกรณ์
* Filter ต้องทำงานร่วมกับ Search ได้
* มี clear filter state
* UI ต้องใกล้ Web responsive

### Task 9.2: Notification Center

* ใช้ endpoint:

  * `GET /api/v1/notifications`
  * `PUT /api/v1/notifications/:id/read`
  * `PUT /api/v1/notifications/read-all`
* สร้าง Notification Sheet/Screen
* แสดงรายการแจ้งเตือน เช่น สลิปใหม่, order status update
* มี unread badge บน header
* mark read / mark all read ได้
* map ข้อความเป็นภาษาไทยตาม SRS

ไฟล์ที่คาดว่าจะเกี่ยวข้อง:

* `mobile/domain/entities/notification.ts`
* `mobile/domain/repositories/notificationRepository.ts`
* `mobile/infrastructure/repositories/notificationRepositoryImpl.ts`
* `mobile/application/use-cases/notifications/*`
* `mobile/store/useNotificationStore.ts`
* `mobile/components/shared/NotificationCenter.tsx`

### Task 9.3: Toast Notification System

* สร้าง Toast กลางของ Mobile
* ใช้กับ:

  * Add to Cart
  * Wishlist toggle
  * Login success/error
  * Order created
  * Slip uploaded
  * Address saved
  * Network error
* Style ต้องเป็น Siwabeetle Forest glassmorphism
* รองรับ success/error/warning/info

ไฟล์ที่คาดว่าจะเกี่ยวข้อง:

* `mobile/components/shared/Toast.tsx`
* `mobile/store/useToastStore.ts`

### Verification

หลังทำเสร็จให้รัน:

* `npx tsc --noEmit`
* `npm run lint`

Manual Test:

* Search หาสินค้าได้
* Filter category ถูกต้อง
* Notification badge แสดงถูกต้อง
* Mark read ทำงาน
* Toast แสดงทุก action สำคัญ

---

## Phase 10: Product Detail Web Parity & Rich Product Content

**Branch name:** `feature/mobile-product-detail-parity`

เป้าหมาย:
ปรับหน้า Product Detail ให้เหมือน Web responsive มากที่สุด โดยเฉพาะรูปภาพ, gallery, additional_info, stock indicator, wishlist, add to cart และข้อมูลเทคนิค

### Task 10.0: Product Gallery

* รองรับ `gallery_images` ถ้า Backend ส่งมา
* แสดง main image + thumbnail gallery
* รองรับ swipe ระหว่างรูป
* มี fallback ถ้ารูปโหลดไม่ได้
* ใช้ `expo-image` และ cache ให้เหมาะสม

### Task 10.1: Additional Info Section

* Port additional_info display จาก Web
* แสดงกล่อง “ข้อมูลเพิ่มเติม” แบบอ่านง่าย
* รองรับข้อความยาว
* ใช้ typography ใกล้ Web
* ต้องไม่ตกขอบบนจอเล็ก

### Task 10.2: Product CTA Polish

* ปุ่ม Add to Cart เด่นเหมือน Web
* ปุ่ม Wishlist ใช้งานง่าย
* แสดง stock status ชัดเจน
* ถ้าสินค้าหมด ปุ่ม disabled และแสดงเหตุผล
* เพิ่ม Toast หลัง Add to Cart / Wishlist

### Task 10.3: Product SEO/Share Mobile Equivalent

* เพิ่มปุ่ม Share สินค้า ถ้าเหมาะสม
* แชร์ชื่อสินค้าและลิงก์ Web product
* ไม่กระทบ business logic

### Verification

หลังทำเสร็จให้รัน:

* `npx tsc --noEmit`
* `npm run lint`

Manual Test:

* Product Detail แสดงรูปครบ
* Gallery ใช้งานได้
* Additional info อ่านง่าย
* Add to Cart/Wishlist ทำงาน
* สินค้าหมด disable ถูกต้อง

---

## Phase 11: Cart, Checkout & Payment Visual Parity Polish

**Branch name:** `feature/mobile-checkout-visual-parity`

เป้าหมาย:
ปรับ Cart, Checkout และ Payment ให้ใกล้ Web responsive มากขึ้นทั้ง layout, spacing, payment slip และ feedback state

### Task 11.0: Cart Sidebar Equivalent for Mobile

* ปรับ Cart screen ให้เหมือน Web CartSidebar ในรูปแบบ Mobile full screen
* รายการสินค้าเป็น card ที่อ่านง่าย
* ปุ่ม + / - / ลบ ใช้ pattern เดียวกัน
* Summary footer sticky ด้านล่าง
* Empty cart state คล้าย Web

### Task 11.1: Checkout Address & Summary Polish

* Address card ต้องเหมือน Web Profile/Address card
* Warning no default address ต้องเป็น card สีแดง/ทองเข้าธีม
* Order summary ต้องชัดเจน
* Loading state ต้องเป็น skeleton ไม่ใช่ spinner

### Task 11.2: Payment Thai QR Slip Parity

* Payment screen ต้องใกล้ Web Payment page:

  * Thai QR Payment header
  * Account Name
  * Order ID
  * Amount
  * QR Code ใหญ่
  * Save QR
  * Upload Slip
* QR slip card เป็นสีขาว/ครีมเหมือนสลิปจริง
* Background เป็น Siwabeetle Forest
* เพิ่ม retry action เมื่อ QR โหลดไม่สำเร็จ

### Task 11.3: Payment Status Feedback

* หลัง upload slip สำเร็จ แสดงสถานะ `รอตรวจสอบสลิป`
* ถ้า slip ถูก reject ให้แสดงเหตุผลจาก Backend
* ถ้าจ่ายแล้วหรือ order status เปลี่ยน ให้แสดง state ตาม backend

### Verification

หลังทำเสร็จให้รัน:

* `npx tsc --noEmit`
* `npm run lint`

Manual Test:

* Cart visually ใกล้ Web
* Checkout no-address warning อ่านง่าย
* Payment slip เหมือน Web
* Upload slip state ถูกต้อง
* Error/retry ทำงาน

---

## Phase 12: Mobile Orders, Profile & Tracking Visual Parity Polish

**Branch name:** `feature/mobile-profile-orders-polish`

เป้าหมาย:
ปรับ Profile, Address, Orders, Order Detail และ OrderTimeline ให้เหมือน Web responsive มากขึ้น และรองรับ mobile UX ที่สมบูรณ์

### Task 12.0: Profile Page Web Parity

* Profile card ใกล้ Web
* Avatar, username, email, admin badge ถ้ามี
* Menu card: Address, Orders, Tracking, Logout
* Recent orders section
* Loading skeleton ใกล้ Web ProfileSkeleton

### Task 12.1: Address Management Polish

* Card ที่อยู่เหมือน Web
* Form input ใช้ dark glass input
* Default badge ชัดเจน
* Add/Edit/Upsert flow ต้องไม่ทำให้ผู้ใช้สับสน
* Error validation เป็น inline message

### Task 12.2: Orders List Polish

* Order list card คล้าย Web
* Status badge ใช้ mapping กลาง
* แสดง order date, total, status, slip status
* Empty state คล้าย Web

### Task 12.3: Order Detail & Timeline Polish

* OrderTimeline vertical stepper ต้องไม่ล้นบนจอเล็ก
* Tracking number/carrier แสดงเป็น card
* ถ้ามี tracking URL ให้เปิด external browser ได้
* Payment rejection reason ต้องชัดเจน

### Verification

หลังทำเสร็จให้รัน:

* `npx tsc --noEmit`
* `npm run lint`

Manual Test:

* Profile UI ใกล้ Web
* Address form ไม่สับสน
* Order list อ่านง่าย
* Timeline ไม่ตกขอบบนจอเล็ก

---

## Phase 13: Mobile Error States, Skeletons, Empty States & 404

**Branch name:** `feature/mobile-states-and-404`

เป้าหมาย:
ทำให้ Mobile มี UX polish เทียบ Web ในทุก loading/error/empty/not-found state

### Task 13.0: Shared Skeleton Library

* สร้าง skeleton กลาง:

  * ProductCardSkeleton
  * ProductGridSkeleton
  * ProfileSkeleton
  * AddressSkeleton
  * OrderListSkeleton
  * OrderDetailSkeleton
  * PaymentSkeleton
* Style เป็น dark shimmer/glassmorphism

### Task 13.1: Empty State Components

* สร้าง EmptyState กลาง
* ใช้กับ Cart, Wishlist, Orders, Address, Search
* ข้อความภาษาไทย
* ปุ่ม action เช่น “เลือกชมสินค้า”, “เพิ่มที่อยู่”, “กลับหน้าแรก”

### Task 13.2: Error State Components

* สร้าง ErrorState กลาง
* รองรับ retry
* map network/auth/backend error เป็นภาษาไทย
* ห้ามแสดง raw error กับลูกค้า

### Task 13.3: Mobile 404 Screen

* สร้าง `mobile/app/+not-found.tsx` ให้เข้าธีม Web 404
* ใช้ Siwabeetle Forest
* มี animated beetle หรือ visual effect ที่เหมาะกับ React Native
* ปุ่มกลับหน้าแรก / ย้อนกลับ

### Verification

หลังทำเสร็จให้รัน:

* `npx tsc --noEmit`
* `npm run lint`

Manual Test:

* Loading ทุกหน้าดูดี
* Error ทุกหน้าไม่ crash
* Empty state สื่อสารชัด
* 404 ทำงาน

---

## Phase 14: Mobile Performance, Image Cache & Production Readiness

**Branch name:** `feature/mobile-production-readiness`

เป้าหมาย:
เตรียม Mobile App ให้พร้อมสำหรับ build จริง, ทดสอบกับ Backend Render, และลดปัญหา performance/image loading

### Task 14.0: Production Environment

* ตั้งค่า `EXPO_PUBLIC_API_URL` สำหรับ Render Backend
* แยก development / preview / production env
* ห้ามใช้ `192.168.x.x`, `localhost`, `10.0.2.2` ใน production build
* ตรวจ Supabase URL/Anon Key ให้ถูกต้อง

### Task 14.1: EAS Build Setup

* ตั้งค่า `eas.json`
* ตั้งค่า Android package name
* ตั้งค่า app icon
* ตั้งค่า splash screen
* ตั้งค่า permissions:

  * media library
  * image picker
  * secure storage
* สร้าง preview build

### Task 14.2: Image Cache & Performance

* ใช้ `expo-image` caching ให้เหมาะสม
* preload รูปสินค้า above-the-fold ถ้าทำได้
* ลด re-render ของ ProductGrid
* ตรวจ flatlist performance
* ใช้ keyExtractor ที่ถูกต้อง
* ตรวจ memory usage รูปภาพใหญ่

### Task 14.3: Device QA

* ทดสอบ Android Emulator
* ทดสอบมือถือ Android จริง
* ทดสอบจอเล็ก
* ทดสอบจอใหญ่
* ทดสอบ network ช้า
* ทดสอบ permission deny
* ทดสอบ logout/login สลับบัญชี

### Task 14.4: Production Smoke Test

* Home loads products
* Product images load
* Search works
* Cart works
* Checkout works
* Payment QR works
* Save QR works
* Upload slip works
* Profile/address works
* Order tracking works
* Logout clears all state

### Verification

หลังทำเสร็จให้รัน:

* `npx tsc --noEmit`
* `npm run lint`
* `eas build --platform android --profile preview`

Manual Test:

* ทดสอบกับ Backend Render URL จริง
* ทดสอบบนมือถือจริง
* ตรวจ permission
* ตรวจ image loading
* ตรวจ checkout/payment ทั้ง flow

---

## 5. การพิจารณาด้าน Backend (Backend Considerations)
1. **API Endpoints:** ใช้ Endpoint เดิมทั้งหมด ไม่ต้องสร้างใหม่
2. **CORS:** Mobile Native App ไม่ส่ง Origin header จึงไม่ติด CORS แต่ถ้ารันบน Expo Web ต้องเพิ่ม `http://localhost:8081` ใน `ALLOWED_ORIGINS` 
3. **Idempotency Key:** ฝั่ง Mobile จะสร้าง UUID (ผ่าน `expo-crypto`) แนบไปตอนสร้าง Order
4. **Slip Upload:** รูปสลิปจาก Mobile จะถูกอ่านด้วย URI ผ่าน Image Picker และส่งเป็น `multipart/form-data` ซึ่ง Backend รองรับอยู่แล้ว
