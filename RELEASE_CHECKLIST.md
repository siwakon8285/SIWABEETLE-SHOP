# Release Checklist: Siwabeetle Shop v1.0.0

Use this checklist before merging to `main`, creating `v1.0.0`, and opening the production shop.

## 1. Security Final Check

- [ ] Supabase Security Advisor has no Critical issues.
- [ ] Supabase leaked password protection is enabled.
- [ ] RLS is enabled on all exposed public tables.
- [ ] `public._sqlx_migrations` is not publicly readable.
- [ ] `stock_notifications` has no permissive `USING (true)` policy.
- [ ] `public.handle_new_user()` and `public.update_updated_at()` have fixed `search_path`.
- [ ] `public.handle_new_user()` execute permission is revoked from `PUBLIC`, `anon`, and `authenticated`.
- [ ] Supabase service role key exists only in backend/Render env.
- [ ] Admin endpoints use backend `verify_admin`.
- [ ] Sensitive admin actions require 2FA.
- [ ] `/admin`, `/profile`, `/payment`, and `/wishlist` are not indexed.
- [ ] Browser console has no serious red errors in core flows.
- [ ] Production domain and Vercel preview domain have no CORS errors.

## 2. Production Env Check

### Vercel

- [ ] `NEXT_PUBLIC_API_URL`
- [ ] `NEXT_PUBLIC_SITE_URL`
- [ ] `NEXT_PUBLIC_SUPABASE_URL`
- [ ] `NEXT_PUBLIC_SUPABASE_ANON_KEY`

### Render

- [ ] `APP_ENV=production`
- [ ] `DATABASE_URL`
- [ ] `SUPABASE_URL`
- [ ] `SUPABASE_SERVICE_KEY`
- [ ] `SUPABASE_JWT_SECRET`
- [ ] `ALLOWED_ORIGINS`
- [ ] `PROMPTPAY_PHONE`
- [ ] `TOTP_ENCRYPTION_KEY`
- [ ] `REDIS_URL` if Redis is used

Rules:

- [ ] Production `NEXT_PUBLIC_API_URL` is not localhost.
- [ ] Production `NEXT_PUBLIC_SITE_URL` is the canonical site URL.
- [ ] `ALLOWED_ORIGINS` includes `https://siwabeetle-shop.vercel.app`.
- [ ] `ALLOWED_ORIGINS` does not use `*`.

## 3. Database And Storage Check

- [ ] All migrations in `backend/migrations` have been applied.
- [ ] `products.archived_at`, `orders.archived_at`, and `orders.stock_restored_at` exist.
- [ ] `stock_movements` exists.
- [ ] `stock_movements.product_id` is `NOT NULL`.
- [ ] `stock_movements.product_id` uses `ON DELETE RESTRICT`.
- [ ] `product-images` bucket exists.
- [ ] `payment-slips` bucket exists.
- [ ] Payment slip preview works through signed URL flow.

Useful SQL check:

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

Expected: `RESTRICT` and `NO`.

## 4. SEO / Public Check

- [ ] `/robots.txt` opens.
- [ ] `/sitemap.xml` opens.
- [ ] Home page has title, description, canonical URL, Open Graph, and WebSite JSON-LD.
- [ ] Product pages have title, description, canonical URL, Open Graph, and Product JSON-LD.
- [ ] Shared product link preview is correct.
- [ ] Google Search Console is ready to submit sitemap.

## 5. Backup & Recovery

- [ ] Supabase backup policy has been checked.
- [ ] Latest Supabase backup timestamp is within the 24-hour RPO.
- [ ] Recovery target RTO is 2 hours.
- [ ] Migrations are committed and match production schema.
- [ ] `BACKUP_RECOVERY_DRILL.md` has been reviewed.
- [ ] A backup/recovery drill has been completed for this release or explicitly deferred.
- [ ] Storage object recovery path for `product-images` and `payment-slips` has been checked.
- [ ] Vercel rollback process is known.
- [ ] Render rollback process is known.
- [ ] Production env values are stored securely outside the repo.
- [ ] No secret, service role key, TOTP secret, or password is committed.

## 6. Monitoring & Operations

- [ ] `GET /health` returns `200 OK` with `OK`.
- [ ] `GET /ready` returns `200` with `"status": "ready"` and `"db": "ok"`.
- [ ] Redis unavailable is treated as degraded/optional, not a failed readiness state.
- [ ] Backend monitor checks `/health` and `/ready`.
- [ ] Frontend monitor checks home, `/robots.txt`, and `/sitemap.xml`.
- [ ] `OPERATIONS.md` incident response flow has been reviewed.

## 7. Final Verify Commands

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

## 8. Production Smoke Test

Public:

- [ ] Home page loads products.
- [ ] Product detail page opens.
- [ ] Search and category filter work.
- [ ] Product can be added to cart.

Auth/User:

- [ ] New user can register.
- [ ] Email confirmation callback works.
- [ ] Login works without raw `Email not confirmed` UX.
- [ ] Profile opens.
- [ ] Address can be added, edited, deleted, and set default.
- [ ] Checkout creates order and PromptPay QR.
- [ ] Payment slip upload works.
- [ ] Profile shows order history and slip.
- [ ] Tracking shows order status, carrier, and tracking number.

Admin:

- [ ] `/admin` requires 2FA.
- [ ] Dashboard analytics load.
- [ ] Product create/update/archive works.
- [ ] Manual stock update works.
- [ ] Slip approve/reject works.
- [ ] Tracking number and carrier can be saved.
- [ ] Order can be marked shipped.
- [ ] Test order can be archived without hard deleting history.
- [ ] Audit log shows important admin actions.

Operations:

- [ ] `/health` returns `OK`.
- [ ] `/ready` returns `200` with `"db": "ok"`.
- [ ] Render logs have no repeated readiness database failures.

## 9. Merge / Tag / Release

After all checks pass:

```powershell
git checkout main
git pull
git merge <branch-name>
git tag v1.0.0
git push origin main --tags
```

After deploy:

- [ ] Vercel deployment status is Ready.
- [ ] Render logs have no startup error.
- [ ] Production smoke test passes again.
- [ ] GitHub Release is created from `RELEASE_NOTES.md`.
- [ ] Release owner/date is recorded below.

Release owner:

Release date:

Production URL:
