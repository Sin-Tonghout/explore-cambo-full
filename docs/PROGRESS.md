# Explore Cambo — Progress & Handoff Log

> **How to resume in a new chat:** Read `AGENTS.md`, `docs/PROGRESS.md`, `docs/TODO.md`, and `docs/DECISIONS.md` first, then continue from **Exact next steps**.

**Last updated:** 2026-12-26  
**Current phase:** Phase 1 — Workspace foundation (code/CI checks complete; local `explore_cambo` MySQL DB + `.env` creation pending before Phase 2)

---

## Completed and verified

### Skill frontmatter fix
- Added required YAML frontmatter (`name`, `description`) to all 5 files under `.agents/skills/*/SKILL.md`.
- Verified all 5 match the `---` / `name` / `description` / `---` format via PowerShell regex (re-verified after Prettier ran).

### Phase 0 environment & decisions
- Detected local tools:
  - Node.js: `v24.21.0` (`C:\nvm4w\nodejs\node.exe`)
  - npm: `11.19.0`
  - Corepack: `0.36.0`
  - Git: `2.55.0.windows.5`
  - Installed `pnpm`: `12.31.0` (global)
  - AMPPS MySQL: `8.0.43` (`C:\Program Files\Ampps\mysql\bin\mysql.exe`); `explore_cambo` database does **not** exist yet in `C:\Program Files\Ampps\mysql\data`.
- Verified key package compatibility:
  - Prisma ORM **8** requires MySQL 8.4+ and blocks commands on MySQL 8.0.
  - Accepted **ADR-007**: stay on AMPPS MySQL `8.0.43` and pin **Prisma ORM 7 LTS** (`prisma@7`, `@prisma/client@7`, Maintenance LTS until June 2028) when wiring the database in Phase 2.
- Accepted **ADR-001 through ADR-009** in [docs/DECISIONS.md](DECISIONS.md), including HTTP-only SameSite cookies + CSRF for web (ADR-008) and pnpm workspaces without Turborepo initially (ADR-009).
- Initialized Git repository on branch `main` (no commits yet).
- Updated [AGENTS.md](../AGENTS.md) and [README.md](../README.md) to include `docs/PROGRESS.md` in the read/update workflow.

### Phase 1 workspace foundation
- Created monorepo config: `package.json`, `pnpm-workspace.yaml`, `tsconfig.base.json`, `.prettierrc.json`, `.prettierignore`, `.gitignore`, `.env.example`, `.github/workflows/ci.yml`.
- Created shared packages:
  - `packages/contracts`: shared locale (`en`, `km`), currency (`USD`, `KHR`), verification status, area type, role, API error code, envelope, and health-check TypeScript contracts.
  - `packages/validation`: shared Zod v4 schemas (`localeSchema`, `currencySchema`, `verificationStatusSchema`, `areaTypeSchema`, `userRoleSchema`, `paginationQuerySchema`, `officialCodeSchema`, `coordinatesSchema`, `moneyAmountSchema`) + Vitest unit tests.
- Created `apps/api`:
  - Express `5.3.0` + strict TypeScript `5.9.3` + Zod `4.6.7` + Helmet `9.0.0` + CORS `2.8.6`.
  - `src/config/env.ts` (Zod env validation with production fail-fast checks).
  - `src/shared/logger.ts` (structured JSON logger with secret-key redaction).
  - `src/shared/api-error.ts`, `src/middleware/request-id.ts`, `src/middleware/error-handler.ts`.
  - `src/modules/health/health.routes.ts` (`GET /api/v1/health`).
  - `tests/health.test.ts` (Supertest + Vitest tests for health, request ID propagation, 404 envelope, malformed JSON, and production env validation).
- Created `apps/web`:
  - Next.js `16.5.3` App Router + React `19.3.1` + Tailwind CSS `4.3.5` + `lucide-react` `1.96.0`.
  - Exact `docs/DESIGN.md` tokens in `src/app/globals.css`, reduced-motion safety, focus-visible ring, and `.font-khmer-copy` utility.
  - `Inter`, `Playfair Display`, and `Noto Sans Khmer` configured via `next/font/google` in `src/app/layout.tsx`.
  - Honest Phase 1 foundation shell in `src/app/page.tsx` (no invented destination facts or placeholder hours/prices).
