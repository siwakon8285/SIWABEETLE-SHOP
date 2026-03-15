# 🪲 Siwabeetle Shop

ร้านขายด้วงและอุปกรณ์การเลี้ยงออนไลน์ — E-commerce platform สำหรับจำหน่ายด้วงกว่าง ด้วงคีม ตัวอ่อน และอุปกรณ์คุณภาพสูง

**🌐 Live:** [siwabeetle-shop.vercel.app](https://siwabeetle-shop.vercel.app)

---

## 📸 Overview

- 🎨 ธีม **Siwabeetle Forest** — Dark/Green/Gold Glassmorphism
- 🛒 ระบบตะกร้า, ชำระเงิน PromptPay QR, รายการโปรด
- 🔐 Admin Dashboard + 2FA (TOTP) + Audit Logging
- ⚡ LCP Optimized — Real Experience Score **91/100**

---

## 🏗️ Tech Stack

| Layer | Technology |
|-------|-----------|
| **Frontend** | Next.js 16.1.6, React 19.2.3, TypeScript, Vanilla CSS |
| **Backend** | Rust (Axum 0.7), Tokio, SQLx 0.8 |
| **Database** | Supabase (PostgreSQL) + Storage |
| **Payment** | Omise API (PromptPay QR) |
| **Auth** | Supabase Auth + JWT (ES256/HS256) + TOTP 2FA |
| **Deployment** | Vercel (Frontend) + Render (Backend) |

---

## 🚀 Getting Started

### Prerequisites

- **Node.js** ≥ 18
- **Rust** ≥ 1.70
- **Supabase** account with project
- **Omise** account (for payment)

### Frontend Setup

```bash
cd frontend
npm install
cp .env.example .env.local  # แก้ไข environment variables
npm run dev                  # http://localhost:3000
```

### Backend Setup

```bash
cd backend
cp .env.example .env         # แก้ไข environment variables
cargo run                    # http://localhost:8080
```

### Database Setup

1. สร้าง Supabase project
2. รัน `supabase/schema.sql` ใน SQL Editor
3. สร้าง Storage Bucket ชื่อ `product-images` (Public)
4. (ถ้าต้องการ) รัน `Add_2FA_Columns.sql` และ `Create_AuditLogs.sql`

---

## 🔑 Environment Variables

### Frontend (`.env.local`)

```env
NEXT_PUBLIC_SUPABASE_URL=https://xxxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhb...
NEXT_PUBLIC_API_URL=http://localhost:8080
```

### Backend (`.env`)

```env
DATABASE_URL=postgresql://...
SUPABASE_URL=https://xxxxx.supabase.co
SUPABASE_JWT_SECRET=your-jwt-secret
SUPABASE_SERVICE_KEY=eyJhb...
OMISE_SECRET_KEY=skey_test_...
HOST=0.0.0.0
PORT=8080
```

---

## 📁 Project Structure

```
Siwabeetle Shop/
├── frontend/                   # Next.js App
│   ├── src/
│   │   ├── app/                # Pages (App Router)
│   │   │   ├── page.tsx        # หน้าหลัก (Product catalog)
│   │   │   ├── payment/        # ชำระเงิน PromptPay
│   │   │   ├── profile/        # โปรไฟล์ + Admin Dashboard
│   │   │   ├── wishlist/       # รายการโปรด
│   │   │   ├── products/       # รายละเอียดสินค้า
│   │   │   └── auth/           # Login / Register
│   │   ├── components/         # UI Components
│   │   ├── hooks/              # React Context (Auth, Cart, Wishlist)
│   │   ├── lib/                # API helpers, Supabase client
│   │   └── types/              # TypeScript definitions
│   ├── next.config.ts          # Image optimization, CSP, Security headers
│   └── package.json
├── backend/                    # Rust API
│   ├── src/
│   │   ├── main.rs             # Router setup
│   │   ├── routes.rs           # All API handlers
│   │   ├── auth.rs             # JWT verification (ES256/HS256)
│   │   ├── models.rs           # Data models
│   │   └── totp.rs             # 2FA TOTP
│   └── Cargo.toml
├── supabase/
│   └── schema.sql              # Database schema + RLS + Triggers
├── SRS.md                      # Software Requirements Specification
└── README.md
```

---

## 🔒 Security Features

- **Zero-Trust Architecture** — Frontend read-only, all writes through Backend + Service Role
- **Row Level Security (RLS)** — ทุกตารางมี RLS policy enforce
- **2FA (TOTP)** — Admin operations ต้องผ่าน Google Authenticator
- **JWT ES256** — Asymmetric key verification via JWKS endpoint
- **CSP Headers** — Content-Security-Policy, X-Frame-Options, X-Content-Type-Options
- **Audit Logging** — บันทึกทุก admin action พร้อม timestamp และ IP
- **TOTP Auto-expiry** — รหัส 2FA ลบจาก localStorage อัตโนมัติหลัง 60 วินาที
- **Stock Guard** — Double-check stock ฝั่ง Backend + Rollback ถ้าสินค้าหมด
- **Secured API** — `totp_secret` ถูก skip serialization ใน JSON response

---

## ⚡ Performance

| Metric | Score |
|--------|-------|
| Real Experience Score | **91** |
| First Contentful Paint | **0.92s** |
| Largest Contentful Paint | **3.38s** → กำลังลดลง |
| Interaction to Next Paint | **8ms** |
| Cumulative Layout Shift | **0.01** |
| Time to First Byte | **0.06s** |

**เทคนิคที่ใช้:** `next/image` optimization, Payment page restructuring (text-first LCP), Image priority preloading, Shimmer loading skeleton, Cart hydration guard

---

## 📝 API Documentation

ดูรายละเอียด API Endpoints ทั้งหมดได้ที่ [SRS.md](./SRS.md#5-api-endpoints)

---

## 👤 Author

**Siwakorn Bunde** (siwakon8285)  
📘 [Facebook](https://www.facebook.com/siwakorn.bunde.2024)

---

© 2026 Siwabeetle Shop. All rights reserved.
