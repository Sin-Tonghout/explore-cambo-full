# Architecture

## 1. Architecture goals

- One authoritative API for web and future mobile clients.
- Clear separation between transport, domain logic, and persistence.
- Shared contracts without coupling the UI to database models.
- Secure ownership and role enforcement.
- Support iterative MVP delivery without premature microservices.

## 2. Recommended deployment shape

Start as a **modular monolith**:

- Next.js web application.
- Express API application.
- One MySQL database.
- Optional object storage for media.
- External map tile/style and routing providers.

Do not split into microservices until independent scaling or team ownership provides a measurable reason.

## 3. Monorepo layout

```text
explore-cambo/
├── AGENTS.md
├── README.md
├── Explore-Cambo-Blueprint.md
├── .agents/skills/
├── docs/
├── apps/
│   ├── web/
│   │   ├── src/app/
│   │   ├── src/components/
│   │   ├── src/features/
│   │   ├── src/lib/
│   │   └── public/
│   ├── api/
│   │   ├── prisma/
│   │   └── src/
│   │       ├── config/
│   │       ├── middleware/
│   │       ├── modules/
│   │       ├── shared/
│   │       └── server.ts
│   └── mobile/                 # later phase
├── packages/
│   ├── contracts/
│   ├── validation/
│   ├── translations/
│   ├── config/
│   └── ui/                     # only if genuinely shared
├── pnpm-workspace.yaml
├── turbo.json
└── package.json
```

Do not create empty packages just to match the diagram. Add packages when there is real shared code.

## 4. API module boundaries

- `auth`: registration, login, logout, session lifecycle.
- `users`: profile and account settings.
- `geography`: official administrative hierarchy and imports.
- `places`: place records, translations, categories, hours, costs, images.
- `search`: query parsing and filtering.
- `recommendations`: candidate selection and ranking.
- `trips`: trip, day, activity, member, share-link operations.
- `budgets`: expenses and exchange-rate calculations.
- `routing`: provider adapter and route estimates.
- `community`: reviews, stories, reports, submissions.
- `media`: upload validation and metadata.
- `admin`: privileged operations, moderation, audit logs.

Each module owns its routes, schemas, service, and data access. Avoid circular module dependencies.

## 5. Request flow

```text
HTTP request
  -> request ID / security headers / CORS
  -> body size and rate limits
  -> authentication (where required)
  -> authorization / ownership policy
  -> Zod request validation
  -> route handler
  -> domain service
  -> repository / Prisma
  -> MySQL
  -> response serializer
  -> structured log
```

Routes should be thin. Services enforce business rules. Repositories isolate persistence. Serializers prevent accidental exposure of internal fields.

## 6. Web architecture

Use Next.js App Router. Prefer server components for public, data-heavy pages where appropriate; use client components only for interactive UI such as map controls, filters, and itinerary editing. Keep server-only secrets out of client bundles.

Organize by route and feature:

- `app/[locale]/...`
- `components/ui`
- `features/discovery`
- `features/planner`
- `features/map`
- `features/account`
- `lib/api`
- `lib/i18n`

## 7. Data fetching and cache

- TanStack Query for interactive client-side server state.
- Define cache lifetime by content type and freshness requirement.
- Public destination content can be cached; admin and private trip data require authorization-aware caching.
- Invalidate affected trip queries after edits.
- Do not cache private API responses in shared public caches.

## 8. Map and routing boundaries

MapLibre renders maps; it does not itself provide authoritative map tiles, geocoding, or road routing. Select separate providers and review:

- Usage rights and attribution.
- API keys and domain restrictions.
- Request quotas and pricing.
- Caching and offline-use rules.
- Data freshness and coverage in Cambodia.
- Routing mode and limitations.

Use an adapter interface so the provider can be replaced. Return estimated travel time with source and retrieval timestamp. If unavailable, say so rather than inventing a duration.

## 9. Background jobs

Introduce a queue only when needed for:

- Image processing.
- Bulk geography imports.
- Email notifications.
- Expensive recommendation generation.
- Scheduled content freshness checks.

Jobs must be retry-safe and idempotent where possible.

## 10. Observability

- Structured logs with request/correlation ID.
- Health endpoint for process and dependency status.
- Metrics for request count, latency, failures, queue depth, and database pool.
- Error monitoring with PII and secrets redacted.
- Audit trail for admin changes.

## 11. Key references

- Next.js App Router: https://nextjs.org/docs/app
- Next.js project organization: https://nextjs.org/docs/app/getting-started/project-structure
- Express routing: https://expressjs.com/en/guide/routing.html
- Express error handling: https://expressjs.com/en/5x/guide/error-handling/
- MapLibre GL JS: https://maplibre.org/maplibre-gl-js/docs/