- Added ESLint flat config (`eslint.config.mjs`) with `eslint@9.39.5`, `@eslint/js@9.39.5`, `typescript-eslint@8.77.0`, and `globals@17.15.1` (note: pnpm warns `eslint@9.39.5` is deprecated — consider upgrading to ESLint 10 later).
- Wired `lint` script in `package.json` and `.github/workflows/ci.yml`.
- Confirmed local AMPPS MySQL (`127.0.0.1:3306`) is **OPEN** and accepting TCP connections from the host (blocked inside the isolated sandbox, open on the host). `explore_cambo` database has not been created yet.
- Installed all dependencies with `pnpm@12.31.0`, approved `esbuild@0.28.2` build script (`pnpm-lock.yaml` passes supply-chain policies).
- Added `"types": []` in `tsconfig.base.json` and explicit `typeRoots` in `apps/api` and `apps/web` to avoid picking up stray host `C:\Users\USER\node_modules\@types` packages.

---

## Verification results (exact commands run)

| Command | Result | Notes |
|---|---|---|
| `pnpm lint` | PASS | 0 errors, 0 warnings across packages and apps |
| `pnpm typecheck` | PASS | `contracts`, `validation`, `api`, `web` (`next typegen && tsc --noEmit`) |
| `pnpm test` | PASS | `packages/validation` (5/5 tests) + `apps/api` (5/5 tests) = 10/10 passed |
| `pnpm build` (sandboxed) | PARTIAL | `contracts`, `validation`, `api` passed; `apps/web` failed inside offline sandbox fetching Google Fonts |
| `pnpm --filter @explore-cambo/web build` (with network) | PASS | Compiled in 5.7s, TS in 2.1s, prerendered `/` and `/_not-found` in 11s total |
| `pnpm format:check` | PASS | All matched files use Prettier code style (`.prettierignore` excludes generated `apps/web/next-env.d.ts`) |

---

## Known limitations / open decisions

1. **Local MySQL database (`explore_cambo`) & `.env`**: Port `3306` is open on AMPPS MySQL `8.0.43`, but the `explore_cambo` DB, dev user, and gitignored `.env` file have not been created yet.
2. **ESLint deprecation notice**: `pnpm` flagged `eslint@9.39.5` as deprecated (newer major ESLint available). Upgrade once `typescript-eslint` peer compatibility is confirmed.
3. **Google Fonts during offline/sandboxed builds**: `next/font/google` requires network access at build time. Consider self-hosting fonts (`@fontsource` or `next/font/local`) in Phase 5 for deterministic offline/CI builds.
4. **Pending Phase 0 items**: full MVP scope sign-off, brand palette/typography visual review, Expo compatibility check (later, before Phase 11), map/routing provider selection (Phase 6), official geography dataset confirmation (Phase 4), and production hosting choice (Phase 13).
5. **Minor doc drift** noticed during initial review (not yet edited):
   - `Explore-Cambo-Blueprint.md` lists `GET /provinces/:id/districts` while `docs/API.md` lists `GET /areas/:areaId/children`.
   - `Explore-Cambo-Blueprint.md` mentions `geography_sources`, while `docs/DATABASE.md` expands provenance to `sources` + `verification_records` and adds `trip_share_links`/`reports`.
   - No open-source/proprietary license file selected yet.
6. **Prettier** formatted existing docs (`*.md`) during the initial run; `package.json` `format` script now matches `format:check` (`**/*.{ts,tsx,js,mjs,json,css}`) so future runs won't unexpectedly reformat Markdown docs.
7. **Git**: repo initialized on `main`, initial commit not created yet.

---

## Exact next steps

1. Finish Phase 1 DB verification:
   - Create the `explore_cambo` database and a dedicated local dev MySQL user in AMPPS/phpMyAdmin (or tell the agent your preferred local setup), then copy `.env.example` to `.env` with your local `DATABASE_URL` and secrets (never commit `.env`).
   - Run an actual MySQL connection check from `apps/api` and check off `Confirm local MySQL connection.` in `docs/TODO.md`.
2. Start **Phase 2 — Database and domain foundation**:
   - Install `prisma@7.10.1`, `@prisma/client@7.10.1`, and `@prisma/adapter-mariadb@7.10.1` in `apps/api` (per **ADR-007**).
   - Design initial Prisma schema matching `docs/DATABASE.md` (geography hierarchy with string `official_code`, provenance `sources` + `verification_records`, users/roles/sessions, places/translations/categories/hours/costs, trips/days/activities/expenses/share links).
   - Generate and review initial migration SQL, apply locally, add deterministic seed fixtures, and test empty-DB migration.
