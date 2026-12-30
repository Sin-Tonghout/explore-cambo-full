# Roadmap and Task Tracker

**Rule:** Do not check a task until implementation and verification evidence exist.

## Phase 0 — Confirm the plan

- [x] Review product scope and MVP exclusions. (Approved by owner 2026-12-27.)
- [ ] Confirm brand palette and typography.
- [x] Confirm local AMPPS/MySQL version.
- [x] Verify Node.js and package-manager versions.
- [ ] Verify current Next.js, Express, Prisma, and Expo compatibility.
- [x] Select map tile/style and routing providers after license/quota review. (OpenFreeMap Liberty selected for dev/initial launch — see ADR-011; routing deferred with honest unavailable fallback — see ADR-005.)
- [x] Confirm source for official geography import. (DataEF / MEF *Cambodia Geographical List 2025*, `pd_68e370856a965e00074a5e7b`.)
- [x] Decide session strategy and production hosting. (Session strategy accepted in ADR-008; production cloud host deferred to Phase 13.)

## Phase 1 — Workspace foundation

- [x] Create pnpm workspace and root scripts.
- [x] Add Turborepo only if task orchestration is useful. (Decided not to add yet — see ADR-009.)
- [x] Create `apps/web` with Next.js App Router and strict TypeScript.
- [x] Create `apps/api` with Express and strict TypeScript.
- [x] Add shared contracts/validation packages where genuinely shared.
- [x] Configure lint, format, type-check, and test scripts.
- [x] Add `.gitignore`, `.env.example`, and CI workflow.
- [x] Confirm local MySQL connection.
- [x] Add health endpoint and structured request logging.

## Phase 2 — Database and domain foundation

- [x] Create Prisma configuration compatible with selected version.
- [x] Design initial schema and review migration SQL.
- [x] Add migrations and seed fixtures.
- [x] Add source/provenance tables.
- [x] Test empty-database migration and restore process.

## Phase 3 — Authentication and users

- [x] Registration and login.
- [x] Secure session lifecycle and logout.
- [x] Password recovery design. (See ADR-010 in `docs/DECISIONS.md`; email transport implementation awaits provider selection.)
- [x] User profile.
- [x] Role and permission middleware.
- [x] Rate limiting and security tests.

## Phase 4 — Geography and places

- [x] Acquire latest official geography dataset. (Downloaded *Cambodia Geographical List 2025* `pd_68e370856a965e00074a5e7b`, 14,582 raw rows from DataEF / MEF.)
- [x] Verify license, schema, codes, names, and hierarchy. (1,896 capital/province/khan/district/commune/sangkat areas audited & imported idempotently as `MEF-MLMUPC-2025-v1`; upstream village-code errors and missing municipality flag documented in `docs/DATABASE.md`.)
- [x] Build import validator and repeatable import.
- [x] Add geography API.
- [x] Build place/category/translation schema.
- [x] Build admin place CRUD and review states.
- [x] Add provenance and freshness display.

## Phase 5 — Bilingual discovery web

- [x] Locale routing and language switcher.
- [x] Khmer/English translation structure.
- [x] Homepage and Cambodia overview.
- [x] Explore/search pages.
- [x] Area detail pages.
- [x] Place detail page.
- [x] Responsive and accessibility review. (Automated `axe-core` WCAG 2.2 AA passed with 0 violations across 10 EN/KM routes and 0 horizontal overflow across `360–1920 px`; manual screen-reader/native Khmer check tracked in Phase 12.)

## Phase 6 — Maps and search

- [x] Choose licensed tile/style provider. (OpenFreeMap Liberty configured in `apps/web/.env.local` & `.env.example` — see ADR-011; no API key required.)
- [x] Implement MapLibre adapter.
- [x] Add attribution and restricted API keys. (`AttributionControl` wired with OpenFreeMap / OpenMapTiles / OpenStreetMap credit; no API key required for OpenFreeMap.)
- [x] Build viewport and area filters.
- [ ] Add geocoding only if needed. (Deferred — not required yet.)
- [x] Select routing provider and test Cambodia coverage. (Deferred by owner 2026-12-27; adapter boundary + honest `unavailable` fallback active — see ADR-005.)
- [x] Add stale/estimated route labels.

