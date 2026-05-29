# Monitoring & Operations Runbook

Use this runbook after production deploys and during incident response.

## Signals

### Backend liveness

```text
GET /health -> 200 OK
Body: OK
```

Use this for "is the process running?" checks.

### Backend readiness

```text
GET /ready -> 200 OK
Body: { "status": "ready", "db": "ok", "redis": "ok" | "unavailable" }
```

Use this for "can the backend accept traffic?" checks.

Rules:

- Database is required. If DB check fails, `/ready` returns `503`.
- Redis is optional. If Redis is missing or unavailable, `/ready` still returns `200` with `"redis": "unavailable"`.
- The response must not include connection strings, hostnames, credentials, stack traces, or raw database errors.

## Recommended Monitors

Backend:

- Liveness: `GET <backend-url>/health` every 60 seconds.
- Readiness: `GET <backend-url>/ready` every 60 seconds.
- Alert if `/health` fails 3 times in a row.
- Alert if `/ready` returns non-200 or `"db"` is not `"ok"`.
- Warn, but do not page, if `"redis"` is `"unavailable"` for more than 10 minutes.

Frontend:

- Monitor `GET https://siwabeetle-shop.vercel.app/`.
- Monitor `GET https://siwabeetle-shop.vercel.app/robots.txt`.
- Monitor `GET https://siwabeetle-shop.vercel.app/sitemap.xml`.
- Check Vercel deployment status and Speed Insights after deploys.

Supabase:

- Check Security Advisor after schema or RLS changes.
- Watch Auth logs for repeated login failures or confirmation callback errors.
- Watch database error rate and connection pool usage.
- Confirm backups are active before major releases.
- Use `BACKUP_RECOVERY_DRILL.md` to rehearse restore before major releases.

Render:

- Watch startup logs after backend deploys.
- Watch for repeated `Database error`, `Readiness database check failed`, or rate-limit warnings.

## Admin Maintenance Console

Use `/admin/maintenance` after deploys and during low-risk incident triage. The page is inside the Admin layout and requires the normal Admin 2FA session.

What it shows:

- `/ready` style system status: API readiness, database status, Redis status, backend version, and uptime.
- Read-only integrity counts: orders by status, archived orders, products with zero stock, unread notifications, and payment slips waiting for review.
- Manual cache actions for product and order cache. These actions call a backend endpoint that requires Admin 2FA and writes an audit log entry.
- Static quick links to Supabase, Render, Vercel, and the backend `/ready` URL.

Safety rules:

- Do not expose customer names, phone numbers, addresses, payment slip URLs, tokens, or service keys on this page.
- Treat Redis as optional. Missing Redis should show degraded/unavailable, not a full outage.
- Use cache invalidation as a recovery tool for stale product/order UI after confirming the underlying database data is correct.

## Alert Severity

High:

- `/ready` returns `503`.
- Product list or checkout returns repeated `500`.
- Admin 2FA check fails for valid code after Redis/backend deploy.
- Supabase Security Advisor reports Critical issues.

Medium:

- Redis is unavailable for more than 10 minutes.
- Vercel preview URL has CORS errors.
- Payment slip signed URL generation fails.
- Email confirmation callback errors increase.

Low:

- Product cache is stale but checkout guard still prevents oversell.
- Speed Insights shows slow pages without functional failures.

## Incident Response

1. Identify the symptom:
   - Frontend down
   - Backend down
   - DB unavailable
   - Auth issue
   - Storage/slip issue
   - Checkout/order issue
2. Check `/health`.
3. Check `/ready`.
4. Check Render logs for backend errors.
5. Check Supabase dashboard for database/auth/storage status.
6. Check Vercel deployment and runtime logs.
7. Open `/admin/maintenance` to compare readiness, data counts, and cache status without exposing customer data.
8. If the incident looks like stale product/order data, use the cache invalidation action after confirming database data is correct.
9. If the incident started after a deploy, roll back the smallest affected layer first:
   - Frontend deploy
   - Backend deploy
   - Database migration only if a forward repair is impossible and a backup is ready
10. For database or storage incidents, follow `BACKUP_RECOVERY_DRILL.md`.
11. Re-run the production smoke test in `PRODUCTION.md`.
12. Record what happened and what was changed.

## Log Hygiene

Never log:

- Passwords
- JWTs or refresh tokens
- Supabase service role key
- TOTP code or TOTP secret
- Payment slip contents or signed URLs
- Full customer address or phone number in new logs

Allowed logs:

- Route/method/status/latency from TraceLayer
- Internal error class and safe message
- Dependency health result using `ok` or `unavailable`
- Order/product IDs where needed for debugging

## Manual Checks

PowerShell:

```powershell
Invoke-WebRequest <backend-url>/health
Invoke-WebRequest <backend-url>/ready
# After Admin login + 2FA, open:
# https://siwabeetle-shop.vercel.app/admin/maintenance
```

curl:

```bash
curl -i <backend-url>/health
curl -i <backend-url>/ready
```
