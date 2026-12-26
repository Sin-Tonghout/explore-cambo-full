# Explore Cambo — Master Blueprint

**Version:** 1.2  
**Status:** Planning / documentation baseline  
**Product scope:** Web first; mobile after API stabilization  
**Languages:** Khmer (km) and English (en)

## 1. Vision

Explore Cambo is a premium, trustworthy Khmer/English tourism platform for discovering Cambodia, planning trips, and sharing travel experiences.

The platform should help domestic and international travelers:

- Discover destinations, attractions, nature, culture, food, accommodation, and local experiences.
- Explore Cambodia through a reliable geographic hierarchy and interactive maps.
- Build realistic, editable day-by-day itineraries.
- Estimate and manage trip costs in USD and KHR.
- Save, duplicate, and share trips.
- Contribute stories, reviews, and place suggestions under clear moderation rules.

**Product promise:** useful travel planning grounded in transparent information, not invented certainty.

## 2. Product principles

1. **Trust over volume:** source factual claims and display verification status.
2. **Khmer and English equally:** bilingual support is a core requirement, not a later translation pass.
3. **Geographic correctness:** administrative boundaries and types must be modeled accurately.
4. **Editable automation:** generated itineraries are suggestions; user edits take precedence.
5. **Honest uncertainty:** unknown hours, costs, routes, and accessibility must remain unknown or clearly estimated.
6. **Mobile-aware web:** responsive web first, native mobile later.
7. **Inclusive design:** target WCAG 2.2 AA for web.
8. **Responsible tourism:** represent local communities respectfully and avoid unsupported claims.

## 3. Brand and design direction

### Brand positioning

Premium Cambodian travel, cinematic editorial storytelling, warm and contemporary.

### Color palette

- Forest primary: `#173D35`
- Sandstone accent: `#C99B62`
- Ivory background: `#F7F3EB`
- Charcoal text: `#202824`
- Secondary text: `#66736D`
- White surface: `#FFFFFF`
- Dark background: `#101C19`
- Dark surface: `#1B2B26`

Validate every text, icon, border, focus, hover, and disabled combination. Do not use sandstone for small text on ivory unless contrast is verified. See `docs/DESIGN.md`.

### Typography

- Inter for English UI/body.
- Playfair Display or another suitable editorial serif for selected English display headings.
- Noto Sans Khmer for Khmer text and headings.
- Test glyph coverage, line-height, fallback behavior, and mixed-language layouts.

### Visual language

- Cinematic photography with documented usage rights.
- Editorial destination cards and clear content hierarchy.
- Generous whitespace and readable type.
- Solid colors; no decorative gradients by default.
- Lucide icons, not emoji.
- Custom wordmark and original simple temple/landscape mark; SVG and favicon.
- Motion is subtle, purposeful, and never blocks content.

### UX quality standard (mandatory)

Explore Cambo must be a premium travel companion that is effortless for first-time visitors, not merely a visually impressive travel directory. Each screen must have one clear purpose and primary action, plain-language navigation, progressive disclosure, visible feedback, and a useful recovery path. The experience must remain readable and usable on mobile, in Khmer and English, on slow connections, and with keyboard or assistive technology.

Design complete journeys for destination discovery, map/list exploration, place verification, trip creation/editing/saving, budget understanding, and community contribution. Preserve search/filter context and unsaved edits. Clearly distinguish verified facts, estimates, stale data, unknown values, and user submissions. Never invent hours, prices, route times, or accessibility details. Use authentic rights-cleared Cambodian photography and make the interface feel warm, contemporary, adventurous, and distinctly local.

The design definition of done is in `docs/DESIGN.md` and is mandatory for every public, traveler, and admin screen. A static screenshot is not sufficient: loading, empty, error, success, disabled, offline, and unsaved-change states must also be designed and tested.

## 4. Technology direction

