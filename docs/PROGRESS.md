# Explore Cambo — Progress & Handoff Log

> **How to resume in a new chat:** Read `docs/PROGRESS.md`, `docs/TODO.md`, and `docs/DECISIONS.md` first, then continue from **Exact next steps**.

**Last updated:** 2026-12-26  
**Current phase:** Phase 6 — Maps and search (provider-agnostic MapLibre adapter, `bbox` viewport filter & routing boundary complete; licensed tile/routing provider keys pending) — ready for **Phase 7 — Recommendation and itinerary generation**

---

## Completed and verified

### Phase 0 & Phase 1 (committed as `456d29c`)
- Fixed YAML frontmatter in all 5 `.agents/skills/*/SKILL.md` files.
- Verified local environment: Node `v24.21.0`, npm `11.19.0`, Corepack `0.36.0`, `pnpm@12.31.0`, Git `2.55.0.windows.5`, AMPPS MySQL `8.0.43`.
- Accepted **ADR-001 through ADR-009** in [docs/DECISIONS.md](DECISIONS.md).
- Monorepo foundation (`packages/contracts`, `packages/validation`, `apps/api`, `apps/web`), ESLint, Prettier, `.gitignore`, `.env.example`, CI workflow, local MySQL dev DB & gitignored `.env`.

### Phase 2 — Database and domain foundation (committed as `460db01`)
- Prisma ORM 7 LTS (`7.10.1`) + `@prisma/adapter-mariadb@7.10.1` (**ADR-007**), 34 domain tables, initial migration `20261226142947_init`, idempotent role seed, live DB health probe.

### Phase 3 — Authentication and users (committed as `24d8a2a`)
- `crypto.scrypt`, SHA-256 hashed opaque sessions, HMAC double-submit CSRF, `express-rate-limit` (`429`), RBAC middleware, DB audit logs, `/auth/*`, `/users/me`.

### Phase 4 — Geography and places API (committed as `f15f24e`)
- MEF 2025 geography schema documented (`pd_68e370856a965e00074a5e7b`), validator, transactional importer (`--dry-run`), CLI (`geography:import`), public geography/places/search-suggestions/categories/interests endpoints, explicit fallback, 180-day freshness window, RBAC+CSRF admin CRUD with provenance gate, env-driven `admin:bootstrap` script.

### Phase 5 — Bilingual discovery web (committed as `b44076e`)
- `docs/DESIGN.md` tokens, WCAG 2.2 AA status badges, `en`/`km` i18n dictionaries, resilient typed API client, `SiteHeader` + `MobileBottomNav` + `LanguageSwitcher` + `SiteFooter`, Home, Explore, Area detail, Place detail, honest Planner/Stories/Saved placeholders.

### Phase 6 — Maps and search (provider-agnostic, per ADR-005)
- Added `maplibre-gl@6.23.1` to `apps/web` and documented `NEXT_PUBLIC_MAP_STYLE_URL` / `NEXT_PUBLIC_MAP_ATTRIBUTION` placeholders in `.env.example`.
- Extended `packages/contracts` and `packages/validation`:
  - `BoundingBox`, `ROUTE_MODES`, `RouteEstimateDto` (including `isEstimate`, `isStale`, `source`, `retrievedAt`, `warning`).
  - `bboxSchema` (strict `minLng,minLat,maxLng,maxLat` bounds & ordering validation) wired into `listPlacesQuerySchema`.
  - `routeEstimateRequestSchema`.
- Extended `apps/api`:
  - `places.service.ts`: viewport `bbox` filtering using `DECIMAL` coordinate comparisons.
  - `src/modules/routing/`: `RoutingProvider` adapter interface (**ADR-005**), `UnconfiguredRoutingProvider` (never fabricates travel times; returns honest `status: 'unavailable'`), and `POST /api/v1/routing/estimate`.
  - Unit tests (`tests/routing.test.ts`, `validation.test.ts`) + MySQL integration test verifying `bbox` filtering in `tests/geography-places.integration.test.ts`.
