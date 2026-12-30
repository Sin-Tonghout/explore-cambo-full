# Explore Cambo — Progress & Handoff Log

> **How to resume in a new chat:** Read `docs/PROGRESS.md`, `docs/TODO.md`, and `docs/DECISIONS.md` first, then continue from **Exact next steps**.

**Last updated:** 2026-12-27  
**Current phase:** Phase 4 official MEF 2025 geography imported (`1,896` areas) & OpenFreeMap configured (**ADR-011**) — remaining items require **verified destination content, owner design/API sign-offs, human/field QA, or Phase 11/13 choices**

---

## Completed and verified

### Phase 0–10 (committed: `456d29c`, `460db01`, `24d8a2a`, `f15f24e`, `b44076e`, `772f69e`, `bff785f`, `15f9b5c`, `79fd0ec`, `968e865`)
- Monorepo (`packages/contracts`, `packages/validation`, `apps/api`, `apps/web`), ESLint, Prettier, CI workflow, AMPPS MySQL `8.0.43` + Prisma ORM 7 LTS (`7.10.1`, **ADR-007**).
- Auth/CSRF/rate-limit/RBAC (**ADR-008**), geography validator/importer/CLI/API, places/provenance/admin CRUD, bilingual (`en`/`km`) discovery web, MapLibre GL adapter + `bbox` filter + routing boundary (**ADR-005**).
- Deterministic recommendation engine + transactional trips API (`expectedVersion` optimistic concurrency + locked/user-edited preservation, **ADR-004**).
- Budgets/USD↔KHR calculator/exchange rates, trip duplicate & revocable SHA-256 share links, bilingual Planner & Shared Trip UI.
- Community favorites, reviews, stories, place submissions, reports, moderation queues, and bilingual `/saved`, `/stories`, `/stories/[slug]`, and Place Detail reviews/favorites UI.
- Admin overview stats, user/role management (prevents self-demotion & last-admin removal), media rights clearance gate, audit/moderation logs, and bilingual `/[locale]/admin` dashboard UI.

### Phase 12 — Hardening (automated verification & fixes)
- **Database backup & restore drill (closes Phase 2 item too):**
  - Dumped `explore_cambo` via `mysqldump --single-transaction --routines --triggers` (`52,563 bytes`).
  - Restored into disposable `explore_cambo_restore_drill` DB (`utf8mb4_unicode_ci`).
  - Verified identical table count (`35 === 35`) and seeded system roles (`traveler,moderator,admin`).
  - Dropped temporary DB and removed temporary SQL dump immediately afterward.
- **Security & dependency review (`pnpm audit`):**
  - Initial full audit caught 2 high-severity transitive devDependencies inside `prisma@7.10.1`: `effect <=3.22.0` (`GHSA-7589-6fvf-x4pw`) and `mysql2 <=3.24.6` (`GHSA-f763-mv98-7rv9`). Production audit (`pnpm audit --prod`) already had 0 findings.
  - Added semver-compatible `overrides` in `pnpm-workspace.yaml`: `effect: ">=3.22.1 <4"` and `mysql2: ">=3.25.0 <4"`.
  - Re-ran `pnpm install`, `pnpm audit` (**`No known vulnerabilities found`**), `prisma migrate status`, full MySQL test suite (**42/42 PASS**), `pnpm format:check`, `pnpm lint`, and `pnpm typecheck`.
- **Live API + bilingual SSR smoke verification:**
  - Confirmed API `/api/v1/health` returns `200` with `database.status: "connected"`, `x-request-id`, `x-content-type-options`, and no `x-powered-by`.
  - Confirmed anonymous requests to `/api/v1/users/me`, `/api/v1/trips`, and `/api/v1/admin/overview` return `401`.
  - Confirmed all bilingual web routes return expected status/content with no `x-powered-by`: `/`, `/en`, `/km`, `/en/explore?q=angkor&view=map`, `/km/explore?view=map`, `/en/planner`, `/km/planner`, `/en/saved`, `/km/saved`, `/en/stories`, `/km/stories`, `/en/admin`, `/km/admin`, `/en/shared/invalid-...`, `/en/areas/000...`, `/en/places/does-not-exist`.
