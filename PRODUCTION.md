# Production Readiness Runbook

Use this runbook before and after deploying Siwabeetle Shop to production.

## 1. Environment Checklist

### Backend: Render

Required:

- `APP_ENV=production`
- `DATABASE_URL`
- `SUPABASE_URL`
- `SUPABASE_SERVICE_KEY`
- `SUPABASE_JWT_SECRET`
- `ALLOWED_ORIGINS`
- `PROMPTPAY_PHONE`
- `TOTP_ENCRYPTION_KEY`

Recommended:

- `REDIS_URL`
- `HOST=0.0.0.0`
- `PORT` from the hosting platform

Rules:

- `APP_ENV=production` must be set in production.
- `ALLOWED_ORIGINS` must include the canonical Vercel domain.
- Do not use `*` in `ALLOWED_ORIGINS`.
- The backend also allows this project's Vercel preview pattern:

```text
https://siwabeetle-shop-*-siwakon8285s-projects.vercel.app
```

### Frontend: Vercel

Required:

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `NEXT_PUBLIC_API_URL`
- `NEXT_PUBLIC_SITE_URL`

Rules:

- `NEXT_PUBLIC_API_URL` must point to the production backend, not localhost.
- `NEXT_PUBLIC_SITE_URL` must be the canonical public site URL.

Canonical production site:

```text
https://siwabeetle-shop.vercel.app
```

## 2. Supabase Checklist

- Apply all migrations from `backend/migrations`.
- Confirm all exposed public tables have RLS enabled.
- Confirm `public._sqlx_migrations` is not publicly readable.
- Confirm `stock_notifications` does not have permissive `USING (true)` policy.
- Confirm `public.handle_new_user()` and `public.update_updated_at()` set `search_path`.
- Confirm execute on `public.handle_new_user()` is revoked from `PUBLIC`, `anon`, and `authenticated`.
- Enable leaked password protection in Supabase Dashboard.
- Confirm storage buckets:
  - `product-images`
  - `payment-slips`
- Confirm service role key is used by backend only.

## 3. Data Safety Checks

Order and inventory lifecycle must be durable:

- `orders.archived_at` exists.
- `orders.stock_restored_at` exists.
- `products.archived_at` exists.
- `stock_movements` exists.
- `stock_movements.product_id` is `NOT NULL`.
- `stock_movements.product_id` uses `ON DELETE RESTRICT`.

Run this SQL in Supabase:

```sql
SELECT
    rc.delete_rule,
    c.is_nullable
FROM information_schema.referential_constraints rc
JOIN information_schema.key_column_usage kcu
    ON rc.constraint_name = kcu.constraint_name
JOIN information_schema.columns c
    ON c.table_schema = kcu.table_schema
    AND c.table_name = kcu.table_name
    AND c.column_name = kcu.column_name
WHERE kcu.table_schema = 'public'
    AND kcu.table_name = 'stock_movements'
    AND kcu.column_name = 'product_id';
```

Expected result:

```text
delete_rule = RESTRICT
is_nullable = NO
```

## 4. Deploy Order

1. Apply Supabase migrations.
2. Deploy backend.
3. Check backend health:

```text
GET /health -> OK
GET /ready -> { "status": "ready", "db": "ok", "redis": "ok" | "unavailable" }
```

4. Deploy frontend.
5. Confirm Vercel env values.
6. Run production smoke test.

## 5. Manual Smoke Test

Public:

- Home page loads products.
- Product detail page opens.
- Search and filters work.
- `/robots.txt` opens.
- `/sitemap.xml` opens.
- Home page source includes WebSite JSON-LD.
- Product page source includes canonical URL, Open Graph, and Product JSON-LD.

User:

- User can register.
- Email confirmation callback works.
- Login works.
- `/profile` opens.
- Address CRUD works.
- Default address can be set.
- Cart can proceed to `/payment`.
- Order and PromptPay QR can be created.
- Payment slip can be uploaded.
- Tracking shows carrier and tracking number after admin update.

Admin:

- `/admin` requires 2FA.
- Correct TOTP unlocks dashboard.
- Analytics load.
- Product create/update/archive works.
- Manual stock update works.
- Slip approve/reject works.
- Tracking number + carrier can be saved.
- Mark shipped works.
- Archive test order works.
- Audit log shows important actions.

Security:

- Non-admin user cannot access `/admin`.
- Admin endpoint without 2FA session/code is rejected.
- Browser console has no serious red errors after login and 2FA.
- Network has no production CORS errors.

Operations:

- `/health` returns `OK`.
- `/ready` returns `200` with `"db": "ok"`.
- `/ready` may return `"redis": "unavailable"` when Redis is not configured or temporarily down.
- Render logs have no repeated readiness database failures.

## 6. Verification Commands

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

Linux CI runners need browser dependencies for Playwright:

```bash
npx playwright install --with-deps chromium
```

## 7. Rollback

For backup and recovery rehearsal, use `BACKUP_RECOVERY_DRILL.md` before any major release or risky infrastructure change.

Frontend rollback:

- Use Vercel deployment history.
- Promote the last known good deployment.
- Re-run smoke test.

Backend rollback:

- Use Render deploy history.
- Redeploy last known good backend version.
- Check `/health`.
- Check `/ready`.
- Re-run checkout and admin smoke tests.

Database rollback:

- Prefer forward repair migrations.
- Do not run destructive manual rollback on production without a fresh backup.
- For emergency recovery, restore Supabase backup and redeploy matching backend/frontend versions.
- RPO target: 24 hours.
- RTO target: 2 hours.
- Storage objects need their own recovery/export path; do not assume database backup restores object files.

## 8. Operational Notes

- Redis is optional. Without Redis, cache, distributed rate limiting state, and 2FA session persistence are reduced.
- Use `/health` for liveness and `/ready` for readiness.
- If admin is asked for 2FA too often, check `REDIS_URL` and backend logs.
- If product stock looks stale, check product cache invalidation after checkout/admin mutations.
- If slip preview fails, check `payment-slips`, signed URL helper, and backend service role key.
- If Vercel preview CORS fails, confirm preview URL matches `siwabeetle-shop-*-siwakon8285s-projects.vercel.app`.
