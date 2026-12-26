# Explore Cambo — Progress & Handoff Log

> **How to resume in a new chat:** Read `docs/PROGRESS.md`, `docs/TODO.md`, and `docs/DECISIONS.md` first, then continue from **Exact next steps**.

**Last updated:** 2026-12-26  
**Current phase:** Phase 4 — Geography and places (API/importer/admin CRUD complete; actual MEF 2025 dataset file import pending) — ready for **Phase 5 — Bilingual discovery web**

---

## Completed and verified

### Phase 0 & Phase 1 (committed as `456d29c`)
- Fixed YAML frontmatter (`name`, `description`) in all 5 `.agents/skills/*/SKILL.md` files.
- Verified local environment: Node `v24.21.0`, npm `11.19.0`, Corepack `0.36.0`, `pnpm@12.31.0`, Git `2.55.0.windows.5`, AMPPS MySQL `8.0.43`.
- Accepted **ADR-001 through ADR-009** in [docs/DECISIONS.md](DECISIONS.md).
- Created monorepo foundation (`packages/contracts`, `packages/validation`, `apps/api`, `apps/web`), ESLint flat config (`eslint.config.mjs`), Prettier config, `.gitignore`, `.env.example`, and `.github/workflows/ci.yml`.
- Provisioned local `explore_cambo` + `explore_cambo_shadow` databases (`utf8mb4_unicode_ci`) and dedicated `explore_cambo_dev` MySQL user; generated gitignored `.env`.

### Phase 2 — Database and domain foundation (committed as `460db01`)
- Installed Prisma ORM 7 LTS (`7.10.1`) + `@prisma/adapter-mariadb@7.10.1` in `apps/api` (**ADR-007**).
- Created [apps/api/prisma/schema.prisma](../apps/api/prisma/schema.prisma) (34 domain tables, `utf8mb4_unicode_ci`, `DECIMAL` money/rates/coordinates, string `official_code`, hashed session/share tokens, provenance tables).
- Reviewed and applied initial migration `20261226142947_init` (**35 tables**); idempotent role seed (`traveler`, `moderator`, `admin`).
- Wired live DB health probe into `GET /api/v1/health`.

### Phase 3 — Authentication and users (committed as `24d8a2a`)
- Implemented `crypto.scrypt` password hashing, opaque SHA-256 hashed sessions, HMAC double-submit CSRF protection, `express-rate-limit` (`429 RATE_LIMITED`), `createRequireAuth` / `requireRole`, and DB audit logging.
- Endpoints: `GET /api/v1/auth/csrf`, `POST /api/v1/auth/register`, `POST /api/v1/auth/login`, `POST /api/v1/auth/logout`, `GET /api/v1/users/me`, `PATCH /api/v1/users/me`.

### Phase 4 — Geography and places (API, importer, provenance & admin CRUD)
- Documented MEF 2025 Cambodia Geographical List (`pd_68e370856a965e00074a5e7b`) column schema (`province_code/kh/en`, `district_code/kh/en`, `commune_code/kh/en`, `village_code/kh/en`). **No fake Cambodia geography or destination facts were seeded into MySQL.**
- Extended shared packages:
  - `packages/contracts`: `PLACE_STATUSES`, `RIGHTS_STATUSES`, geography/source/verification/category/interest/place/search-suggestion DTOs.
  - `packages/validation`: strict Zod schemas for geography import/queries, place list/admin queries (`includeDescendants` defaults to `false`), place create/update, opening hours, `DECIMAL`-safe costs, categories, interests, sources, and verifications (requires `sourceId` when `status === 'verified'`).
- Implemented `apps/api/src/modules/geography/`:
  - `geography.validator.ts`: validates duplicates, leading-zero string `officialCode`, orphan `parentCode`, parent-child `areaType` rules (both Phnom Penh `capital->khan->sangkat->village` and provincial `province->municipality/district->commune/sangkat->village`), self-parenting, cycles, and topological ordering.
  - `geography.importer.ts`: repeatable transactional importer supporting `dryRun: true` and audit logging.
  - `import-cli.ts`: CLI wrapper (`pnpm --filter @explore-cambo/api geography:import <file.json> [--dry-run]`).
  - `geography.service.ts` + `geography.routes.ts`: `GET /api/v1/provinces`, `GET /api/v1/areas`, `GET /api/v1/areas/:areaId`, `GET /api/v1/areas/:areaId/children` (standardized per `docs/API.md`).
- Implemented `apps/api/src/modules/places/`:
  - `places.presenter.ts`: explicit bilingual fallback (`requestedLocale`, `resolvedLocale`, `isTranslationFallback`), verification/freshness computation (180-day freshness window marks old `verified` records as `stale`), exact string `DECIMAL` money formatting (`"5.00"`).
  - `places.service.ts` + `places.routes.ts`: `GET /api/v1/places`, `GET /api/v1/places/:placeId` (UUID or slug), `GET /api/v1/places/:placeId/related`, `GET /api/v1/search/suggestions`, `GET /api/v1/categories`, `GET /api/v1/interests`. Only `verified`/`stale` places are public; drafts/pending/rejected/archived return `404`.
