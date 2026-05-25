# Backup & Recovery Drill

Use this document to rehearse recovery before major releases and after risky infrastructure changes.

This is a manual drill. Do not store real database dumps, connection strings, service role keys, or customer data in this repository.

## Objectives

- Confirm backups exist and are usable.
- Confirm recovery steps are understood before an incident.
- Confirm app verification after restore is clear and repeatable.
- Keep recovery work aligned with zero-trust and secret-handling rules.

## Recovery Targets

- RPO: 24 hours
  - The shop can accept losing up to one day of data in the worst case.
  - Daily Supabase backups are acceptable for the current shop size.
- RTO: 2 hours
  - The shop should be usable again within two hours.
  - Vercel and Render rollback should be faster than the full RTO.

## What Must Be Recoverable

Database:

- Product catalog and product archive state
- Profiles and delivery addresses
- Orders, order items, delivery snapshots, payment slip metadata
- Notifications and audit logs
- Stock movement ledger
- SQLx migration history and RLS policies

Storage:

- `product-images`
- `payment-slips`

Application/platform:

- Vercel frontend deployment
- Render backend deployment
- Production environment variables stored outside the repo
- Supabase Auth configuration and URL settings

Important Supabase note:

- Supabase database backups cover the database, not the actual files stored through the Storage API. The database contains storage metadata, but storage objects need their own recovery/export plan. See the official Supabase database backup docs: https://supabase.com/docs/guides/platform/backups
- Supabase Storage objects can be downloaded/exported through Storage tooling. See the official storage download docs: https://supabase.com/docs/guides/storage/management/download-objects

## Safety Rules

- Never run destructive restore tests against production.
- Never commit DB dumps, storage object exports, `.env` files, or screenshots containing secrets.
- Never paste `DATABASE_URL`, `SUPABASE_SERVICE_KEY`, JWT secrets, TOTP secrets, or customer payment data into issue comments or docs.
- Prefer forward repair migrations for schema mistakes.
- Restore production only after confirming a fresh backup exists.
- Record the drill result without copying customer PII into the repo.

## Drill Frequency

- Before `v1.0.0` release.
- After migrations that touch orders, products, stock, RLS, auth, or storage.
- After changing hosting/provider configuration.
- At least once per quarter while the shop is active.

## Drill 1: Backup Inventory

Goal: confirm every recoverable system has an owner and restore path.

Checklist:

- [ ] Supabase database backup status is visible in Dashboard.
- [ ] Latest backup timestamp is within the 24-hour RPO.
- [ ] Storage buckets `product-images` and `payment-slips` exist.
- [ ] Storage object export/download path has been tested on a non-sensitive sample object.
- [ ] Vercel has a known-good previous deployment.
- [ ] Render has a known-good previous backend deploy.
- [ ] Production env values are stored in a secure password manager or platform env store.
- [ ] `backend/migrations` is committed and matches production schema.
- [ ] `BACKUP_RECOVERY_DRILL.md`, `PRODUCTION.md`, and `OPERATIONS.md` are available to the operator.

Evidence to record:

```text
Drill date:
Operator:
Supabase backup latest timestamp:
Storage sample object checked:
Vercel rollback target:
Render rollback target:
Result:
Notes:
```

## Drill 2: Schema And Migration Integrity

Goal: prove the repo can explain the production schema.

Run safe read-only checks in Supabase SQL Editor:

```sql
SELECT version, description, installed_on
FROM public._sqlx_migrations
ORDER BY version DESC
LIMIT 10;
```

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

Expected:

- Latest migration exists in `_sqlx_migrations`.
- `stock_movements.product_id` is `NOT NULL`.
- `stock_movements.product_id` uses `ON DELETE RESTRICT`.
- No old executable `-- down` rollback block is expected to run forward.

## Drill 3: Restore Rehearsal

Goal: rehearse without risking production.

Preferred target:

- Supabase staging project, Supabase branch, or another isolated restore target.

Steps:

1. Confirm the target is not production.
2. Restore or duplicate from the selected Supabase backup using Supabase Dashboard or supported tooling.
3. Apply any repo migrations that are newer than the restored backup.
4. Configure target env values in the staging backend/frontend only.
5. Do not copy production service role keys into local files.
6. Run readiness checks:

```text
GET /health -> OK
GET /ready -> 200 with "db": "ok"
```

7. Verify storage:
   - Product image sample loads.
   - Payment slip sample opens only through the signed URL flow.
8. Record result in the drill log.

## Drill 4: Application Smoke Test After Restore

Use staging or the isolated restore target.

Public:

- [ ] Home page loads products.
- [ ] Product detail page opens.
- [ ] Search/filter work.

User:

- [ ] Login works with a non-production test user.
- [ ] Profile opens.
- [ ] Delivery address loads.
- [ ] Order history loads.

Checkout:

- [ ] Cart can open `/payment`.
- [ ] Create order + PromptPay QR works with test data.
- [ ] Stock decrement works.
- [ ] Duplicate checkout is blocked by idempotency key.

Admin:

- [ ] `/admin` requires role + 2FA.
- [ ] Analytics load.
- [ ] Order detail opens.
- [ ] Tracking update works on a test order.
- [ ] Archive test order does not hard delete order history.

Security:

- [ ] Non-admin cannot access admin endpoints.
- [ ] Browser console has no serious red errors.
- [ ] No CORS error from the target frontend.

## Incident Decision Tree

```text
Incident detected
    |
    v
Is the database reachable?
    |-- Yes --> Prefer forward repair
    |           - Patch code or migration
    |           - Redeploy affected layer
    |           - Run smoke test
    |
    |-- No --> Restore from Supabase backup
                |
                v
        Do migrations match the restored schema?
                |-- Yes --> Smoke test, then reopen
                |
                |-- No  --> Apply migrations first
                           Smoke test, then reopen
```

## Recovery Playbooks

### Frontend-only incident

Use when the backend and database are healthy but Vercel release is broken.

1. Promote last known-good Vercel deployment.
2. Confirm `NEXT_PUBLIC_API_URL` and `NEXT_PUBLIC_SITE_URL`.
3. Open home page, product detail, `/robots.txt`, and `/sitemap.xml`.
4. Run core smoke test.

### Backend-only incident

Use when frontend loads but API errors increased after backend deploy.

1. Check `/health`.
2. Check `/ready`.
3. Review Render logs.
4. Roll back Render to last known-good deploy or forward repair if the fix is trivial.
5. Re-run checkout and admin smoke tests.

### Database incident

Use when `/ready` returns `503`, database writes fail, or schema is inconsistent.

1. Stop risky deploys.
2. Confirm latest Supabase backup timestamp.
3. Decide forward repair vs restore.
4. If restoring, use Supabase-supported restore target first when possible.
5. Apply missing migrations if needed.
6. Verify RLS/security policies.
7. Re-run full smoke test.

### Storage incident

Use when product images or payment slip previews fail but database is healthy.

1. Confirm buckets exist.
2. Confirm object paths in DB metadata.
3. Confirm signed URL helper works.
4. Restore or re-upload missing storage objects from the approved external backup/export source.
5. Never make `payment-slips` public as a shortcut.

## Drill Log Template

Copy this section into the release notes, private incident tracker, or secure ops log. Do not include secrets or customer PII.

```text
Date:
Operator:
Scenario:
Target environment:
Backup timestamp:
Estimated RPO:
Start time:
End time:
Actual RTO:
Decision path:
Migrations applied:
Storage verified:
Smoke test result:
Issues found:
Follow-up actions:
Approved for release:
```
