# Architecture and Product Decisions

Record important decisions here. Each entry should include context, decision, consequences, date, and status.

## ADR-001 — Web first, mobile later

- **Status:** Accepted
- **Date:** 2026-12-26
- **Context:** The project needs discovery and trip-planning validation before maintaining two client platforms.
- **Decision:** Build responsive web and stabilize the versioned API before starting Expo mobile.
- **Consequences:** Faster MVP focus; API contracts must be designed for future mobile use.

## ADR-002 — Modular monolith API

- **Status:** Accepted
- **Date:** 2026-12-26
- **Context:** Initial scope is broad but team size and operational needs do not justify microservices.
- **Decision:** Use one Express 5 API organized into domain modules.
- **Consequences:** Simpler deployment and transactions; maintain strict module boundaries.

## ADR-003 — Generic administrative-area hierarchy

- **Status:** Accepted
- **Date:** 2026-12-26
- **Context:** Cambodian administrative structures use different types and can change over time.
- **Decision:** Model administrative areas with explicit type, parent, official code, and source/version metadata.
- **Consequences:** Import validation and UI labels must account for area type; do not assume a universal province-district-commune chain.

## ADR-004 — Explainable rule-based itinerary generation first

- **Status:** Accepted
- **Date:** 2026-12-26
- **Context:** A paid AI dependency is not necessary to validate the planner's core value.
- **Decision:** Start with deterministic ranking and scheduling rules; expose reasons and warnings.
- **Consequences:** Ranking logic can be tested; recommendations may initially be less personalized.

## ADR-005 — Map rendering and road routing are separate concerns

- **Status:** Accepted
- **Date:** 2026-12-26
- **Context:** MapLibre renders maps but does not supply a complete routing dataset/service.
- **Decision:** Use a map style/tile provider and a separate routing adapter.
- **Consequences:** Provider licensing, attribution, quota, and coverage must be reviewed independently.

## ADR-006 — Source-aware destination facts

- **Status:** Accepted
- **Date:** 2026-12-26
- **Context:** Travel information changes and incorrect facts can harm trip planning.
- **Decision:** Store provenance and verification state for factual fields.
- **Consequences:** Admin workflows need review tools; UI must communicate uncertainty.

## ADR-007 — Pin Prisma ORM 7 LTS for AMPPS MySQL 8.0.43

- **Status:** Accepted
- **Date:** 2026-12-26
- **Context:** Local AMPPS ships MySQL 8.0.43. Prisma ORM 8 requires MySQL 8.4+ and blocks commands on MySQL 8.0.
- **Decision:** Keep local AMPPS MySQL 8.0.43 and pin Prisma ORM 7 (`prisma@7`, `@prisma/client@7`), which supports MySQL 8.0 and Node.js 24 and remains in Maintenance LTS until June 2028.
- **Alternatives considered:** Upgrading local MySQL separately to 8.4+ for Prisma 8; deferring ORM selection.
- **Consequences:** Works immediately with existing AMPPS MySQL 8.0.43; revisit Prisma 8 only when moving local/staging/prod MySQL to 8.4+.

## ADR-008 — HTTP-only SameSite cookies with CSRF for web sessions

- **Status:** Accepted
- **Date:** 2026-12-26
- **Context:** Browser clients need strong protection against XSS token theft and CSRF on state-changing routes, while a future Expo mobile app will need a native-friendly token flow.
- **Decision:** Use secure, HTTP-only, SameSite cookies backed by server-side hashed session records plus CSRF protection for browser mutations; keep the auth boundary extensible for a separate token strategy when building the mobile app.
- **Alternatives considered:** JWT bearer tokens stored in browser storage for both web and mobile.
- **Consequences:** Browser session tokens are never exposed to JavaScript; requires CORS credentials and CSRF validation on cookie-authenticated mutations.

## ADR-009 — pnpm workspace without Turborepo initially

- **Status:** Accepted
- **Date:** 2026-12-26
- **Context:** Starting with two apps (`apps/web`, `apps/api`) and two small shared packages (`packages/contracts`, `packages/validation`).
- **Decision:** Use `pnpm` workspaces with root scripts (`pnpm -r`). Add Turborepo only when build caching/task orchestration provides measurable value.
- **Consequences:** Fewer dependencies and simpler local setup while keeping clean monorepo boundaries.

## How to add a decision

```md
## ADR-010 — Decision title

- **Status:** Proposed | Accepted | Superseded
- **Date:** YYYY-MM-DD
- **Context:**
- **Decision:**
- **Alternatives considered:**
- **Consequences:**
- **References:**
```