- **Documentation sync:** Rewrote [docs/API.md](API.md) so every implemented `/api/v1` endpoint, envelope, status code, auth/CSRF rule, and RBAC boundary matches the actual codebase.

### Track B — Admin & Planner UI Polish
- **Bilingual i18n parity:** Added `en` and `km` keys for Geography JSON import, Place creation & localized table headers, and Planner day-regeneration preview modal in [types.ts](../apps/web/src/lib/i18n/dictionaries/types.ts), [en.ts](../apps/web/src/lib/i18n/dictionaries/en.ts), and [km.ts](../apps/web/src/lib/i18n/dictionaries/km.ts).
- **Admin client & workspace:** Added `listAreas`, `importGeography`, and `createPlace` to [admin-client.ts](../apps/web/src/lib/api/admin-client.ts); added the admin-only **Geography** JSON import tab (dry-run validation + apply, inline JSON/payload error alerts, result summary) and the **Create draft/pending place** form (honest provenance — no direct `verified` status option, bilingual name/summary fields, empty-areas guidance) in [admin-workspace.tsx](../apps/web/src/components/admin/admin-workspace.tsx).
- **Planner day-regeneration preview modal:** Added an accessible `role="dialog"` confirmation modal (`aria-modal="true"`, `aria-labelledby`, Escape-to-close, focus entry & return) partitioning **Protected (`isLocked` / `isUserEdited`)** vs **Replaceable** stops before invoking `regenerateDay` in [planner-workspace.tsx](../apps/web/src/components/planner/planner-workspace.tsx).
- **Admin place & translation editor + provenance workflow (closes Phase 10):** Extracted [admin-places-panel.tsx](../apps/web/src/components/admin/admin-places-panel.tsx) from [admin-workspace.tsx](../apps/web/src/components/admin/admin-workspace.tsx) and added `getPlace`, `updatePlace`, `listSources`, `createSource`, and `createVerification` in [admin-client.ts](../apps/web/src/lib/api/admin-client.ts) with full `en`/`km` dictionary parity. Supports editing slug, area, workflow status, paired lat/lng coordinates, full EN/KM translations (`name`, `shortDescription`, `description`, `history`, `accessibilityNotes`), registering sources, and attaching verification records.
- **Unchecked TODO sweep (engineering, security design, E2E, runbooks):**
  - **Password recovery design (Phase 3):** Accepted **ADR-010** in [DECISIONS.md](DECISIONS.md) (provider-agnostic `EmailDeliveryAdapter`, SHA-256 hashed 30-min single-use tokens, generic `202` anti-enumeration, CSRF + rate limit, full session revocation on reset).
  - **Planner day-map synchronization (Phase 8):** Added optional `placeSlug`, `latitude`, and `longitude` to `TripActivityDto` in [contracts/src/index.ts](../packages/contracts/src/index.ts) and [trips.service.ts](../apps/api/src/modules/trips/trips.service.ts); wired the **Show map / Hide map** `PlaceMap` toggle into [planner-workspace.tsx](../apps/web/src/components/planner/planner-workspace.tsx).
  - **Playwright + `axe-core` E2E & WCAG 2.2 AA audit (Phase 5 & 12):** Added `@playwright/test@1.66.1` and `@axe-core/playwright@4.14.1` (Apache-2.0 / MPL-2.0), [playwright.config.ts](../playwright.config.ts), [e2e/explore-cambo.spec.ts](../e2e/explore-cambo.spec.ts), and `pnpm test:e2e`. All **51/51** Chromium tests passed (0 `axe-core` violations on 10 EN/KM routes including hydrated `AuthPanel`; 0 horizontal overflow on 36 route × viewport combinations across `360–1920 px`).
  - **Deployment, migration & rollback runbook (Phase 13):** Added [DEPLOYMENT.md](DEPLOYMENT.md) with env/secret checklist, expand-then-contract Prisma 7 `migrate deploy` + `mysqldump` backup procedure, release checklist, and app/DB rollback plan.

