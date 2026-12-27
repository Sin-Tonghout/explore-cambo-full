# API Contract

> **Implementation status:** All endpoints listed below under **Implemented endpoints (`/api/v1`)** are implemented in `apps/api` and covered by unit/integration tests.

## 1. General conventions

- Base URL: `/api/v1`
- JSON request and response bodies (`UTF-8`).
- ISO 8601 timestamps in UTC unless a field explicitly represents a calendar date (`YYYY-MM-DD`).
- UUID primary keys on public resources; official administrative codes remain strings (`officialCode`).
- Pagination (`page`, `pageSize` max `100`) on collections.
- All path, query, and body inputs validated with shared Zod schemas (`@explore-cambo/validation`).
- Shared TypeScript response/request DTOs live in `@explore-cambo/contracts`.
- `x-request-id` propagated or generated on every request.

## 2. Response envelopes

Success:
```json
{
  "data": {},
  "meta": {
    "requestId": "request-id"
  }
}
```

Paginated collection:
```json
{
  "data": [],
  "meta": {
    "page": 1,
    "pageSize": 20,
    "total": 0,
    "hasMore": false,
    "requestId": "request-id"
  }
}
```

Error (no stack traces, SQL messages, or secrets):
```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "The request could not be processed.",
    "details": [],
    "requestId": "request-id"
  }
}
```

## 3. HTTP status codes

- `200` successful read/update.
- `201` resource created.
- `204` successful deletion/logout with no body.
- `400` malformed JSON or schema validation error.
- `401` missing/invalid/expired/revoked session.
- `403` missing/invalid CSRF token or insufficient role/edit permission.
- `404` resource absent or intentionally concealed (private trips, draft places, pending UGC).
- `409` uniqueness conflict or stale `expectedVersion` optimistic concurrency conflict.
- `422` semantic rule violation (e.g., invalid geography hierarchy, missing source on `verified`, self-demotion from `admin`, media cleared without license/attribution).
- `429` rate limit exceeded.
- `500` unexpected server error.
- `503` degraded dependency (e.g., `/api/v1/health` when DB unreachable).

## 4. Authentication & CSRF (**ADR-008**)

- Browser sessions use `HttpOnly`, `SameSite=Lax` (configurable) cookies (`ec_session`) backed by SHA-256 hashed tokens in MySQL (`sessions`).
- State-changing requests require matching double-submit HMAC-signed CSRF cookie (`ec_csrf`) and `x-csrf-token` header obtained from `GET /api/v1/auth/csrf`.
- Auth, CSRF, and community submission endpoints are rate-limited.

## 5. Implemented endpoints (`/api/v1`)

### Health & Routing
- `GET /health` — process + live MySQL connectivity (`200 ok` / `503 degraded`).
- `POST /routing/estimate` — provider-agnostic routing boundary (returns honest `status: "unavailable"` when no provider is configured).

### Auth & Users
- `GET /auth/csrf` — issues HMAC-signed CSRF cookie & token.
- `POST /auth/register` — CSRF + rate limit; creates `traveler` account & rotated session.
- `POST /auth/login` — CSRF + rate limit; generic `401`, dummy hash check, rotates session.
- `POST /auth/logout` — CSRF; revokes session and clears cookie.
- `GET /users/me` — auth required.
- `PATCH /users/me` — auth + CSRF; strict field allowlist (`displayName`, `username`).
- `GET /users/me/favorites` — auth required; saved places with `verificationStatus`.
- `GET /users/me/reviews` — auth required; user's own reviews (including `pending`).
- `GET /users/me/stories` — auth required; user's own stories (including `pending`).
- `GET /users/me/submissions` — auth required; user's own place submissions.

### Geography (Public)
- `GET /provinces` — active capitals and provinces ordered by string `officialCode`.
- `GET /areas?type=&parentId=&q=&page=&pageSize=` — paginated administrative areas.
- `GET /areas/:areaId` — area detail with parent, children count, and `GeographySource`.
- `GET /areas/:areaId/children` — direct active child administrative areas.

### Places, Discovery & Search (Public)
- `GET /places?q=&areaId=&includeDescendants=&category=&interest=&bbox=&locale=&page=&pageSize=` — only `verified` and `stale` places; `includeDescendants` defaults to `false`.
- `GET /places/:placeId?locale=` — UUID or slug; includes breadcrumbs, explicit translation fallback metadata, `openingHours`, `DECIMAL`-formatted `costs`, and `verifications`.
- `GET /places/:placeId/related?locale=` — related published places.
- `GET /places/:placeId/reviews` — approved reviews only.
- `GET /search/suggestions?q=&locale=` — matching areas and published places.
- `GET /categories` — active categories.
- `GET /interests` — available interests.
- `GET /exchange-rates` — configured exchange rates with `source` and `effectiveDate`.

