# Explore Cambo — Progress & Handoff Log

> **How to resume in a new chat:** Read `docs/PROGRESS.md`, `docs/TODO.md`, and `docs/DECISIONS.md` first, then continue from **Exact next steps**.

**Last updated:** 2026-12-27  
**Current phase:** Phase 10 — Admin and moderation (core API + bilingual `/[locale]/admin` dashboard complete; UI forms for geography import & place/translation editing pending) — ready for **Phase 12 — Hardening** (note: Phase 11 Mobile starts after web/API stabilization per **ADR-001**)

---

## Completed and verified

### Phase 0–9 (committed: `456d29c`, `460db01`, `24d8a2a`, `f15f24e`, `b44076e`, `772f69e`, `bff785f`, `15f9b5c`, `79fd0ec`)
- Monorepo (`packages/contracts`, `packages/validation`, `apps/api`, `apps/web`), ESLint, Prettier, CI workflow, AMPPS MySQL `8.0.43` + Prisma ORM 7 LTS (`7.10.1`, **ADR-007**).
- Auth/CSRF/rate-limit/RBAC (**ADR-008**), geography validator/importer/API, places/provenance/admin CRUD, bilingual (`en`/`km`) discovery web, MapLibre GL adapter + `bbox` filter + routing boundary (**ADR-005**).
- Deterministic recommendation engine + transactional trips API (`expectedVersion` optimistic concurrency + locked/user-edited preservation, **ADR-004**).
- Budgets/USD↔KHR calculator/exchange rates, trip duplicate & revocable SHA-256 share links, bilingual Planner & Shared Trip UI.
- Community favorites, reviews, stories, place submissions, reports, moderation queues, and bilingual `/saved`, `/stories`, `/stories/[slug]`, and Place Detail reviews/favorites UI.

### Phase 10 — Admin and moderation
- Extended `packages/contracts` and `packages/validation`:
  - DTOs: `AdminOverviewDto`, `AdminUserDto`, `MediaAssetDto`, `AuditLogDto`, plus `moderatorName?` on `ModerationLogDto`.
  - Strict Zod schemas: `adminListUsersQuerySchema`, `assignUserRoleRequestSchema`, `adminListLogsQuerySchema`, `adminListMediaQuerySchema`, `updateMediaRightsRequestSchema` (+ validation unit tests).
- Extended `apps/api/src/modules/admin/` (`admin.service.ts`, `admin.routes.ts`):
  - `GET /api/v1/admin/overview` (moderator + admin): place counts by status, areas, active users, pending moderation counts, open reports, media pending review.
  - `GET /api/v1/admin/moderation/logs` (moderator + admin).
  - `GET /api/v1/admin/media` and `PATCH /api/v1/admin/media/:mediaId` (moderator + admin, CSRF): enforces **both** `license` and `attribution` before allowing `rightsStatus: 'cleared'`.
  - `GET /api/v1/admin/users`, `POST /api/v1/admin/users/:userId/roles`, `DELETE /api/v1/admin/users/:userId/roles/:roleCode` (admin only, CSRF): blocks self-demotion from `admin` and removing the last remaining `admin`; writes `audit_logs`.
  - `GET /api/v1/admin/audit-logs` (admin only).
- Added live MySQL integration test suite `apps/api/tests/admin.integration.test.ts` verifying strict traveler vs moderator vs admin RBAC, overview metrics, role assign/remove + self-demotion protection, media rights clearance gate, and audit log entries.
- Built bilingual Admin & Moderation dashboard (`apps/web`):
  - Full `en`/`km` `admin` dictionary keys.
  - `src/lib/api/admin-client.ts` (cookie + CSRF browser client).
  - `src/components/admin/admin-workspace.tsx` mounted at `/[locale]/admin` (role-gated via `/users/me`, `AuthPanel` when signed out, explicit access-denied panel for travelers, Overview stats, Places table, Moderation queues for reviews/stories/submissions/reports, Media rights tab, admin-only Users & Roles manager, admin-only Audit logs table).

---

## Verification results (exact commands run)

| Command | Result | Notes |
|---|---|---|
| `pnpm format` / `format:check` | PASS | All matched files formatted |
| `pnpm lint` | PASS | 0 errors, 0 warnings |
| `pnpm typecheck` | PASS | `contracts`, `validation`, `api`, `web` |
| `pnpm test` (sandboxed) | PASS | `packages/validation` (10/10) + `apps/api` unit tests (31/31; 11 DB integration skipped without `RUN_DB_TESTS=1`) |
| `RUN_DB_TESTS=1 pnpm --filter @explore-cambo/api test` | PASS | **42/42** API tests across 12 files (including full MySQL admin RBAC, role safety, media rights gate, and audit logs) |
| `pnpm --filter @explore-cambo/api build` | PASS | Generated Prisma client + compiled `dist/` |
| `pnpm --filter @explore-cambo/web build` (with network) | PASS | Compiled in 2.9s, TS in 3.0s, all 15 routes generated including `/en/admin` and `/km/admin` |

---

## Known limitations / open decisions

1. **Admin UI forms pending**: Geography JSON import UI and Place/Translation create/edit forms in `/[locale]/admin` are not yet built (API endpoints and CLI importer are ready).
2. **Binary media uploads** (object storage, MIME/signature validation) deferred to Phase 13 / deployment setup.
3. **Planner map sync & pre-apply day regeneration diff modal** remain unchecked in Phase 8.
4. **Licensed map tile/style & routing providers** (**ADR-005**, Phase 6) still pending user provider selection and restricted production API keys.
5. **Actual MEF 2025 geography dataset file** (Phase 4) not yet downloaded/verified/imported.
6. **Browser responsive & accessibility QA** (Phase 5/8/9/10) not yet visually walked through (`360–1920 px`, native Khmer reader review, real keyboard/screen-reader audit).
7. **Password recovery design** (Phase 3) and **backup/restore drill** (Phase 2) remain open.
8. **ESLint deprecation notice**: `pnpm` warns `eslint@9.39.5` is deprecated.
9. **Prisma 8 upgrade prompt**: do **not** upgrade Prisma `7.10.1` to `8.0.1` while on AMPPS MySQL `8.0.43` (**ADR-007**).

---

## Exact next steps

1. **Hardening & Quality (Phase 12) — highest-leverage next items before Mobile (Phase 11):**
   - Run a **database backup & restore drill** on AMPPS MySQL `explore_cambo` (verifying `mysqldump` -> restore into disposable DB -> table/row check) to close the Phase 2 item.
   - Add **OpenAPI/contract sanity check** and **security/dependency audit** (`pnpm audit`).
   - Run **live browser/Playwright smoke & accessibility checks** across `/en`, `/km`, `/en/explore`, `/km/explore`, `/en/planner`, `/en/stories`, `/en/saved`, `/en/admin` at `360 px` and desktop widths.
   - Complete any remaining UI polish (Admin place/translation form, Planner day regeneration diff preview, offline self-hosted fonts if desired).
2. **Data & Providers (user input needed when ready):**
   - Download & verify the official MEF 2025 Cambodia Geographical List and import via `pnpm --filter @explore-cambo/api geography:import <file.json> --dry-run`.
   - Select licensed MapLibre tile/style provider and routing provider (**ADR-005**).
   - Select email provider for password recovery and hosting provider for Phase 13 deployment.
3. **Phase 11 — Mobile (Expo / React Native)** only after web/API hardening is complete (**ADR-001**).