### Phase 4 & Phase 6 — Official MEF 2025 Geography Import & OpenFreeMap Setup
- **Official dataset acquisition & audit:** Downloaded all `14,582` rows of *Cambodia Geographical List 2025* (`pd_68e370856a965e00074a5e7b`) from DataEF / MEF (MLMUPC + MoI). Documented exact upstream anomalies in [DATABASE.md](DATABASE.md) (`54` duplicate village codes, `43` commune-prefix mismatches, missing explicit `municipality` flag, minor English spelling variants on district `1212` & 11 communes).
- **Batched transactional importer:** Refactored [geography.importer.ts](../apps/api/src/modules/geography/geography.importer.ts) to preload existing areas per source inside the transaction (`timeout: 120_000, maxWait: 10_000`) instead of N+1 `findUnique` + `upsert` calls.
- **Verified idempotent import:** Dry-run & apply imported **`1,896` areas** (`1` capital `"12"`, `24` provinces `"01"`–`"25"`, `14` khans, `196` districts, `1,661` communes/sangkats) into local MySQL as `MEF-MLMUPC-2025-v1`. Re-running `--dry-run` returned `createdCount: 0, updatedCount: 1896`.
- **OpenFreeMap configured (ADR-011):** Verified `https://tiles.openfreemap.org/styles/liberty` returns `200` (`version: 8`, `sources: ['ne2_shaded', 'openmaptiles']`), updated [.env.example](../.env.example), created gitignored `apps/web/.env.local` with OpenFreeMap style + attribution, and logged **ADR-011** in [DECISIONS.md](DECISIONS.md).
- **Owner decisions recorded:** MVP scope & exclusions approved; routing kept as honest `unavailable` fallback until launch; email provider for password recovery (**ADR-010**) deferred until production hosting is selected.

---

## Verification results (exact commands run)

| Command | Result | Notes |
|---|---|---|
| MySQL backup/restore drill | PASS | `35/35` tables and `traveler,moderator,admin` matched; drill DB & dump cleaned up |
| `pnpm audit --prod` | PASS | `No known vulnerabilities found` |
| `pnpm audit` (after overrides) | PASS | `No known vulnerabilities found` |
| Live API + SSR smoke script | PASS | All security-header, anon-`401`, and 16 bilingual route probes passed |
| `RUN_DB_TESTS=1 pnpm --filter @explore-cambo/api test` | PASS | **42/42** tests across 12 files (post-override verification; API unchanged in Track B) |
| `prisma migrate status` | PASS | `Database schema is up to date!` |
| `pnpm format` | PASS | Formatted `admin-workspace.tsx`, `en.ts`, and `km.ts` |
| `pnpm lint` | PASS | 0 errors, 0 warnings |
| `pnpm typecheck` | PASS | `contracts`, `validation`, `api`, `web` |
| `pnpm test` | PASS | `packages/validation` `10/10`, `apps/api` unit `31/31` (`11` DB integration tests skipped without `RUN_DB_TESTS=1`) |
| `pnpm --filter @explore-cambo/web build` | PASS | Next.js `16.5.3` compiled & generated `15/15` static/SSG pages |
| `RUN_DB_TESTS=1 pnpm --filter @explore-cambo/api test` (after `TripActivityDto` map fields) | PASS | **42/42** tests across 12 files |
| `pnpm test:e2e` (Playwright Chromium + `axe-core`, `http://localhost:3000`) | PASS | **51/51** passed (0 WCAG 2.2 AA violations across 10 routes; 0 overflow across `360–1920 px`) |
| `geography:import mef-2025-import.json --dry-run` (1st run) | PASS | `totalReceived: 1896, createdCount: 1896, updatedCount: 0` |
| `geography:import mef-2025-import.json` (apply) | PASS | `totalReceived: 1896, createdCount: 1896, updatedCount: 0` |
| `geography:import mef-2025-import.json --dry-run` (idempotency check) | PASS | `totalReceived: 1896, createdCount: 0, updatedCount: 1896` |
| Live API geography probe (`/provinces`, `/areas?type=khan`, `/areas`) | PASS | `25` top-level (`"01"`–`"25"`, `"12"`=`capital`), `14` khans, `1,896` total |

