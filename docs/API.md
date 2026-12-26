# API Contract

## 1. General conventions

- Base URL: `/api/v1`
- JSON request and response bodies.
- UTF-8.
- ISO 8601 timestamps in UTC unless a field explicitly represents a local wall-clock time.
- Stable public IDs; do not expose sequential database IDs where they create enumeration risk.
- Pagination for collections.
- Validate all request parameters and bodies with Zod.
- Document each endpoint's authentication, authorization, validation, and rate-limit policy.

## 2. Response conventions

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

Error:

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

Do not return stack traces, SQL messages, secrets, or internal implementation details.

## 3. HTTP status use

- `200` successful read/update.
- `201` resource created.
- `202` accepted asynchronous job.
- `204` successful deletion with no body.
- `400` malformed request.
- `401` missing/invalid authentication.
- `403` authenticated but not authorized.
- `404` resource absent or intentionally concealed.
- `409` uniqueness or version conflict.
- `422` semantically invalid input.
- `429` rate limit.
- `500` unexpected server error.

## 4. Initial endpoint inventory

### Geography

- `GET /provinces`
- `GET /areas/:areaId/children`
- `GET /areas/:areaId`
- `GET /areas?type=&parentId=&q=`

The API may expose friendly `/provinces` routes while using a generic administrative-area model internally.

### Places and discovery

- `GET /places?q=&areaId=&category=&interest=&page=&pageSize=`
- `GET /places/:placeId`
- `GET /places/:placeId/related`
- `GET /search/suggestions?q=`

Filters must be validated and scoped. Return freshness and provenance fields suitable for UI display.

### Recommendations

- `POST /recommendations`
- Request includes area IDs, dates/duration, party size, interests, pace, transport, budget, and starting point.
- Response includes ranked candidates, reasons, missing-data warnings, and estimates.
- Never represent a score as objective truth; document ranking factors.

### Trips

- `POST /trips`
- `POST /trips/generate`
- `GET /trips`
- `GET /trips/:tripId`
- `PATCH /trips/:tripId`
- `DELETE /trips/:tripId`
- `POST /trips/:tripId/days`
- `POST /trips/:tripId/activities`
- `PATCH /trips/:tripId/activities/:activityId`
- `DELETE /trips/:tripId/activities/:activityId`
- `POST /trips/:tripId/reorder`
- `POST /trips/:tripId/recalculate`
- `POST /trips/:tripId/days/:dayId/regenerate`
- `POST /trips/:tripId/share-links`
- `DELETE /trips/:tripId/share-links/:shareId`

Mutations require ownership or edit membership. Use optimistic concurrency via `expectedVersion` or HTTP conditional requests.

### Budget

- `GET /trips/:tripId/budget`
- `POST /trips/:tripId/expenses`
- `PATCH /trips/:tripId/expenses/:expenseId`
- `DELETE /trips/:tripId/expenses/:expenseId`
- `GET /exchange-rates`

### Account and community

- `POST /auth/register`
- `POST /auth/login`
- `POST /auth/logout`
- `GET /users/me`
- `PATCH /users/me`
- `GET /users/me/favorites`
- `POST /places/:placeId/favorite`
- `DELETE /places/:placeId/favorite`
- Reviews, stories, reports, and submissions to be specified with moderation states.

### Admin

- Admin endpoints for areas, places, translations, media, users, moderation, settings, and audit records.
- Every admin route requires a server-side permission check and audit event.

## 5. Authentication

Prefer secure, HTTP-only, same-site cookies for browser sessions. Define CSRF protections for cookie-authenticated state-changing requests. Native clients may use a separate secure token strategy. Never store raw session tokens in the database; store a hash or equivalent revocable identifier.

Login and registration must be rate-limited. Use generic responses where needed to reduce account enumeration.

## 6. Pagination and sorting

Use either page/pageSize for simple small datasets or cursor pagination for large/rapidly changing collections. Set maximum page sizes. Whitelist sortable fields; never interpolate user-provided SQL order expressions.

## 7. Validation

- Validate path params, query params, and JSON bodies.
- Reject unknown fields for sensitive mutations where appropriate.
- Normalize email and usernames consistently.
- Validate coordinates, dates, currency, ranges, and enum values.
- Enforce area/parent relationships in the domain layer, not only the UI.

## 8. Idempotency and concurrency

- Support idempotency keys for operations where client retries could duplicate effects.
- Use a trip version / ETag on itinerary mutations.
- Reorder requests must include the intended complete ordering and expected version.
- Regeneration must identify protected activities and return a preview or explicit conflict if preservation is impossible.

## 9. API documentation

Generate and maintain OpenAPI documentation once the route contracts stabilize. Tests must verify that implementation and schemas agree.
