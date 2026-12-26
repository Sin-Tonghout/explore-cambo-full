# Explore Cambo — Progress & Handoff Log

> **How to resume in a new chat:** Read `docs/PROGRESS.md`, `docs/TODO.md`, and `docs/DECISIONS.md` first, then continue from **Exact next steps**.

**Last updated:** 2026-12-26  
**Current phase:** Phase 7 — Recommendation and itinerary generation **COMPLETE** — ready for **Phase 8 — Planner editor and budget**

---

## Completed and verified

### Phase 0 & Phase 1 (committed as `456d29c`)
- Fixed YAML frontmatter in all 5 `.agents/skills/*/SKILL.md` files.
- Verified local environment: Node `v24.21.0`, npm `11.19.0`, Corepack `0.36.0`, `pnpm@12.31.0`, Git `2.55.0.windows.5`, AMPPS MySQL `8.0.43`.
- Accepted **ADR-001 through ADR-009** in [docs/DECISIONS.md](DECISIONS.md).
- Monorepo foundation (`packages/contracts`, `packages/validation`, `apps/api`, `apps/web`), ESLint, Prettier, `.gitignore`, `.env.example`, CI workflow, local MySQL dev DB & gitignored `.env`.

### Phase 2 — Database and domain foundation (committed as `460db01`)
- Prisma ORM 7 LTS (`7.10.1`) + `@prisma/adapter-mariadb@7.10.1` (**ADR-007**), 34 domain tables, migration `20261226142947_init`, idempotent role seed, live DB health probe.

### Phase 3 — Authentication and users (committed as `24d8a2a`)
- `crypto.scrypt`, SHA-256 hashed opaque sessions, HMAC double-submit CSRF, `express-rate-limit` (`429`), RBAC middleware, DB audit logs, `/auth/*`, `/users/me`.

### Phase 4 — Geography and places API (committed as `f15f24e`)
- MEF 2025 geography schema documented (`pd_68e370856a965e00074a5e7b`), validator, transactional importer (`--dry-run`), CLI (`geography:import`), public geography/places/search-suggestions/categories/interests endpoints, explicit fallback, 180-day freshness window, RBAC+CSRF admin CRUD with provenance gate, env-driven `admin:bootstrap` script.

### Phase 5 — Bilingual discovery web (committed as `b44076e`)
- `docs/DESIGN.md` tokens, WCAG 2.2 AA status badges, `en`/`km` i18n dictionaries, resilient typed API client, navigation shell, Home, Explore, Area detail, Place detail, honest Planner/Stories/Saved placeholders.

### Phase 6 — Maps and search (committed as `772f69e`)
- Provider-agnostic MapLibre GL (`6.23.1`) adapter with accessible marker list & safe unconfigured fallback, `bbox` viewport filter in `GET /api/v1/places`, `RoutingProvider` boundary + `POST /api/v1/routing/estimate`.

### Phase 7 — Recommendation and itinerary generation (`apps/api`, per ADR-004)
- Extended `packages/contracts` and `packages/validation`:
  - `TRIP_PACES`, `TRIP_STATUSES`, `TRIP_VISIBILITIES`, `TRIP_PERMISSIONS`.
  - `RecommendationWarningDto`, `RecommendationCandidateDto`, `RecommendationResponseDto`, `TripActivityDto`, `TripDayDto`, `TripSummaryDto`, `TripDetailDto`, `TripRecalculateResultDto`.
  - Strict Zod schemas for `recommendationRequestSchema`, `generateTripRequestSchema`, `createTripRequestSchema`, `updateTripRequestSchema`, `addTripDayRequestSchema`, `createTripActivityRequestSchema`, `updateTripActivityRequestSchema`, `deleteTripActivityQuerySchema`, `reorderTripActivitiesRequestSchema`, and `regenerateTripDayRequestSchema`.
- Implemented `apps/api/src/modules/recommendations/`:
  - `recommendations.engine.ts`: pure deterministic engine (`rankRecommendationCandidates`, `buildDaySchedules`, `detectActivityOverlaps`). Scores interest match (+40), direct area (+20), verification status (verified +20 / stale +5), opening-hour confidence (+10), and same-currency cost/budget fit (+10). Emits explicit warnings (`MISSING_HOURS`, `MISSING_COST`, `STALE_DATA`, `UNCONFIRMED_TRAVEL_TIME`, `MISSING_COORDINATES`, `INSUFFICIENT_CANDIDATES`, `SCHEDULE_OVERLAP`, `OUTSIDE_OPENING_HOURS`, `BUDGET_NOT_COMPARABLE`, `PROTECTED_ACTIVITIES_PRESERVED`). Never silently converts currencies or invents travel times.
  - `recommendations.service.ts` + `recommendations.routes.ts`: `POST /api/v1/recommendations`.
