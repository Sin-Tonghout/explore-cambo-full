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

## ADR-010 — Password recovery design (token-based, provider-agnostic)

- **Status:** Accepted (design; email transport implementation awaits provider selection)
- **Date:** 2026-12-27
- **Context:** Explore Cambo requires a safe self-service password reset flow for Phase 3 without exposing whether an email address is registered, leaking raw reset tokens, or coupling business logic to a specific email vendor.
- **Decision:**
  - Define an `EmailDeliveryAdapter` interface (`sendPasswordReset({ to, resetUrl, expiresAt, locale })`) with no vendor SDK coupled to auth domain code.
  - Add a `password_reset_tokens` table storing `userId`, `tokenHash` (SHA-256 of 32 random bytes from `crypto.randomBytes`), `expiresAt` (default 30 minutes), `consumedAt`, `requestedIpHash`, and `createdAt`. Never store plaintext tokens or log them.
  - `POST /api/v1/auth/password-reset/request` validates email with Zod, applies IP + per-email rate limiting (`429`), creates/rotates a single active token for existing active users (invalidating prior unconsumed tokens), sends the localized link (`/[locale]/reset-password?token=...`), and **always returns a generic `202` response** with identical message/shape to prevent account enumeration.
  - `POST /api/v1/auth/password-reset/confirm` requires CSRF protection, validates password policy (min 12 chars), verifies token hash + `!consumedAt` + `expiresAt > now()` inside a single database transaction, updates `passwordHash` (`crypto.scrypt`), marks `consumedAt`, **revokes all existing user sessions** (`sessions` table), and writes an `auth.password_reset.completed` audit log entry without sensitive fields.
  - On the web client, send the token in the POST body (never put secrets in server logs), set `Referrer-Policy: no-referrer` on the reset page, and clear the query string after reading the token.
- **Alternatives considered:** Magic-link-only login (adds permanent email dependency to every login); storing plaintext tokens or signed stateless JWT reset links (harder to revoke immediately on reuse or credential change).
- **Consequences:** Ready to implement cleanly as soon as the project owner selects a transactional email provider and sender domain.
- **References:** `docs/SECURITY.md` §2, ADR-008.

## ADR-011 — OpenFreeMap Liberty style for MapLibre dev & initial launch

- **Status:** Accepted
- **Date:** 2026-12-27
- **Context:** Explore Cambo needs interactive MapLibre vector tiles with Cambodia coverage and visible attribution without blocking local development or early launch behind a paid API key.
- **Decision:** Use **OpenFreeMap** (`https://tiles.openfreemap.org/styles/liberty`) as the default `NEXT_PUBLIC_MAP_STYLE_URL`, with explicit attribution (`OpenFreeMap © OpenMapTiles Data from OpenStreetMap`) rendered via MapLibre's `AttributionControl`. Keep the style URL configurable so we can move to a self-hosted OpenMapTiles server or commercial provider later without changing UI code. Road routing remains unconfigured with an honest `unavailable` fallback (**ADR-005**).
- **Alternatives considered:** MapTiler / Stadia Maps (require API keys and quota monitoring upfront); leaving tiles blank permanently.
- **Consequences:** Works immediately with zero API keys; monitor OpenFreeMap uptime/fair-use limits before high-traffic production launch and self-host tiles if SLA guarantees are needed.
- **References:** ADR-005, `apps/web/src/components/map/place-map.tsx`.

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
