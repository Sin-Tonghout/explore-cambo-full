# Explore Cambo — Progress & Handoff Log

> **How to resume in a new chat:** Read `docs/PROGRESS.md`, `docs/TODO.md`, and `docs/DECISIONS.md` first, then continue from **Exact next steps**.

**Last updated:** 2026-12-26  
**Current phase:** Phase 2 — Database and domain foundation (complete except backup/restore drill); ready for **Phase 3 — Authentication and users**

---

## Completed and verified

### Phase 0 & Phase 1 (committed as `456d29c`)
- Fixed YAML frontmatter (`name`, `description`) in all 5 `.agents/skills/*/SKILL.md` files.
- Verified local environment: Node `v24.21.0`, npm `11.19.0`, Corepack `0.36.0`, `pnpm@12.31.0`, Git `2.55.0.windows.5`, AMPPS MySQL `8.0.43`.
- Accepted **ADR-001 through ADR-009** in [docs/DECISIONS.md](DECISIONS.md).
- Created monorepo foundation (`packages/contracts`, `packages/validation`, `apps/api`, `apps/web`), ESLint flat config (`eslint.config.mjs`), Prettier config, `.gitignore`, `.env.example`, and `.github/workflows/ci.yml`.
- **Completed last Phase 1 item:** Provisioned local `explore_cambo` + `explore_cambo_shadow` databases (`utf8mb4_unicode_ci`) and dedicated local `explore_cambo_dev` MySQL user on AMPPS `127.0.0.1:3306`; generated random local credentials into gitignored `.env` (never committed or echoed).

### Phase 2 — Database and domain foundation
- Installed Prisma ORM 7 LTS in `apps/api` per **ADR-007**:
  - `@prisma/client@7.10.1`, `@prisma/adapter-mariadb@7.10.1`, `dotenv@18.0.10`, `prisma@7.10.1` (approved `@prisma/engines` and `prisma` build scripts in pnpm).
- Added [apps/api/prisma.config.ts](../apps/api/prisma.config.ts) loading root `.env` + optional `apps/api/.env` and passing `shadowDatabaseUrl` when set.
- Added [apps/api/prisma/schema.prisma](../apps/api/prisma/schema.prisma) covering all core domains from `docs/DATABASE.md`:
  - Accounts & auth: `users`, `roles`, `user_roles`, `sessions` (unique `token_hash`).
  - Provenance & geography: `sources`, `verification_records`, `geography_sources`, `administrative_areas` (string `official_code`, unique `(source_id, official_code)`, explicit `area_type`, self-reference hierarchy).
  - Places & metadata: `places`, `place_translations`, `categories`, `place_categories`, `interests`, `place_interests`, `media`, `place_images`, `opening_hours`, `place_costs` (`DECIMAL(12, 2)`).
  - Trips & budgets: `trips` (`version` for optimistic concurrency), `trip_members`, `trip_destinations`, `trip_days`, `trip_activities`, `trip_expenses` (`DECIMAL(12, 2)`), `trip_share_links` (`token_hash`), `exchange_rates` (`DECIMAL(18, 6)`).
  - Community & ops: `favorites`, `reviews`, `stories`, `place_submissions`, `reports`, `moderation_logs`, `audit_logs`, `settings`.
- Generated and reviewed [migration.sql](../apps/api/prisma/migrations/20261226142947_init/migration.sql): confirmed **0 `FLOAT`/`DOUBLE` columns**, all tables `utf8mb4 COLLATE utf8mb4_unicode_ci`, `DECIMAL` money/rates/coordinates, string `official_code`, and hashed token fields.
- Applied migration `20261226142947_init` to AMPPS MySQL `explore_cambo` (**35 tables total** including `_prisma_migrations`).
- Added idempotent [apps/api/prisma/seed.ts](../apps/api/prisma/seed.ts) seeding system roles (`traveler`, `moderator`, `admin`) — verified idempotent by running twice.
- Added [apps/api/src/shared/prisma.ts](../apps/api/src/shared/prisma.ts) and wired live database health check into `GET /api/v1/health` (`200 ok / connected` when DB responds, `503 degraded / unreachable` when DB check fails).
- Updated `.gitignore` and `eslint.config.mjs` to ignore generated `apps/api/src/generated/`.
- Updated `apps/api/package.json` scripts (`build`, `typecheck`, `test` run `prisma generate` first; added `db:generate`, `db:validate`, `db:migrate`, `db:deploy`, `db:seed`).