- Implemented `apps/api/src/modules/trips/`:
  - `trips.service.ts` + `trips.routes.ts`: all endpoints require `requireAuth`; all mutations require CSRF (**ADR-008**):
    - `GET /api/v1/trips`, `POST /api/v1/trips`, `POST /api/v1/trips/generate`
    - `GET/PATCH/DELETE /api/v1/trips/:tripId`
    - `POST /api/v1/trips/:tripId/days`
    - `POST /api/v1/trips/:tripId/activities`, `PATCH/DELETE /api/v1/trips/:tripId/activities/:activityId`
    - `POST /api/v1/trips/:tripId/reorder`, `POST /api/v1/trips/:tripId/recalculate`, `POST /api/v1/trips/:tripId/days/:dayId/regenerate`
  - Authorization: non-members receive `404` (prevents private trip enumeration); `view`-only members can read but receive `403` on mutations; only owners can delete.
  - Optimistic concurrency: atomic `updateMany({ where: { id, version: expectedVersion } })` inside Prisma transactions returns `409 CONFLICT` with current version on stale writes.
  - Regeneration preserves `isLocked` and `isUserEdited` activities unless `overrideProtected: true` is explicitly passed.
  - Recalculate keeps estimated totals separated per explicit currency (`USD`/`KHR`) and reuses `RoutingService`.
- Mounted `/api/v1/recommendations` and `/api/v1/trips` in `apps/api/src/app.ts`.
- Added unit tests (`tests/recommendations.unit.test.ts`) and live MySQL integration test (`tests/trips.integration.test.ts`).

---

## Verification results (exact commands run)

| Command | Result | Notes |
|---|---|---|
| `pnpm format` / `format:check` | PASS | All matched files formatted |
| `pnpm lint` | PASS | 0 errors, 0 warnings |
| `pnpm typecheck` | PASS | `contracts`, `validation`, `api`, `web` |
| `pnpm test` (sandboxed) | PASS | `packages/validation` (8/8) + `apps/api` unit tests (28/28; 6 DB integration skipped without `RUN_DB_TESTS=1`) |
| `RUN_DB_TESTS=1 pnpm --filter @explore-cambo/api test` | PASS | **34/34** API tests across 9 files (full MySQL auth, geography/places/bbox/admin, and trips lifecycle) |
| `pnpm --filter @explore-cambo/api build` | PASS | Generated Prisma client + compiled `dist/` |

---

## Known limitations / open decisions

1. **Licensed map tile/style & routing providers** (**ADR-005**, Phase 6) still pending user provider selection and restricted production API keys.
2. **Actual MEF 2025 geography dataset file** (Phase 4) not yet downloaded/verified/imported.
3. **Browser responsive & accessibility QA** (Phase 5) not yet executed visually (`360–1920 px`, keyboard walkthrough, native Khmer reader review).
4. **Offline fonts in `apps/web`**: `next/font/google` requires network at build time.
5. **Password recovery design** (Phase 3) and **backup/restore drill** (Phase 2) remain open.
6. **ESLint deprecation notice**: `pnpm` warns `eslint@9.39.5` is deprecated.
7. **Prisma 8 upgrade prompt**: do **not** upgrade Prisma `7.10.1` to `8.0.1` while on AMPPS MySQL `8.0.43` (**ADR-007**).

---

## Exact next steps

1. Start **Phase 8 — Planner editor and budget**:
   - **API (`apps/api/src/modules/budgets/` + share links in `trips`):**
     - `GET /api/v1/exchange-rates` & admin endpoint to manage configurable exchange-rate records (source + effective date; never silently hardcode live rates).
     - `GET /api/v1/trips/:tripId/budget`, `POST /api/v1/trips/:tripId/expenses`, `PATCH/DELETE /api/v1/trips/:tripId/expenses/:expenseId` (`DECIMAL(12, 2)`, explicit `USD`/`KHR`, `shared`/`per_person`, `estimated`/`actual`, conversion summary labeled with rate source/date).
     - `POST /api/v1/trips/:tripId/duplicate`, `POST /api/v1/trips/:tripId/share-links`, `DELETE /api/v1/trips/:tripId/share-links/:shareId`, and read-only `GET /api/v1/shared-trips/:token` (SHA-256 hashed tokens, expiry & revocation).
     - Unit tests for budget math/rounding/shared vs per-person/USD↔KHR + MySQL integration tests for expenses and share-link revocation.
   - **Web (`apps/web`):**
     - Replace `/[locale]/planner` placeholder with auth-aware Planner workspace (generator form, day tabs on mobile, timeline + synced `PlaceMap` on desktop, **keyboard-accessible Move Up / Move Down / Move to Day**, Lock/Unlock toggle, day regeneration preview, and USD/KHR budget breakdown).
2. After Phase 8, build **Phase 9 — Community** (favorites, reviews, stories, place submissions, reports/moderation).