| Layer        | Planned choice                          | Notes                                                |
| ------------ | --------------------------------------- | ---------------------------------------------------- |
| Web          | Next.js App Router + React + TypeScript | Server/client boundaries deliberate                  |
| Styling      | Tailwind CSS + shadcn/ui                | Customize components to brand                        |
| Icons        | Lucide                                  | Consistent stroke weight                             |
| Motion       | GSAP + CSS                              | Use GSAP selectively                                 |
| API          | Express + Node.js + TypeScript          | Versioned REST API                                   |
| Validation   | Zod                                     | Shared schemas where appropriate                     |
| Database     | MySQL                                   | AMPPS local development                              |
| ORM          | Prisma                                  | Confirm version and MySQL compatibility before setup |
| Client state | TanStack Query                          | Server-state cache                                   |
| Localization | i18next                                 | Translation keys, not hardcoded UI text              |
| Maps         | MapLibre                                | Tile provider and routing are separate services      |
| Mobile       | React Native + Expo                     | Start after web/API stabilization                    |
| Workspace    | pnpm + Turborepo                        | Adopt if shared packages are beneficial              |

Pin mutually compatible versions when implementation begins. Avoid treating this planning document as a version lockfile.

## 5. Geography and coverage

The product aims to cover the capital and all provinces, with administrative subdivisions and destination records.

Do not assume every province has the same hierarchy:

- Phnom Penh uses khans and sangkats.
- Provincial areas include municipalities, districts, communes, and sangkats depending on the official structure.
- Administrative type must be explicit in data and UI.
- Official codes must be stored as strings to preserve leading zeroes.
- Keep source publication/version and effective date for every imported boundary/list.

Use the latest approved official dataset available at import time. The 2025 Cambodia Geographical List is described by the MEF data portal as an official hierarchy with Khmer/English names and unique administrative codes. Validate the actual downloadable dataset before importing. Reference: https://data.mef.gov.kh/datasets/pd_68e370856a965e00074a5e7b

## 6. Core features

### 6.1 Discovery

- Homepage and Cambodia overview.
- Province/capital, district/khan/municipality, commune/sangkat, and place pages.
- Place details: description, categories, photos, history, hours, costs, coordinates, facilities, accessibility notes, and source/verification details.
- Search and filters.
- Map and nearby cafés, restaurants, hotels, and services.
- Curated hidden gems and editorial collections.
- Unknown or stale information is clearly labeled.

### 6.2 Smart trip planner

Inputs:

- One or more provinces/cities/districts.
- Trip duration and optional start date.
- Traveler count.
- Total or per-person budget.
- Interests.
- Pace (relaxed, balanced, packed).
- Transport preference.
- Starting point.
- Optional accommodation/base location.

Generation:

- Begin with a deterministic, explainable rule-based engine.
- Rank candidates by interest match, geography, budget, opening-hour confidence, and verification status.
- Add travel buffers, meals, and rest.
- Do not promise exact travel time when routing data is unavailable.
- Return warnings for unknown hours, missing costs, closures, or long travel legs.

Editing:

- Change activity time and duration.
- Reorder activities.
- Move activities between days.
- Add, remove, replace, and lock activities.
- Add days, notes, and custom stops.
- Regenerate one day without overwriting locked or manually edited activities.
- Save, duplicate, and share trips.
- Recalculate route and budget after edits.
- Use optimistic concurrency/version checks to avoid lost updates.

### 6.3 Budget

- USD and KHR.
- Configurable exchange-rate record with source and effective date.
- Per-person and shared expenses.
- Accommodation rooms/nights, tickets, meals, and transport.
- Daily total, per-person total, and remaining budget.
- User overrides and explicit estimated/actual status.
- Never silently change a user's manually entered cost.

Initial 4,000 KHR/USD is an illustrative planning default only, not a live rate. Make it configurable and label its source/date.

### 6.4 Community

- Accounts and profiles.
- Favorites.
- Reviews and ratings.
- Travel stories.
- Place submissions and corrections.
- Shareable itineraries.
- Reporting, moderation, and takedown process.

### 6.5 Administration

- Dashboard and operational overview.
- Geography and place management.
- Translation and media management.
- User and role management.
- Review/story/submission moderation.
- Audit logs.
- Publish only approved content.

Roles: traveler, moderator, admin. Use server-side permissions; hide/show UI is not authorization.

### 6.6 Mobile (later)

After web and API stabilize:

- Expo app.
- Discovery, search, map, trip editor, saved trips, favorites.
- Khmer/English.
- Shared API contracts and validation where practical.
- Native navigation, map sheets, and reduced-motion-aware transitions.

## 7. Architecture