- Implemented `apps/api/src/modules/admin/`:
  - `admin.service.ts` + `admin.routes.ts`: RBAC- & CSRF-protected endpoints under `/api/v1/admin/*` with audit logging (`POST /geography/import`, `GET/POST /places`, `GET/PATCH /places/:placeId`, `POST /categories`, `POST /interests`, `GET/POST /sources`, `POST /verifications`). Enforces provenance gate: places cannot be created or promoted to `verified` without a source-linked `VerificationRecord`.
- Added env-driven local admin bootstrap script `apps/api/prisma/create-admin.ts` (`pnpm --filter @explore-cambo/api admin:bootstrap`) — reads `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_DISPLAY_NAME` from shell env; **no credentials are committed to Git**.
- Added unit tests (`tests/geography.unit.test.ts`, `tests/places.unit.test.ts`) and live MySQL integration tests (`tests/geography-places.integration.test.ts`, cleans up its own synthetic fixtures).

---

## Verification results (exact commands run)

| Command | Result | Notes |
|---|---|---|
| `pnpm format` / `format:check` | PASS | All matched files formatted |
| `pnpm lint` | PASS | 0 errors, 0 warnings |
| `pnpm typecheck` | PASS | `contracts`, `validation`, `api`, `web` |
| `pnpm test` (sandboxed) | PASS | `packages/validation` (7/7) + `apps/api` unit tests (22/22; 5 DB integration tests skipped without `RUN_DB_TESTS=1`) |
| `RUN_DB_TESTS=1 pnpm --filter @explore-cambo/api test` | PASS | **27/27** API tests (6 test files) including full MySQL auth + geography/places/admin RBAC/provenance/fallback/scoped-filter lifecycle |
| `pnpm --filter @explore-cambo/api build` | PASS | Generated Prisma client + compiled `dist/` |

---

## Known limitations / open decisions

1. **Actual MEF 2025 geography dataset file** has not been downloaded/verified/imported yet — only the importer, validator, CLI, and API are built. Once downloaded and checked for license/area-type accuracy, run `geography:import --dry-run` first.
2. **Password recovery design** (Phase 3) and **backup/restore drill** (Phase 2) remain open.
3. **Offline fonts in `apps/web`**: `next/font/google` requires network at build time; consider self-hosted fonts in Phase 5.
4. **Prisma 8 upgrade prompt**: do **not** upgrade Prisma `7.10.1` to `8.0.1` while on AMPPS MySQL `8.0.43` (**ADR-007**).
5. **ESLint deprecation notice**: `pnpm` warns `eslint@9.39.5` is deprecated (newer major available).
6. **Doc drift note**: `Explore-Cambo-Blueprint.md` still mentions `GET /provinces/:id/districts`, while the API implements `GET /api/v1/areas/:areaId/children` per `docs/API.md`.
7. **Security hygiene**: Never commit test admin passwords to Git or docs. Use `ADMIN_EMAIL` / `ADMIN_PASSWORD` env vars with `pnpm --filter @explore-cambo/api admin:bootstrap` locally when manual admin testing is needed.

---

## Exact next steps

1. Start **Phase 5 — Bilingual discovery web** (`apps/web`, reading `.agents/skills/frontend-design/SKILL.md` and `docs/DESIGN.md`):
   - Set up locale routing (`/[locale]/...` for `en` and `km`), translation dictionaries (no hardcoded UI copy), and an accessible language switcher preserving current route/query.
   - Add API client helper (`lib/api`) wired to `NEXT_PUBLIC_API_BASE_URL` with typed envelopes from `@explore-cambo/contracts`.
   - Build responsive navigation header/mobile bottom nav (`Home`, `Explore`, `Trip Planner`, `Travel Stories`, `Saved`), footer, and reusable design-system components (buttons, inputs, badges for verified/estimated/unknown/stale, cards, skeletons, empty/error states).
   - Build core public pages: Homepage, Explore/Search (preserving query/filters & `includeDescendants` control), Area detail (provinces/districts/children), and Place detail (overview, practical info with source/verification/last-verified date, opening hours, costs in explicit currency, fallback indicator when translation falls back, related places).
   - Verify Khmer typography/line-height/wrapping, keyboard navigation, WCAG 2.2 AA contrast, responsive widths (360–1920 px), loading/empty/error states, and `pnpm typecheck` + `pnpm lint` + `pnpm build`.
2. In parallel whenever ready: download and verify the official MEF 2025 geography dataset file and import it via `geography:import`.