---

## Verification results (exact commands run)

| Command | Result | Notes |
|---|---|---|
| `prisma validate` | PASS | `apps/api/prisma/schema.prisma` valid |
| `prisma migrate deploy` | PASS | Applied `20261226142947_init` on `explore_cambo` |
| `prisma db seed` (x2) | PASS | Idempotent; seeded `traveler`, `moderator`, `admin` |
| `prisma migrate status` | PASS | `Database schema is up to date!` (35 tables verified via Prisma client) |
| Live API `/api/v1/health` probe | PASS | `HTTP 200`, `status: "ok"`, `database.status: "connected"` |
| `pnpm format` / `format:check` | PASS | All matched files formatted |
| `pnpm lint` | PASS | 0 errors, 0 warnings |
| `pnpm typecheck` | PASS | `contracts`, `validation`, `api`, `web` |
| `pnpm test` | PASS | `packages/validation` (5/5) + `apps/api` (7/7) = 12/12 passed |
| `pnpm --filter @explore-cambo/api build` | PASS | Generated Prisma client + compiled `dist/` |

*(Note: `pnpm --filter @explore-cambo/web build` was previously verified PASS with network access in Phase 1; web app source was unchanged in Phase 2.)*

---

## Known limitations / open decisions

1. **Backup/restore drill** for `explore_cambo` is still unchecked in Phase 2 (empty-DB migration itself succeeded).
2. **ESLint deprecation notice**: `pnpm` warns `eslint@9.39.5` is deprecated (newer major available).
3. **Offline fonts in `apps/web`**: `next/font/google` requires network at build time; consider self-hosted fonts in Phase 5.
4. **Prisma 8 upgrade prompt**: CLI notes `7.10.1 -> 8.0.1` is available, but **do not upgrade** while on AMPPS MySQL `8.0.43` (see **ADR-007**).
5. **Minor doc drift** still to reconcile when drafting OpenAPI/API modules: Blueprint `GET /provinces/:id/districts` vs `docs/API.md` `GET /areas/:areaId/children`.
6. **Local `.env`** exists on this machine only (gitignored). If cloning on a new machine, copy `.env.example` to `.env`, create `explore_cambo` + `explore_cambo_shadow` in MySQL, and run `pnpm --filter @explore-cambo/api db:deploy && pnpm --filter @explore-cambo/api db:seed`.

---

## Exact next steps

1. Start **Phase 3 — Authentication and users** (following **ADR-008** and `docs/SECURITY.md`):
   - Choose and install password-hashing library (e.g., `argon2` or Node built-in `crypto.scrypt` — prefer `crypto.scrypt` with zero native build risk on Windows, or verify `argon2` compatibility).
   - Add cookie parser, CSRF double-submit/token middleware, and rate limiting (`express-rate-limit`) for auth routes.
   - Implement `apps/api/src/modules/auth/` (`POST /api/v1/auth/register`, `POST /api/v1/auth/login`, `POST /api/v1/auth/logout`, `GET /api/v1/auth/csrf`) with hashed session tokens in `sessions`, session rotation, and generic error messages to avoid account enumeration.
   - Implement `apps/api/src/modules/users/` (`GET /api/v1/users/me`, `PATCH /api/v1/users/me`) and server-side RBAC middleware (`requireAuth`, `requireRole`).
   - Add unit + integration tests against local MySQL (auth lifecycle, invalid creds, revoked sessions, CSRF enforcement, RBAC denial).
2. After Phase 3, begin **Phase 4 — Geography and places** (official MEF 2025 Cambodia Geographical List import validator + API).
