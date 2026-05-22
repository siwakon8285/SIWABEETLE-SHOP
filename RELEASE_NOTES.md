# Siwabeetle Shop v1.0.0 Release Notes

First production-ready release for Siwabeetle Shop.

## Highlights

- Public product catalog with search, category filters, product detail pages, SEO metadata, sitemap, robots.txt, Open Graph, and Product JSON-LD.
- Customer account flow with Supabase Auth, email confirmation UX hardening, profile, wishlist, order history, address book, and shipment tracking.
- Checkout reliability with PromptPay QR, payment slip upload, idempotency keys, transaction-based order creation, stock race-condition guards, and product cache invalidation.
- Admin dashboard split into `/admin` routes with role guard and 2FA gate.
- Admin product workflow with create/update/archive, inventory updates, low-stock visibility, cache invalidation, and stock movement ledger.
- Admin order workflow with payment slip review, rejection reason modal, tracking carrier whitelist, shipped status guard, archive flow, and restock protection.
- Notification center for customer/admin updates.
- Audit log viewer for security visibility.
- Analytics/reporting dashboard with revenue metrics, order status breakdown, action queue, top products, low-stock products, and CSV export.

## Security

- Zero-trust frontend model: privileged writes go through the backend.
- Supabase service role key is backend-only.
- Admin endpoints verify role server-side.
- Sensitive admin actions require 2FA.
- TOTP secret storage uses encryption.
- Backend config fails fast for required production env.
- Public RLS policies are hardened.
- Private pages are excluded from indexing.
- Payment slip access uses backend-controlled signed URLs.
- Stale Supabase refresh tokens are cleared gracefully without exposing raw auth errors to users.

## Reliability

- Checkout uses `X-Idempotency-Key` to prevent duplicate orders on retry or double submit.
- Order creation wraps order, order items, stock decrement, delivery snapshot, and stock movement recording in one transaction.
- Product stock decrement uses `WHERE stock >= qty AND archived_at IS NULL`.
- Product/order caches are invalidated after relevant mutations.
- Redis is optional; the app degrades gracefully without cache.
- Order archive is soft-delete style and preserves audit/history.
- `stock_restored_at` prevents double restock on repeated archive attempts.
- `stock_movements.product_id` uses `ON DELETE RESTRICT` to preserve inventory ledger integrity.

## Verification Required Before Tag

Backend:

```powershell
cd backend
cargo check
cargo clippy -- -D warnings
cargo test
cargo audit --ignore RUSTSEC-2023-0071 --ignore RUSTSEC-2025-0134
```

Frontend:

```powershell
cd frontend
npm test
npm run build
npm run lint
npm audit --audit-level=high
npm run test:e2e
```

Production smoke test:

- Open production home page and product detail page.
- Sign up, confirm email, log in, and open profile.
- Add/update/default a delivery address.
- Add product to cart, create PromptPay order, and upload payment slip.
- Admin enters `/admin` through 2FA.
- Admin approves/rejects slip, saves carrier/tracking, marks shipped, and archives a test order.
- Customer tracking shows final shipment status.
- `/robots.txt` and `/sitemap.xml` open successfully.

## Known Accepted Risks

- `cargo audit` currently ignores accepted upstream advisories:
  - `RUSTSEC-2023-0071`
  - `RUSTSEC-2025-0134`
- Admin notification read state is shared because the shop currently has one admin.
- Redis is optional. Without Redis, cache, distributed rate limit state, and 2FA session persistence are reduced, but core flows still work.

## Release Checklist

Use `RELEASE_CHECKLIST.md` before merging/tagging and `PRODUCTION.md` during deployment.
