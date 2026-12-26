# Explore Cambo — Progress & Handoff Log

> **How to resume in a new chat:** Read `docs/PROGRESS.md`, `docs/TODO.md`, and `docs/DECISIONS.md` first, then continue from **Exact next steps**.

**Last updated:** 2026-12-26  
**Current phase:** Phase 3 — Authentication and users (complete except password recovery design); ready for **Phase 4 — Geography and places**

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
- Reviewed and applied initial migration `20261226142947_init` (**35 tables** including `_prisma_migrations`); idempotent role seed (`traveler`, `moderator`, `admin`) verified twice.
- Wired live DB health probe into `GET /api/v1/health` (`200 ok / connected`).

### Phase 3 — Authentication and users
- Added `cookie-parser@1.4.7`, `express-rate-limit@8.7.6`, and `@types/cookie-parser@1.4.10` in `apps/api` (switched `express-rate-limit` to named export `rateLimit` to eliminate deprecation warning).
- Extended shared packages:
  - `packages/contracts`: `AuthUserDto`, `CsrfTokenDto`.
  - `packages/validation`: `normalizedEmailSchema`, `normalizedUsernameSchema`, `passwordSchema` (12–128 chars), `displayNameSchema`, strict `registerRequestSchema`, `loginRequestSchema`, `updateProfileRequestSchema` + unit tests.
- Implemented security helpers and middleware in `apps/api`:
  - `src/modules/auth/password.ts`: Node built-in `crypto.scrypt` (`N=16384, r=8, p=1, keylen=64`) with per-user 16-byte random salt, `timingSafeEqual`, and dummy hash check for unknown emails.
  - `src/modules/auth/session-token.ts`: opaque random tokens (`base64url`), SHA-256 `tokenHash` stored in DB (never raw tokens), 7-day expiry.
  - `src/middleware/csrf.ts`: HMAC-SHA256 signed double-submit cookie (`ec_csrf`) + `x-csrf-token` header verification with `timingSafeEqual`.
  - `src/middleware/rate-limit.ts`: `RATE_LIMITED` (`429`) JSON envelope limiters for auth & CSRF endpoints.
  - `src/middleware/auth.ts`: `createRequireAuth(prisma)` (verifies non-revoked, unexpired session + active user + roles) and `requireRole(...roles)` (`401`/`403`).
  - `src/shared/audit.ts`: safe DB audit log helper (`auth.registered`, `auth.login_succeeded`, `auth.login_failed`, `auth.logout`, `user.profile_updated`).
- Implemented modules and routes:
  - `apps/api/src/modules/auth/` (`GET /api/v1/auth/csrf`, `POST /api/v1/auth/register`, `POST /api/v1/auth/login`, `POST /api/v1/auth/logout`) with **ADR-008** `HttpOnly`/`SameSite` cookies, session rotation on login/register, generic error messages, and transactional user + `traveler` role creation.
  - `apps/api/src/modules/users/` (`GET /api/v1/users/me`, `PATCH /api/v1/users/me`) with strict field allowlist and CSRF protection.
- Mounted auth/users routes in `apps/api/src/app.ts` and `apps/api/src/server.ts`.
- Added unit tests (`apps/api/tests/security.test.ts`) and live MySQL integration tests (`apps/api/tests/auth.integration.test.ts`, gated on `RUN_DB_TESTS=1`).

---

## Verification results (exact commands run)

| Command | Result | Notes |
|---|---|---|
| `pnpm format:check` | PASS | All matched files formatted |
| `pnpm lint` | PASS | 0 errors, 0 warnings |
| `pnpm typecheck` | PASS | `contracts`, `validation`, `api`, `web` |
| `pnpm test` (sandboxed) | PASS | `packages/validation` (7/7) + `apps/api` unit tests (12/12; 3 DB integration tests skipped without `RUN_DB_TESTS=1`) |
| `RUN_DB_TESTS=1 pnpm --filter @explore-cambo/api test` | PASS | **15/15** API tests including full MySQL auth/CSRF/rotation/logout/rate-limit lifecycle |
| `pnpm --filter @explore-cambo/api build` | PASS | Generated Prisma client + compiled `dist/` |

*(Final re-run after switching `express-rate-limit` to named export `rateLimit` passed 15/15 tests with zero deprecation warnings, plus `pnpm format:check`, `pnpm lint`, and `apps/api` build.)*

---

## Known limitations / open decisions

1. **Password recovery design** is still unchecked in Phase 3 (depends on choosing an email provider and reset-token TTL/UX).
2. **Backup/restore drill** for `explore_cambo` is still unchecked in Phase 2.
3. **ESLint deprecation notice**: `pnpm` warns `eslint@9.39.5` is deprecated (newer major available).
4. **Offline fonts in `apps/web`**: `next/font/google` requires network at build time; consider self-hosted fonts in Phase 5.
5. **Prisma 8 upgrade prompt**: do **not** upgrade Prisma `7.10.1` to `8.0.1` while on AMPPS MySQL `8.0.43` (**ADR-007**).
6. **Doc drift**: Blueprint `GET /provinces/:id/districts` vs `docs/API.md` `GET /areas/:areaId/children` — standardize on `GET /areas/:areaId/children` (plus friendly `/provinces` alias if desired) during Phase 4.

---

## Exact next steps

1. Start **Phase 4 — Geography and places**:
   - Confirm / acquire the official 2025 Cambodia Geographical List (MEF data portal: `https://data.mef.gov.kh/datasets/pd_68e370856a965e00074a5e7b`) — verify license, columns, leading zeroes, Khmer/English names, and area types.
   - Build a repeatable geography import validator & CLI importer (`apps/api/src/modules/geography/`) that rejects duplicate codes and invalid parent-child relationships while preserving string `official_code`.
   - Implement public geography API (`GET /api/v1/provinces`, `GET /api/v1/areas`, `GET /api/v1/areas/:areaId`, `GET /api/v1/areas/:areaId/children`).
   - Implement places module (`places`, `place_translations`, `categories`, `interests`, `opening_hours`, `place_costs`, provenance `sources` + `verification_records`) + admin CRUD protected by `requireAuth` + `requireRole('admin', 'moderator')` and audit logging.
   - Add unit + MySQL integration tests for leading zeroes, scoped filters, Khmer/English fallback, and RBAC denial.
2. After Phase 4, start **Phase 5 — Bilingual discovery web** (`apps/web`).