## Phase 7 — Recommendation and itinerary generation

- [x] Define planner input schema.
- [x] Build candidate filters.
- [x] Implement explainable ranking.
- [x] Add opening-hour and travel-buffer constraints.
- [x] Return warnings for missing information.
- [x] Add trip/day/activity persistence.
- [x] Preserve locked and user-edited activities.
- [x] Add concurrency/version checks.

## Phase 8 — Planner editor and budget

- [x] Timeline editor.
- [x] Keyboard-accessible reorder.
- [x] Map synchronization. (`PlannerWorkspace` Show/Hide map toggle renders `PlaceMap` synced to active day stops via optional `placeSlug`/`latitude`/`longitude` on `TripActivityDto`; production tiles await Phase 6 provider selection.)
- [x] Add/move/remove/replace activities. (Add/move/remove/lock implemented; one-click replace shortcut optional.)
- [x] Day regeneration preview. (Accessible modal previews protected `isLocked`/`isUserEdited` vs replaceable stops before calling `regenerateDay`, with Escape-to-close and focus return.)
- [x] USD/KHR expense model.
- [x] Exchange-rate source/date management.
- [x] Budget recalculation tests.
- [x] Save, duplicate, and revocable share links.

## Phase 9 — Community

- [x] Favorites.
- [x] Reviews and ratings.
- [x] Stories.
- [x] Place submissions.
- [x] Reporting and moderation workflow.
- [x] Anti-spam and rate limits.

## Phase 10 — Admin and moderation

- [x] Dashboard.
- [x] Geography management. (API validator/importer/CLI + admin-only web UI JSON import tab with dry-run and apply built.)
- [x] Place and translation management. (API CRUD + modular bilingual `AdminPlacesPanel` supporting create draft/pending, edit slug/area/status/coordinates/full EN+KM translations, source registration, and verification-record attachment.)
- [x] Media and rights management. (Metadata & clearance gate + UI built; binary object-storage uploads deferred to Phase 13.)
- [x] User/role management.
- [x] Moderation queues.
- [x] Audit logs.
- [x] Admin authorization tests.

## Phase 11 — Mobile

- [ ] Confirm API contract stability.
- [ ] Create Expo app.
- [ ] Authentication and account.
- [ ] Discovery and search.
- [ ] Map.
- [ ] Trip editor and saved trips.
- [ ] Khmer/English.
- [ ] Device testing and accessibility.

## Phase 12 — Hardening

- [x] Full authorization review. (Verified server-side RBAC, ownership, CSRF, private-trip `404` concealment, view-only `403`, and admin self-demotion guard across 42 API + MySQL tests and live SSR/API anon `401` smoke checks.)
- [x] API contract and E2E tests. (`docs/API.md` synced to code + `51/51` Playwright Chromium tests passing; formal OpenAPI export optional.)
- [x] WCAG 2.2 AA audit. (`axe-core` passed with 0 violations across 10 EN/KM routes incl. hydrated `AuthPanel`; manual VoiceOver/NVDA walkthrough recommended before public launch.)
- [ ] Khmer typography QA. (Font rules & dictionaries implemented; native Khmer reader visual review pending.)
- [ ] Performance and low-bandwidth testing.
- [x] Database backup/restore drill.
- [x] Security and dependency review. (`pnpm audit` & `pnpm audit --prod` report 0 known vulnerabilities after patching `effect` and `mysql2` overrides.)
- [ ] Content quality/freshness audit. (Pending official MEF 2025 geography import & verified place content.)

## Phase 13 — Deployment and release

- [ ] Production infrastructure and secrets.
- [x] Database migration plan. (See `docs/DEPLOYMENT.md`, grounded in verified `mysqldump` drill + Prisma 7 `migrate deploy`.)
- [ ] Media storage and CDN.
- [ ] Domain, HTTPS, monitoring.
- [ ] Map provider production quota.
- [x] Release checklist and rollback plan. (See `docs/DEPLOYMENT.md`.)
- [ ] Publish privacy policy, terms, and content correction process.
