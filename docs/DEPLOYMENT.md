# Deployment, Migration, Release & Rollback Plan

> **Status:** Operational runbook ready for production preparation. Cloud infrastructure, domain/HTTPS, object storage, and map/email providers still require owner selection before go-live (see [TODO.md](TODO.md) Phase 13).

---

## 1. Environment & secret checklist

Before deploying any release:

- Use **separate** credentials for development, staging, and production (never reuse local `.env` values).
- Set required environment variables in the host secret manager:
  - `NODE_ENV=production`
  - `API_PORT`, `API_HOST`, `API_PUBLIC_URL`, `WEB_ORIGIN` (exact HTTPS origin)
  - `DATABASE_URL` (least-privilege app DB account; migration runner can use elevated account separately)
  - `SESSION_SECRET` and `CSRF_SECRET` (independent cryptographically random values, >= 32 bytes each)
  - `COOKIE_SECURE=true`, `COOKIE_SAME_SITE=lax`
  - `NEXT_PUBLIC_API_BASE_URL` (HTTPS API URL)
  - Optional licensed map/routing/storage variables only after license & quota review (**ADR-005**)
- Verify database ports (`3306`) are **never** exposed publicly.
- Ensure `.env` files are never copied into Docker images or committed to Git.

---

## 2. Database migration plan (Prisma ORM 7 LTS)

Local AMPPS runs MySQL `8.0.43`, pinned to **Prisma ORM 7 LTS** (`7.10.1`, **ADR-007**).

### Rules
1. **Expand-then-contract:** Make schema changes backwards-compatible with the currently running API whenever possible (add nullable columns / new tables first; remove deprecated columns in a later release).
2. **Never run `prisma migrate dev` in production.** Always use `prisma migrate deploy`.
3. **Never edit an already-applied migration SQL file.** Add a new forward migration instead.

### Verified procedure
1. Take a consistent logical backup before any migration (same command verified in the Phase 12 drill):
   ```powershell
   mysqldump --single-transaction --routines --triggers -u <backup_user> -p <db_name> > backup-YYYYMMDD-HHMM.sql
   ```
   Confirm the backup file is non-empty and store it in encrypted off-host backup storage.
2. Check migration status:
   ```powershell
   pnpm --filter @explore-cambo/api exec prisma migrate status
   ```
3. Apply pending migrations against the target database:
   ```powershell
   pnpm --filter @explore-cambo/api db:deploy
   ```
4. Verify schema state:
   ```powershell
   pnpm --filter @explore-cambo/api exec prisma migrate status
   ```
5. On a brand-new environment only, seed system roles (`traveler`, `moderator`, `admin`):
   ```powershell
   pnpm --filter @explore-cambo/api db:seed
   ```
   (Idempotent; safe to re-run.)

---

## 3. Release checklist

Complete in order for each production release:

- [ ] CI gates green: `pnpm format:check`, `pnpm lint`, `pnpm typecheck`, `pnpm test`, `RUN_DB_TESTS=1 pnpm --filter @explore-cambo/api test`, `pnpm build`.
- [ ] Dependency audit reviewed: `pnpm audit --prod` reports no unmitigated high/critical vulnerabilities.
- [ ] Verified pre-deploy database backup exists and restore procedure was tested on a non-production database.
- [ ] Staging smoke test passed (health check, bilingual EN/KM discovery, auth/CSRF, planner edit & conflict handling, admin RBAC).
- [ ] Database migrations applied via `prisma migrate deploy`.
- [ ] API deployed and healthy (`GET /api/v1/health` returns `200`, `database.status === "connected"`, `x-content-type-options` present, no `x-powered-by`).
- [ ] Web deployed and serves `/en`, `/km`, `/en/explore`, `/km/explore`, `/en/planner`, `/en/admin` cleanly over HTTPS.
- [ ] Anonymous probes to `/api/v1/users/me`, `/api/v1/trips`, and `/api/v1/admin/overview` return `401`.
- [ ] Post-release monitoring checked (error rate, latency, 429 rate-limit triggers, DB connections).
- [ ] Update [PROGRESS.md](PROGRESS.md) with release commit hash, date, and migration tag.

---

## 4. Rollback plan

### Application-only rollback (schema backwards-compatible)
1. Redeploy the previous known-good API and Web build artifacts/container tags.
2. Confirm `GET /api/v1/health` returns `200` with `database.status: "connected"`.
3. Re-run the smoke checks (login/logout, discovery, planner load).

### Database rollback (destructive or incompatible migration)
1. Stop API write traffic (maintenance mode or scale API workers to `0`).
2. Restore the pre-migration backup into a **fresh verification database** first (never overwrite the primary blind):
   ```powershell
   mysql -u <admin_user> -p -e "CREATE DATABASE restore_check CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
   mysql -u <admin_user> -p restore_check < backup-YYYYMMDD-HHMM.sql
   ```
3. Verify table count and key tables (`_prisma_migrations`, `roles`, `users`, `places`, `trips`).
4. Cut over the application connection string to the restored database (or perform an atomic rename/restore per host runbook), then redeploy the matching previous API + Web release.
5. Keep the failed database copy read-only for incident diagnosis until sign-off, then delete securely.

---

## 5. Media, maps & observability
- **Media:** Store production uploads in object storage (not local ephemeral disk) with private writes, public reads only for rights-cleared assets, image resizing, and retention policies.
- **Maps & external services:** Confirm tile/style licensing, display visible attribution, restrict API keys by domain/referrer, and monitor quotas/Cambodia coverage independently of routing (**ADR-005**).
- **Observability:** Forward structured JSON logs with sensitive-data scrubbing, monitor API latency/`5xx`/`429` spikes and MySQL slow queries, and keep an incident owner contact.

## 6. Incident notes & takedown readiness
- **Media rights takedown:** Set asset `rightsStatus` to `withdrawn` via `/[locale]/admin` → **Media rights** (or `PATCH /api/v1/admin/media/:id`) and purge CDN cache if applicable.
- **Compromised credentials:** Rotate `SESSION_SECRET` / `CSRF_SECRET` and truncate/revoke active rows in `sessions` immediately.
- **Stale travel facts:** Mark affected places `stale` in `/[locale]/admin` → **Places** so travelers see the re-verification warning instead of misleading certainty.
