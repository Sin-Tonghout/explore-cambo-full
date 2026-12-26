# Explore Cambo — Progress & Handoff Log

> **How to resume in a new chat:** Read `docs/PROGRESS.md`, `docs/TODO.md`, and `docs/DECISIONS.md` first, then continue from **Exact next steps**.

**Last updated:** 2026-12-26  
**Current phase:** Phase 5 — Bilingual discovery web (core routes & SSR verified; browser responsive/a11y QA pending) — ready for **Phase 6 — Maps and search** (or **Phase 7 — Recommendation and itinerary generation** while choosing a map tile provider)

---

## Completed and verified

### Phase 0 & Phase 1 (committed as `456d29c`)
- Fixed YAML frontmatter in all 5 `.agents/skills/*/SKILL.md` files.
- Verified local environment: Node `v24.21.0`, npm `11.19.0`, Corepack `0.36.0`, `pnpm@12.31.0`, Git `2.55.0.windows.5`, AMPPS MySQL `8.0.43`.
- Accepted **ADR-001 through ADR-009** in [docs/DECISIONS.md](DECISIONS.md).
- Created monorepo foundation (`packages/contracts`, `packages/validation`, `apps/api`, `apps/web`), ESLint, Prettier, `.gitignore`, `.env.example`, and CI workflow.
- Provisioned local `explore_cambo` + `explore_cambo_shadow` databases (`utf8mb4_unicode_ci`) and dedicated `explore_cambo_dev` user; generated gitignored `.env`.

### Phase 2 — Database and domain foundation (committed as `460db01`)
- Installed Prisma ORM 7 LTS (`7.10.1`) + `@prisma/adapter-mariadb@7.10.1` (**ADR-007**).
- Schema (34 domain tables), migration `20261226142947_init` (35 tables total), idempotent role seed (`traveler`, `moderator`, `admin`), live DB health probe.

### Phase 3 — Authentication and users (committed as `24d8a2a`)
- `crypto.scrypt` password hashing, opaque SHA-256 hashed sessions, HMAC double-submit CSRF, `express-rate-limit` (`429`), `createRequireAuth` / `requireRole`, DB audit logs.
- Endpoints: `/api/v1/auth/{csrf,register,login,logout}`, `/api/v1/users/me`.

### Phase 4 — Geography and places API (committed as `f15f24e`)
- MEF 2025 Cambodia Geographical List schema documented (`pd_68e370856a965e00074a5e7b`).
- Geography validator, repeatable transactional importer (`--dry-run`), CLI (`geography:import`), public geography endpoints (`/provinces`, `/areas`, `/areas/:areaId`, `/areas/:areaId/children`).
- Places & provenance endpoints (`/places`, `/places/:placeId`, `/places/:placeId/related`, `/search/suggestions`, `/categories`, `/interests`) with explicit translation fallback, 180-day freshness window, and `DECIMAL` money strings.
- RBAC- + CSRF-protected admin CRUD under `/api/v1/admin/*` enforcing provenance gate before `verified` publication.
- Env-driven local admin bootstrap script `apps/api/prisma/create-admin.ts` (`pnpm --filter @explore-cambo/api admin:bootstrap`).

### Phase 5 — Bilingual discovery web (`apps/web`)
- Updated `apps/web/src/app/globals.css` with semantic `docs/DESIGN.md` tokens, WCAG 2.2 AA status-badge color tokens (verified/estimated/stale/unknown/danger), solid surfaces (no decorative gradients), `overflow-x: clip`, focus-visible rings, reduced-motion safety, and `.font-khmer-ui` / `.font-khmer-copy` typography rules.
- Added bilingual i18n architecture (`src/lib/i18n/`): `config.ts`, typed `Dictionary`, complete `en.ts` and `km.ts` dictionaries — no hardcoded UI copy in components.
- Added typed server-safe API client (`src/lib/api/client.ts`) with 5s `AbortController` timeout returning structured `OFFLINE` / `NOT_FOUND` / `ERROR` states so pages never crash when the API is unreachable.
- Built reusable components:
  - `BrandMark` (original geometric temple/horizon SVG mark)
  - `VerificationBadge` (Lucide icon + text label + color — never color alone)
  - `EmptyState`, `ErrorState`, `CardGridSkeleton` (clear recovery actions, no dead ends)
  - `LanguageSwitcher` (client component preserving current route and query string)
  - `SiteHeader` (skip link, desktop nav, language switch) + `MobileBottomNav` (5-item mobile nav, 44px+ targets) + `SiteFooter`
  - `AreaCard` & `PlaceCard` (explicit `officialCode`, `areaType`, verification badge, last-verified date, translation-fallback indicator)
