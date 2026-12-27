# Explore Cambo — Progress & Handoff Log

> **How to resume in a new chat:** Read `docs/PROGRESS.md`, `docs/TODO.md`, and `docs/DECISIONS.md` first, then continue from **Exact next steps**.

**Last updated:** 2026-12-27  
**Current phase:** Phase 9 — Community **COMPLETE** — ready for **Phase 10 — Admin and moderation**

---

## Completed and verified

### Phase 0–8 (committed: `456d29c`, `460db01`, `24d8a2a`, `f15f24e`, `b44076e`, `772f69e`, `bff785f`, `15f9b5c`)
- Monorepo (`packages/contracts`, `packages/validation`, `apps/api`, `apps/web`), ESLint, Prettier, CI workflow, AMPPS MySQL `8.0.43` + Prisma ORM 7 LTS (`7.10.1`, **ADR-007**).
- Auth/CSRF/rate-limit/RBAC (**ADR-008**), geography validator/importer/API, places/provenance/admin CRUD, bilingual (`en`/`km`) discovery web, MapLibre GL adapter + `bbox` filter + routing boundary (**ADR-005**).
- Deterministic recommendation engine + transactional trips API (`expectedVersion` optimistic concurrency + locked/user-edited preservation, **ADR-004**).
- Budgets/USD↔KHR calculator/exchange rates, trip duplicate & revocable SHA-256 share links, and bilingual Planner & Shared Trip UI.

### Phase 9 — Community
- Extended `packages/contracts` and `packages/validation`:
  - `MODERATION_STATUSES`, `REPORT_STATUSES`, `REPORT_ENTITY_TYPES`.
  - DTOs: `FavoritePlaceDto`, `ReviewDto`, `StorySummaryDto`, `StoryDetailDto`, `PlaceSubmissionDto`, `ReportDto`, `ModerationLogDto`.
  - Strict Zod schemas: `createReviewRequestSchema`, `listStoriesQuerySchema`, `createStoryRequestSchema`, `createPlaceSubmissionRequestSchema`, `createReportRequestSchema`, `moderationQueueQuerySchema`, `moderationDecisionRequestSchema`, `reportQueueQuerySchema`, `reportDecisionRequestSchema`.
- Added `createCommunityRateLimiter` in `apps/api/src/middleware/rate-limit.ts` (`429 RATE_LIMITED`).
- Implemented `apps/api/src/modules/community/` (`community.service.ts`, `community.routes.ts`):
  - **Favorites:** `GET /api/v1/users/me/favorites`, `POST/DELETE /api/v1/places/:placeId/favorite`.
  - **Reviews:** `GET /api/v1/places/:placeId/reviews` (public approved only), `POST /api/v1/places/:placeId/reviews` (starts `pending`, rate-limited + CSRF), `GET /api/v1/users/me/reviews`.
  - **Stories:** `GET /api/v1/stories`, `GET /api/v1/stories/:slugOrId` (public approved only), `POST /api/v1/stories` (starts `pending`; Unicode-safe slug fallback for Khmer titles), `GET /api/v1/users/me/stories`.
  - **Place submissions & reports:** `POST /api/v1/submissions`, `GET /api/v1/users/me/submissions`, `POST /api/v1/reports`.
- Extended `apps/api/src/modules/admin/admin.routes.ts` with moderator/admin moderation queues & decision endpoints (writing `moderation_logs` and `audit_logs` transactionally):
  - `GET /api/v1/admin/moderation/reviews`, `POST /api/v1/admin/moderation/reviews/:reviewId`
  - `GET /api/v1/admin/moderation/stories`, `POST /api/v1/admin/moderation/stories/:storyId`
  - `GET /api/v1/admin/moderation/submissions`, `POST /api/v1/admin/moderation/submissions/:submissionId`
  - `GET /api/v1/admin/moderation/reports`, `POST /api/v1/admin/moderation/reports/:reportId`
