# Explore Cambo — Progress & Handoff Log

> **How to resume in a new chat:** Read `docs/PROGRESS.md`, `docs/TODO.md`, and `docs/DECISIONS.md` first, then continue from **Exact next steps**.

**Last updated:** 2026-12-27  
**Current phase:** Phase 8 — Planner editor and budget (core API + bilingual Planner UI complete; map sync & regen preview modal pending) — ready for **Phase 9 — Community**

---

## Completed and verified

### Phase 0–7 (committed: `456d29c`, `460db01`, `24d8a2a`, `f15f24e`, `b44076e`, `772f69e`, `bff785f`)
- Monorepo (`packages/contracts`, `packages/validation`, `apps/api`, `apps/web`), ESLint, Prettier, CI workflow, local AMPPS MySQL `8.0.43` + Prisma ORM 7 LTS (`7.10.1`, **ADR-007**).
- Auth/CSRF/rate-limit/RBAC (**ADR-008**), geography validator/importer/API, places/provenance/admin CRUD, bilingual (`en`/`km`) discovery web, MapLibre GL adapter + `bbox` filter + routing boundary (**ADR-005**).
- Deterministic recommendation engine + transactional trips API with `expectedVersion` optimistic concurrency and locked/user-edited preservation (**ADR-004**).

### Phase 8 — Planner editor and budget
- Extended `packages/contracts` and `packages/validation`:
  - `EXPENSE_SPLIT_TYPES`, `EXPENSE_STATUSES`, `ExchangeRateDto`, `TripExpenseDto`, `CurrencyBreakdownDto`, `TripBudgetSummaryDto`, `TripShareLinkDto`, `TripShareLinkCreatedDto`, `SharedTripViewDto`.
  - Strict Zod schemas: `createExchangeRateRequestSchema`, `tripBudgetQuerySchema`, `createTripExpenseRequestSchema`, `updateTripExpenseRequestSchema`, `createShareLinkRequestSchema`.
- Implemented `apps/api/src/modules/budgets/`:
  - `budget.calculator.ts`: exact integer-cent arithmetic (`USD` & `KHR` strictly separated, `estimated` vs `actual`, `shared` vs `per_person`, daily & category breakdowns, optional conversion **only** with an explicit `ExchangeRateDto`).
  - `budgets.service.ts` + `budgets.routes.ts`: `GET /api/v1/exchange-rates`, `GET /api/v1/trips/:tripId/budget`, `POST/PATCH/DELETE /api/v1/trips/:tripId/expenses`, plus admin-only `POST /api/v1/admin/exchange-rates` (audit-logged).
- Extended `apps/api/src/modules/trips/`:
  - `POST /api/v1/trips/:tripId/duplicate` (deep-copies destinations, days, activities, and expenses into a private draft).
  - `GET/POST /api/v1/trips/:tripId/share-links` and `DELETE /api/v1/trips/:tripId/share-links/:shareId` (SHA-256 hashed tokens; raw token returned **once** on creation).
  - Public read-only `GET /api/v1/shared-trips/:token` (rejects unknown, revoked, or expired tokens with `404`).
- Added unit tests (`tests/budgets.unit.test.ts`) and extended live MySQL integration tests (`tests/trips.integration.test.ts`).
- Built bilingual Planner & Share UI (`apps/web`):
  - Full `en`/`km` `auth` and `planner` dictionaries in `src/lib/i18n/dictionaries/`.
  - Browser auth/planner API client (`src/lib/api/planner-client.ts`) with `credentials: 'include'` and automatic CSRF token management.
  - `src/components/auth/auth-panel.tsx`: sign-in & register tabs, persistent labels, password visibility toggle, password requirements shown upfront.
  - `src/components/planner/planner-workspace.tsx` mounted at `/[locale]/planner`: trip list, generate-draft / blank-trip forms, day tabs, **keyboard-accessible Move Up / Move Down / Move to Day**, Lock/Unlock, add/remove stop, Regenerate day (preserving locked/edited stops), Duplicate, Delete with explicit confirmation, `409 CONFLICT` reload banner, USD/KHR budget breakdown + expense CRUD + exchange-rate source/date display, and revocable share-link manager.
  - `src/app/[locale]/shared/[token]/page.tsx`: read-only public shared trip view.

---

## Verification results (exact commands run)

| Command | Result | Notes |
|---|---|---|
| `pnpm format` / `format:check` | PASS | All matched files formatted |
| `pnpm lint` | PASS | 0 errors, 0 warnings (removed unused `react-hooks/exhaustive-deps` comment) |
| `pnpm typecheck` | PASS | `contracts`, `validation`, `api`, `web` |
| `pnpm test` (sandboxed) | PASS | `packages/validation` (8/8) + `apps/api` unit tests (31/31; 7 DB integration skipped without `RUN_DB_TESTS=1`) |
| `RUN_DB_TESTS=1 pnpm --filter @explore-cambo/api test` | PASS | **38/38** API tests across 10 files (full MySQL auth, geography/places/bbox/admin, trips, expenses/budget, duplicate, and share-link revocation) |
| `pnpm --filter @explore-cambo/api build` | PASS | Generated Prisma client + compiled `dist/` |
| `pnpm --filter @explore-cambo/web build` (with network) | PASS | Compiled in 14.4s, TS in 27.3s, all 13 routes generated including `/[locale]/planner` and `/[locale]/shared/[token]` |

---

## Known limitations / open decisions

1. **Planner map synchronization & pre-apply day regeneration diff modal** remain unchecked in `docs/TODO.md` (API protection guarantees and Explore `PlaceMap` adapter are already built).
2. **Licensed map tile/style & routing providers** (**ADR-005**, Phase 6) still pending user selection and restricted production API keys.
3. **Actual MEF 2025 geography dataset file** (Phase 4) not yet downloaded/verified/imported.
4. **Browser responsive & accessibility QA** (Phase 5 & 8) not yet visually walked through (`360–1920 px`, native Khmer reader review, real keyboard/screen-reader audit).
5. **Password recovery design** (Phase 3) and **backup/restore drill** (Phase 2) remain open.
6. **ESLint deprecation notice**: `pnpm` warns `eslint@9.39.5` is deprecated.
7. **Prisma 8 upgrade prompt**: do **not** upgrade Prisma `7.10.1` to `8.0.1` while on AMPPS MySQL `8.0.43` (**ADR-007**).

---

## Exact next steps

1. Start **Phase 9 — Community**:
   - **API (`apps/api/src/modules/community/`):**
     - Favorites: `GET /api/v1/users/me/favorites`, `POST/DELETE /api/v1/places/:placeId/favorite`.
     - Reviews & ratings: public approved reviews list + authenticated submit (`status: 'pending'` until moderated).
     - Stories: public approved stories list/detail + authenticated draft/submit (`status: 'pending'`).
     - Place submissions & corrections: authenticated submit (`status: 'pending'`).
     - Reports: authenticated report creation (`reports` table) + rate limiting against spam.
     - Moderator/admin moderation endpoints (`pending` -> `approved`/`rejected`/`removed`) writing `moderation_logs` and `audit_logs`.
   - **Web (`apps/web`):**
     - Wire `/[locale]/saved` to real favorites + saved trips (with `AuthPanel` when signed out).
     - Wire `/[locale]/stories` to approved public stories + clear UGC vs editorial labeling and submission state.
     - Add Favorite toggle button on Place Detail.
2. After Phase 9, build **Phase 10 — Admin and moderation** dashboard UI.