- Extended `apps/web`:
  - `src/components/map/place-map.tsx`: lazy-loaded MapLibre adapter with `AttributionControl` (`compact: false`), safe DOM popups (`textContent`, never `innerHTML`), graceful fallback panel when `NEXT_PUBLIC_MAP_STYLE_URL` is unconfigured or tiles fail, and an **accessible keyboard-navigable marker list** alongside the map.
  - Updated `/[locale]/explore` with `List | Map` toggle preserving all query params (`q`, `areaId`, `includeDescendants`, `category`, `interest`, `bbox`, `page`) and removable `bbox` chip.
  - Embedded compact `PlaceMap` on `/[locale]/places/[placeId]` when coordinates exist.
  - Added full `en`/`km` map strings to i18n dictionaries.

---

## Verification results (exact commands run)

| Command | Result | Notes |
|---|---|---|
| `pnpm format` / `format:check` | PASS | All matched files formatted |
| `pnpm lint` | PASS | 0 errors, 0 warnings |
| `pnpm typecheck` | PASS | `contracts`, `validation`, `api`, `web` |
| `pnpm test` (sandboxed) | PASS | `packages/validation` (8/8) + `apps/api` unit tests (24/24; 5 DB integration skipped without `RUN_DB_TESTS=1`) |
| `RUN_DB_TESTS=1 pnpm --filter @explore-cambo/api test` | PASS | **29/29** API tests across 7 files (including live MySQL `bbox` filter & routing) |
| `pnpm --filter @explore-cambo/api build` | PASS | Generated Prisma client + compiled `dist/` |
| `pnpm --filter @explore-cambo/web build` (with network) | PASS | Compiled in 3.3s, TS in 2.9s, all 13 routes generated |

---

## Known limitations / open decisions

1. **Licensed map tile/style & routing providers** (**ADR-005**, Phase 6): needs provider selection (e.g., MapTiler, Protomaps, Stadia Maps, self-hosted tiles; OSRM/Valhalla/OpenRouteService/etc. for routing), Cambodia coverage check, attribution text, and restricted production API keys.
2. **Actual MEF 2025 geography dataset file** (Phase 4) not yet downloaded/verified/imported.
3. **Browser responsive & accessibility QA** (Phase 5) not yet executed visually in a browser (`360–1920 px`, keyboard, native Khmer reader review).
4. **Offline fonts in `apps/web`**: `next/font/google` requires network at build time.
5. **Password recovery design** (Phase 3) and **backup/restore drill** (Phase 2) remain open.
6. **ESLint deprecation notice**: `pnpm` warns `eslint@9.39.5` is deprecated.
7. **Prisma 8 upgrade prompt**: do **not** upgrade Prisma `7.10.1` to `8.0.1` while on AMPPS MySQL `8.0.43` (**ADR-007**).

---

## Exact next steps

1. Start **Phase 7 — Recommendation and itinerary generation** (`apps/api`, per **ADR-004**):
   - Add shared trip/planner contracts & Zod schemas in `packages/contracts` and `packages/validation` (trip duration/days, destinations, traveler count, budget in USD/KHR, interests, pace, transport mode, `expectedVersion` concurrency).
   - Build deterministic, explainable recommendation & day-by-day itinerary generator (`apps/api/src/modules/recommendations/` + `apps/api/src/modules/trips/`):
     - Ranks candidate published places by interest match, geography, budget, opening-hour confidence, and verification status.
     - Returns reasons and explicit warnings for missing hours/costs, stale data, and unconfirmed travel legs (reusing `RoutingService` — never fabricates travel durations!).
     - Creates exact requested number of `trip_days` (e.g., 3-day input -> exactly 3 days).
   - Implement authenticated trip persistence & ownership/edit-membership enforcement (`POST /trips`, `POST /trips/generate`, `GET /trips`, `GET/PATCH/DELETE /trips/:tripId`, `POST /trips/:tripId/activities`, `PATCH/DELETE /trips/:tripId/activities/:activityId`, `POST /trips/:tripId/reorder`, `POST /trips/:tripId/days/:dayId/regenerate`) using Prisma transactions and optimistic concurrency (`version` / `409 CONFLICT`).
   - Guarantee locked (`isLocked`) and manually edited (`isUserEdited`) activities survive day regeneration.
   - Add unit + live MySQL integration tests covering 3-day generation, locked/user-edited preservation, private trip authorization (`401`/`403`), and concurrent version conflict (`409`).
2. After Phase 7, build **Phase 8 — Planner editor and budget** (timeline UI + keyboard reorder + USD/KHR expenses & configurable exchange rate).