---

## Remaining items (need user decisions, data, or manual QA)

1. **Official data import (Phase 4):** Download & verify the MEF 2025 Cambodia Geographical List and import via `pnpm --filter @explore-cambo/api geography:import <file.json> --dry-run`.
2. **External providers (user choices):**
   - Licensed **MapLibre tile/style provider** and **routing provider** (**ADR-005**).
   - **Email provider** for password recovery design (Phase 3).
   - **Production hosting / object storage** for binary media uploads & CDN (Phase 13).
3. **Browser & manual QA (Phase 5/12):**
   - Playwright E2E tests & automated `axe-core` WCAG 2.2 AA audit.
   - Visual responsive walkthrough (`360, 390, 768, 1024, 1440, 1920 px`) and native Khmer reader typography review.
   - Low-bandwidth performance testing and real content freshness audit once places are loaded.
4. **Optional UI polish left unchecked:**
   - Planner day-marker map sync (once real coordinates and map tiles are configured).
   - Self-hosted fonts in `apps/web` for fully offline/deterministic Next.js builds.
5. **Phase 11 — Mobile (Expo / React Native):** Ready to start only after the user approves API contract stability and completes web QA (**ADR-001**).
6. **Maintenance note:** Do **not** upgrade Prisma `7.10.1` to `8.0.1` while on AMPPS MySQL `8.0.43` (**ADR-007**); `eslint@9.39.5` shows a deprecation notice (revisit when `typescript-eslint` supports ESLint 10 cleanly).

---

## Exact next steps

Ask the user which track to prioritize next:
- **Track A — Real Data:** Import the official MEF 2025 Cambodia Geographical List + first curated, source-verified destinations.
- **Track B — UI Polish & Browser E2E:** Add Playwright + `axe-core` E2E tests, Admin Place/Translation editor form, and Planner regeneration diff preview.
- **Track C — Mobile (Phase 11):** Confirm API stability and scaffold `apps/mobile` with Expo / React Native.
- **Track D — Deployment Prep (Phase 13):** Set up production hosting, HTTPS/cookies, object storage, privacy policy/terms, and release checklist.


## Session 2026-12-30

### Changed
- Added a layered photo hero to the homepage, with credits (`hero-photo-stack.tsx`, `apps/web/public/photos`).
- Added six demo destinations as **draft** places with approximate, unverified map positions (`apps/api/prisma/load-demo-places.ts`, `set-demo-coordinates.ts`).
- Fixed the MapLibre 6 worker: `apps/web/scripts/copy-map-worker.mjs` runs before `dev` and `build`.
- Planner: noted that stop costs are not in the budget; improved day and transport wording.

### Run locally with drafts visible
    $env:PREVIEW_DRAFTS = '1'
    pnpm dev:api
    pnpm dev:web   # second terminal

`PREVIEW_DRAFTS` is ignored when `NODE_ENV=production`. It does not make drafts appear in planner suggestions or reviews.

### Notes
- Tried by hand: registration, planner stop and expense, share link, explore list and map.
- The demo loader reads its text from `C:/Users/USER/Documents/explore-cambo`.
- Do not reset the `explore_cambo` database.

### Open
- Verify destination facts, positions and Khmer wording before publishing anything.
- Add destination photos through the media rights workflow.
- Run the database integration tests and Playwright tests again.