- Built routes under `src/app/`:
  - `/` redirects to `/en`.
  - `/[locale]` (**Home**): forest hero, Khmer/English search bar submitting to `/[locale]/explore?q=...`, 3 trust pillars, live provinces section from `GET /api/v1/provinces`, planner entry band.
  - `/[locale]/explore` (**Explore & Search** + `loading.tsx`): URL-persisted `q`, `areaId`, `includeDescendants` (opt-in only), `category`, `interest`, `page`, removable active filter chips, Clear all, pagination, empty/error recovery.
  - `/[locale]/areas/[areaId]` (**Area detail**): breadcrumbs, official code & type, geography dataset source provenance, child areas, places inside exact area, link to search including sub-areas.
  - `/[locale]/places/[placeId]` (**Place detail**): breadcrumbs, back link preserving Explore context, explicit translation-fallback & stale banners, opening hours (or "Not confirmed"), exact `DECIMAL` string costs with `USD`/`KHR` + estimated/confirmed + source, coordinates (or "Not confirmed"), verification/sources list, related places.
  - Honest placeholder pages for `/[locale]/planner`, `/[locale]/stories`, and `/[locale]/saved` so zero primary nav links dead-end.

---

## Verification results (exact commands run)

| Command | Result | Notes |
|---|---|---|
| `pnpm format` / `format:check` | PASS | All matched files formatted |
| `pnpm lint` | PASS | 0 errors, 0 warnings |
| `pnpm typecheck` | PASS | `contracts`, `validation`, `api`, `web` |
| `pnpm test` (sandboxed) | PASS | `packages/validation` (7/7) + `apps/api` unit tests (22/22; 5 DB integration skipped without `RUN_DB_TESTS=1`) |
| `pnpm --filter @explore-cambo/web build` (with network) | PASS | Compiled in 13.3s, TS in 3.3s, all 13 routes generated |
| Live SSR smoke test (`apps/api` + `next start`) | PASS | **10/10** routes verified (`/` 307, `/en` 200, `/km` 200, `/en/explore?q=angkor` 200, `/km/explore` 200, `/en/planner` 200, `/km/stories` 200, `/en/saved` 200, missing area/place friendly recovery 200) |

---

## Known limitations / open decisions

1. **Browser responsive & accessibility QA** (Phase 5) is still unchecked — requires a real browser / Playwright visual inspection at `360, 390, 768, 1024, 1440, 1920 px`, native Khmer reader copy review, and keyboard/screen-reader walkthrough.
2. **Actual MEF 2025 geography dataset file** (Phase 4) has not been downloaded/verified/imported yet — UI currently shows honest empty states until official records are imported.
3. **Map tile/style & routing provider selection** (**ADR-005**, Phase 6) needs user confirmation (license, attribution, quota, Cambodia coverage) before implementing live map tiles/routing.
4. **Offline fonts in `apps/web`**: `next/font/google` requires network at build time; consider self-hosting fonts for deterministic offline/CI builds.
5. **Password recovery design** (Phase 3) and **backup/restore drill** (Phase 2) remain open.
6. **ESLint deprecation notice**: `pnpm` warns `eslint@9.39.5` is deprecated.
7. **Prisma 8 upgrade prompt**: do **not** upgrade Prisma `7.10.1` to `8.0.1` while on AMPPS MySQL `8.0.43` (**ADR-007**).

---

## Exact next steps

1. **Phase 6 — Maps and search** (or ask user to pick a MapLibre tile/style provider & routing provider per **ADR-005**):
   - Option A: Build provider-agnostic `MapLibre` adapter + accessible list/map toggle on Explore (using a clearly attributed configurable `NEXT_PUBLIC_MAP_STYLE_URL` env var; graceful fallback to the place list when unconfigured or offline!).
   - Option B: Move straight into **Phase 7 — Recommendation and itinerary generation** (pure deterministic, explainable rule-based engine + `POST /api/v1/recommendations`, `POST /api/v1/trips/generate`, CRUD `/api/v1/trips/*` with optimistic concurrency `expectedVersion` and locked/user-edited preservation tests!) while finalizing map provider choice.
2. Also recommended soon: download & verify the official MEF 2025 geography JSON/CSV and run `geography:import --dry-run` so the web app displays real provinces/khans/districts.