- Mounted all community routers in `apps/api/src/app.ts`.
- Added validation unit tests (`packages/validation/tests/validation.test.ts`) and live MySQL integration tests (`apps/api/tests/community.integration.test.ts`).
- Built bilingual Community UI (`apps/web`):
  - Full `en`/`km` `community` dictionary keys.
  - `src/lib/api/community-client.ts` (cookie + CSRF browser client).
  - `src/components/community/place-community-actions.tsx`: `PlaceFavoriteButton` & `PlaceReviewsSection` wired into `/[locale]/places/[placeId]`.
  - `src/components/community/saved-workspace.tsx` wired into `/[locale]/saved` (auth-gated with `AuthPanel`, favorites list + saved trips links).
  - `src/components/community/stories-workspace.tsx` wired into `/[locale]/stories` (approved public stories + UGC badge + authenticated submission form + author's pending story status list).
  - `src/app/[locale]/stories/[slug]/page.tsx`: public approved story detail page with readable Khmer/English typography.

---

## Verification results (exact commands run)

| Command | Result | Notes |
|---|---|---|
| `pnpm format` / `format:check` | PASS | All matched files formatted |
| `pnpm lint` | PASS | 0 errors, 0 warnings |
| `pnpm typecheck` | PASS | `contracts`, `validation`, `api`, `web` |
| `pnpm test` (sandboxed) | PASS | `packages/validation` (9/9) + `apps/api` unit tests (31/31; 9 DB integration skipped without `RUN_DB_TESTS=1`) |
| `RUN_DB_TESTS=1 pnpm --filter @explore-cambo/api test` | PASS | **40/40** API tests across 11 files (full MySQL auth, geography/places/bbox/admin, trips/budgets/share-links, and community/moderation) |
| `pnpm --filter @explore-cambo/api build` | PASS | Generated Prisma client + compiled `dist/` |
| `pnpm --filter @explore-cambo/web build` (with network) | PASS | Compiled in 3.4s, TS in 3.0s, all 13 routes generated including `/[locale]/saved`, `/[locale]/stories`, and `/[locale]/stories/[slug]` |

---

## Known limitations / open decisions

1. **Planner map sync & pre-apply day regeneration diff modal** remain unchecked in Phase 8.
2. **Licensed map tile/style & routing providers** (**ADR-005**, Phase 6) still pending user provider selection and restricted production API keys.
3. **Actual MEF 2025 geography dataset file** (Phase 4) not yet downloaded/verified/imported.
4. **Browser responsive & accessibility QA** (Phase 5/8/9) not yet visually walked through (`360–1920 px`, native Khmer reader review, real keyboard/screen-reader audit).
5. **Password recovery design** (Phase 3) and **backup/restore drill** (Phase 2) remain open.
6. **ESLint deprecation notice**: `pnpm` warns `eslint@9.39.5` is deprecated.
7. **Prisma 8 upgrade prompt**: do **not** upgrade Prisma `7.10.1` to `8.0.1` while on AMPPS MySQL `8.0.43` (**ADR-007**).

---

## Exact next steps

1. Start **Phase 10 — Admin and moderation**:
   - **API (`apps/api/src/modules/admin/`):**
     - Dashboard overview stats (`GET /api/v1/admin/overview` — counts of places by status, areas, users, pending moderation items, open reports).
     - User & role management (`GET /api/v1/admin/users`, `POST/DELETE /api/v1/admin/users/:userId/roles` — admin only, prevents removing own last admin role, writes `audit_logs`).
     - Audit logs & moderation logs listing (`GET /api/v1/admin/audit-logs`, `GET /api/v1/admin/moderation/logs` — admin/moderator).
     - Media rights metadata listing & status updates (`GET /api/v1/admin/media`, `PATCH /api/v1/admin/media/:mediaId`).
     - Integration tests ensuring moderators cannot manage users/roles/exchange-rates (`403`) and travelers get `403` on all `/admin/*` endpoints.
   - **Web (`apps/web`):**
     - Build bilingual `/[locale]/admin` workspace (role-gated via `/users/me`, overview stats, places list, moderation queues for reviews/stories/submissions/reports, users/roles admin panel, audit logs viewer).
2. After Phase 10, proceed to **Phase 12 — Hardening** (Phase 11 Mobile is explicitly after web/API stabilization per **ADR-001**).