### Recommendations, Trips, Budgets & Sharing
- `POST /recommendations` — explainable rule-based ranking with reasons and warnings.
- `GET /trips` — auth required; user's owned and shared-member trips.
- `POST /trips` — auth + CSRF; creates blank trip with exact `durationDays`.
- `POST /trips/generate` — auth + CSRF; rule-based draft generation returning warnings.
- `GET /trips/:tripId` — auth required (owner/member; non-members get `404`).
- `PATCH /trips/:tripId` — edit permission + CSRF + `expectedVersion`.
- `DELETE /trips/:tripId` — owner only + CSRF.
- `POST /trips/:tripId/days` — edit permission + CSRF + `expectedVersion`.
- `POST /trips/:tripId/activities` — edit permission + CSRF + `expectedVersion`.
- `PATCH /trips/:tripId/activities/:activityId` — edit permission + CSRF + `expectedVersion` (sets `isUserEdited: true`).
- `DELETE /trips/:tripId/activities/:activityId?expectedVersion=` — edit permission + CSRF.
- `POST /trips/:tripId/reorder` — edit permission + CSRF + `expectedVersion`.
- `POST /trips/:tripId/recalculate` — auth required; currency-separated totals + route estimates.
- `POST /trips/:tripId/days/:dayId/regenerate` — edit permission + CSRF + `expectedVersion`; preserves `isLocked` and `isUserEdited` unless `overrideProtected: true`.
- `POST /trips/:tripId/duplicate` — view permission + CSRF; deep-copies trip + expenses as private draft.
- `GET /trips/:tripId/budget?travelerCount=&exchangeRateId=` — auth required; integer-cent breakdowns.
- `POST /trips/:tripId/expenses` — edit permission + CSRF.
- `PATCH /trips/:tripId/expenses/:expenseId` — edit permission + CSRF.
- `DELETE /trips/:tripId/expenses/:expenseId` — edit permission + CSRF.
- `GET /trips/:tripId/share-links` — edit permission; never returns raw token.
- `POST /trips/:tripId/share-links` — edit permission + CSRF; returns raw token **once** (DB stores SHA-256 hash).
- `DELETE /trips/:tripId/share-links/:shareId` — edit permission + CSRF; revokes link immediately.
- `GET /shared-trips/:token` — public read-only view for active, unexpired, non-revoked links.

### Community (Public approved / Auth submit)
- `POST /places/:placeId/favorite` — auth + CSRF.
- `DELETE /places/:placeId/favorite` — auth + CSRF.
- `POST /places/:placeId/reviews` — auth + rate limit + CSRF; starts `pending`.
- `GET /stories?locale=&page=&pageSize=` — approved stories only.
- `GET /stories/:slugOrId` — approved story detail only.
- `POST /stories` — auth + rate limit + CSRF; starts `pending`.
- `POST /submissions` — auth + rate limit + CSRF; starts `pending`.
- `POST /reports` — auth + rate limit + CSRF; starts `open`.

### Admin & Moderation (`/api/v1/admin/*`, auth required; CSRF on mutations)
- **Moderator + Admin:**
  - `GET /admin/overview`
  - `GET /admin/places`, `GET /admin/places/:placeId`, `POST /admin/places`, `PATCH /admin/places/:placeId` (provenance gate before `verified`)
  - `GET /admin/sources`, `POST /admin/sources`, `POST /admin/verifications`
  - `GET /admin/moderation/reviews`, `POST /admin/moderation/reviews/:reviewId`
  - `GET /admin/moderation/stories`, `POST /admin/moderation/stories/:storyId`
  - `GET /admin/moderation/submissions`, `POST /admin/moderation/submissions/:submissionId`
  - `GET /admin/moderation/reports`, `POST /admin/moderation/reports/:reportId`
  - `GET /admin/moderation/logs`
  - `GET /admin/media`, `PATCH /admin/media/:mediaId` (`cleared` requires both `license` and `attribution`)
- **Admin only:**
  - `POST /admin/geography/import` (supports `dryRun: true`)
  - `POST /admin/categories`, `POST /admin/interests`
  - `POST /admin/exchange-rates`
  - `GET /admin/users`, `POST /admin/users/:userId/roles`, `DELETE /admin/users/:userId/roles/:roleCode` (prevents self-demotion & removing last admin)
  - `GET /admin/audit-logs`

## 6. Note on OpenAPI

Generating a formal OpenAPI 3.1 document from the Zod schemas is tracked as a future enhancement once external map/routing/password-recovery endpoints are finalized.
