# Project Scope and Requirements

## 1. Purpose

Define what Explore Cambo is expected to do, who it serves, and what is in or out of the initial release.

## 2. Users

- **Visitor:** browses public destination content without an account.
- **Traveler:** saves favorites, creates trips, writes reviews/stories, and submits corrections.
- **Moderator:** reviews user submissions and community content.
- **Administrator:** manages platform configuration, geography, content, accounts, moderation, and audit records.

Roles are additive only if explicitly designed. Authorization must be checked server-side.

## 3. MVP scope

### Must have

- Khmer/English UI and content model.
- Homepage and discovery pages.
- Administrative geography import with official codes and types.
- Place directory, place detail, search/filter.
- Map display with provider attribution.
- Account registration/login and profile.
- Favorites.
- Trip creation and manual itinerary editing.
- Basic rule-based itinerary suggestions.
- USD/KHR budget estimates with clearly labeled rate.
- Admin place/content management.
- Source and verification metadata.
- Responsive layout and accessibility baseline.

### Should have

- Reviews and stories.
- Shareable read-only trip links with revocation.
- Route and travel-time integration.
- Place submission workflow.
- Analytics and moderation dashboard.

### Later

- Native mobile app.
- Collaborative trip editing.
- Advanced recommendation ranking.
- Offline saved trips and maps, subject to licensing.
- AI-assisted content or planning, only after quality, privacy, cost, and safety review.

## 4. Out of scope for MVP

- Booking or payment processing.
- Guaranteeing real-time business hours or availability.
- Guaranteed navigation or emergency routing.
- Unverified crowd-sourced facts shown as official.
- Full offline map tile distribution without explicit provider rights.
- AI-generated historical or cultural claims without editorial verification.

## 5. Functional requirements

### Discovery

- Browse by administrative area and category.
- Search by name, category, area, and interest.
- Filter by supported attributes.
- View place facts, map location, photos, source, and verification state.
- Show explicit empty, loading, stale, and error states.

### Planner

- Configure trip length, areas, budget, interests, pace, transport, and start point.
- Generate suggestions with explanations and warnings.
- Edit all generated activities.
- Preserve locked and user-edited activities.
- Save, duplicate, and delete own trips.
- Share trips only through revocable, unguessable links.

### Budget

- Record expense amount, currency, category, payer/shared status, and estimate/actual state.
- Calculate daily and trip totals.
- Record exchange rate source and effective date.
- Recalculate without changing original currency amounts.

### Community

- Submit reviews, stories, and place corrections.
- Report inappropriate or inaccurate content.
- Keep submissions pending until moderation rules permit publication.

### Administration

- Manage users, roles, geography, places, translations, media, and moderation.
- Maintain audit logs for privileged actions.
- Preview content before publishing.

## 6. Non-functional requirements

- Security: least privilege, input validation, secure sessions, rate limiting, backup/restore.
- Accessibility: target WCAG 2.2 AA for web.
- Performance: optimize image payloads, cache public reads, paginate lists, and avoid unnecessary client JavaScript.
- Reliability: transactions for multi-record trip updates and controlled migrations.
- Maintainability: TypeScript strict mode, modular domains, tests, and documented API contracts.
- Localization: no UI copy hardcoded in components; test Khmer font and line wrapping.
- Observability: structured logs, health checks, and error monitoring without secrets.

## 7. Success measures

Track product quality rather than vanity metrics:

- Search-to-place-detail engagement.
- Planner start-to-save completion rate.
- Percentage of itinerary activities with reliable hours/cost data.
- Content freshness and moderation turnaround.
- Error rate and API latency.
- Accessibility defects and unresolved security findings.
- Khmer/English content coverage.

Define numerical targets after baseline instrumentation and user testing.