```text
Next.js Web ───────┐
                   ├── Versioned Express REST API
Expo Mobile ──────┘          │
                             ├── Auth / Users
                             ├── Geography / Places
                             ├── Search / Recommendations
                             ├── Trips / Budgets / Routing
                             ├── Community / Media
                             └── Admin / Moderation
                                      │
                                  Domain layer
                                      │
                               Data access / Prisma
                                      │
                                    MySQL
```

Keep business logic in domain services, not route handlers. Keep secrets server-side. Validate all inputs, enforce ownership and roles, rate-limit sensitive routes, use secure authentication, and back up the database.

## 8. Data model overview

Core entities:

- `users`, `roles`, `user_roles`, `sessions`
- `geography_sources`, `administrative_areas`
- `places`, `place_translations`, `categories`, `place_categories`
- `place_images`, `opening_hours`, `place_costs`, `interests`, `place_interests`
- `trips`, `trip_destinations`, `trip_days`, `trip_activities`, `trip_expenses`, `trip_members`
- `favorites`, `reviews`, `stories`, `place_submissions`
- `media`, `moderation_logs`, `audit_logs`, `settings`, `exchange_rates`

Use normalized relational tables, explicit foreign keys, indexes, unique constraints, and migrations. See `docs/DATABASE.md`.

## 9. API direction

Base path: `/api/v1`

Initial resources:

- `GET /provinces`
- `GET /provinces/:id/districts`
- `GET /places`
- `GET /places/:id`
- `POST /recommendations`
- `POST /trips/generate`
- `POST /trips`
- `GET /trips/:id`
- `PATCH /trips/:id`
- `POST /trips/:id/activities`
- `PATCH /trips/:id/activities/:activityId`
- `DELETE /trips/:id/activities/:activityId`
- `POST /trips/:id/reorder`
- `POST /trips/:id/recalculate`
- `POST /trips/:id/days/:dayId/regenerate`

Specify pagination, validation errors, authorization, idempotency where appropriate, and concurrency behavior before implementation. Full outline: `docs/API.md`.

## 10. Main pages

### Public

- Home
- Explore
- Cambodia overview
- Province/capital detail
- Administrative-area detail
- Place detail
- Map
- Search results
- Trip planner
- Stories
- About

### Account

- Profile
- Saved trips
- Itinerary timeline editor
- Favorites
- Reviews
- Stories
- Account/security settings

### Admin

- Dashboard
- Geography
- Places
- Content and translations
- Media
- Users and roles
- Moderation
- Analytics
- Audit logs

Planner desktop: timeline and synchronized map. Mobile web: day tabs and map bottom sheet. Reordering must have accessible keyboard controls, not drag-only interaction.

## 11. Content rules

- Khmer and English fields with explicit fallback behavior.
- Store source, publisher, source URL, verification date, reviewer, and confidence/status.
- Store price currency and whether price is estimated or verified.
- Store image rights/license, creator, attribution, and source.
- Never invent hours, costs, history, safety, transport, or accessibility information.
- Moderate user submissions before public display.
- See `docs/CONTENT_GUIDE.md`.

## 12. Quality and acceptance criteria

- Geography filters remain within selected area unless expansion is explicitly requested.
- A three-day input creates exactly three editable days.
- Locked activities survive regeneration.
- Manual edits are not silently overwritten.
- Known opening hours and travel buffers are respected.
- Missing data is labeled unknown.
- Budget updates correctly with traveler count, shared costs, and edits.
- Private trips cannot be read or edited by unauthorized users.
- Web and mobile use the same saved trip data.
- Khmer/English, responsive layouts, keyboard controls, reduced motion, and error states work.
- Migrations, backups, authorization, API contracts, and end-to-end journeys are tested.

## 13. Roadmap

See `docs/TODO.md`. High-level order:

1. Confirm product decisions and documentation.
2. Workspace, database, migrations, and API foundation.
3. Authentication and roles.
4. Geography and place content.
5. Bilingual web discovery.
6. Search and maps.
7. Recommendations and itinerary generation.
8. Trip editor, routing, and budgets.
9. Community.
10. Admin and moderation.
11. Mobile.
12. Hardening, accessibility, performance, and E2E.
13. Deployment and release.

## 14. Status

This is a planning document, not implemented application code. Brand and stack choices are proposed until validated. Complete Phase 0/1 and test each phase before marking it done.
