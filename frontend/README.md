# Siwabeetle Shop Frontend

Frontend ของ Siwabeetle Shop เป็น Next.js App Router สำหรับร้านขายด้วงและอุปกรณ์การเลี้ยงออนไลน์ เชื่อมต่อ Rust/Axum API, Supabase Auth และ Supabase Storage

Live: https://siwabeetle-shop.vercel.app

## Tech Stack

| Layer | Technology |
| --- | --- |
| Framework | Next.js 16.2.6 App Router |
| UI | React 19, TypeScript strict, Tailwind CSS |
| Auth | Supabase Auth |
| API | Rust/Axum backend ผ่าน `NEXT_PUBLIC_API_URL` |
| Tests | Vitest + Playwright |
| Deployment | Vercel |

## Main Routes

| Route | Purpose |
| --- | --- |
| `/` | Product catalog |
| `/products/[id]` | Product detail + SEO metadata |
| `/payment` | Checkout, PromptPay QR, payment slip upload |
| `/profile` | Customer profile, addresses, order history, tracking |
| `/wishlist` | Customer wishlist |
| `/admin` | Admin dashboard |
| `/admin/products` | Product and inventory management |
| `/admin/orders` | Order, payment slip, and tracking management |
| `/admin/audit-logs` | Admin audit log viewer |
| `/admin/settings` | Admin 2FA settings |

## Setup

```bash
cd frontend
npm install
cp .env.example .env.local
npm run dev
```

Required frontend environment variables are documented in [`.env.example`](./.env.example).

Production must set:

```env
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
NEXT_PUBLIC_API_URL=
NEXT_PUBLIC_SITE_URL=
```

Do not point production `NEXT_PUBLIC_API_URL` to localhost.

## Verify

```bash
npm test
npm run lint
npm run build
npm audit --audit-level=high
npm run test:e2e
```

## Security Notes

- Frontend is an untrusted client; all privileged writes go through the backend.
- Supabase service role keys must never be exposed in this app.
- Admin pages require backend role verification and 2FA for sensitive actions.
- Private user routes are excluded from indexing by `robots.txt`.

## Documentation

- Full system requirements: [../SRS.md](../SRS.md)
- Production checklist: [../PRODUCTION.md](../PRODUCTION.md)
- Release checklist: [../RELEASE_CHECKLIST.md](../RELEASE_CHECKLIST.md)
