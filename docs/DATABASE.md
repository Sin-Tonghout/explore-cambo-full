# Database Design

## 1. Database principles

- MySQL is the planned relational database.
- Use InnoDB, foreign keys, explicit indexes, and migrations.
- Store administrative codes as strings to preserve leading zeroes.
- Use UTC for timestamps.
- Use `DECIMAL` for money, never floating-point types.
- Store currency codes with monetary amounts.
- Use soft deletion only where retention/audit requirements justify it.
- Keep translations and source metadata explicit.
- Do not store derived totals as the only source of truth.

## 2. Geography model

Prefer a generic `administrative_areas` table over assuming one fixed hierarchy.

Suggested fields:

- `id` (internal primary key)
- `official_code` (unique string)
- `name_en`
- `name_km`
- `area_type` (`capital`, `province`, `municipality`, `district`, `khan`, `commune`, `sangkat`, `village`, as applicable)
- `parent_id` (nullable self-reference)
- `source_id`
- `effective_from`, `effective_to`
- `is_active`
- timestamps

This accommodates different administrative types and future revisions. Validate parent-child rules against the official dataset before import. Keep source snapshots/version metadata in `geography_sources`.

## 3. Main tables

### Accounts and authorization

- `users`: id, email/username, password_hash, display_name, status, timestamps.
- `roles`: id, code, label.
- `user_roles`: user_id, role_id, assigned_by, assigned_at.
- `sessions`: id, user_id, token_hash, expires_at, revoked_at, metadata.

### Places

- `places`: id, slug, area_id, latitude, longitude, status, created_by, timestamps.
- `place_translations`: place_id, locale, name, short_description, description, history, accessibility_notes.
- `categories`: id, slug, parent_id, active.
- `place_categories`: place_id, category_id.
- `place_images`: id, place_id, media_id, alt_en, alt_km, sort_order, rights_status.
- `opening_hours`: id, place_id, weekday, opens_at, closes_at, is_closed, valid_from, valid_to, source_id.
- `place_costs`: id, place_id, cost_type, amount DECIMAL, currency, is_estimate, notes, source_id.
- `interests`: id, slug.
- `place_interests`: place_id, interest_id.

### Provenance

- `sources`: id, publisher, title, source_url, source_type, accessed_at.
- `verification_records`: id, entity_type, entity_id, source_id, verified_at, verified_by, status, notes.
- Keep source and verification data queryable; avoid a single free-text “source” field.

### Trips

- `trips`: id, owner_id, title, start_date, timezone, status, visibility, version, created_at, updated_at.
- `trip_members`: trip_id, user_id, permission (`view`, `edit`), invited_by.
- `trip_destinations`: trip_id, area_id, sort_order.
- `trip_days`: id, trip_id, day_number, date, notes.
- `trip_activities`: id, day_id, place_id nullable, title_snapshot, sort_order, start_at, end_at, duration_minutes, notes, is_locked, is_user_edited, estimated_cost DECIMAL, currency, version.
- `trip_expenses`: id, trip_id, day_id nullable, activity_id nullable, category, description, amount DECIMAL, currency, payer_user_id nullable, split_type, status (`estimated`, `actual`).
- `trip_share_links`: id, trip_id, token_hash, permission, expires_at, revoked_at.

Snapshot title/location fields where needed so a saved trip remains understandable if a place is renamed or unpublished.

### Community and operations

- `favorites`
- `reviews`
- `stories`
- `place_submissions`
- `reports`
- `media`
- `moderation_logs`
- `audit_logs`
- `exchange_rates`
- `settings`

## 4. Constraints and indexes

- Unique: user email (normalized), username (normalized), area official code per source/version, place slug, translation `(place_id, locale)`, favorite `(user_id, place_id)`.
- Index all foreign keys.
- Places: index `(area_id, status)`, `(status, created_at)`, and spatial/coordinate strategy chosen for actual MySQL version.
- Trips: index `(owner_id, updated_at)`, membership `(user_id, trip_id)`.
- Activities: index `(day_id, sort_order)`.
- Search: begin with indexed normalized names and MySQL full-text where language behavior is acceptable; evaluate external search only when required.
- Add unique and check constraints where supported by the selected MySQL version.

## 5. Geographic queries

For the initial release:

1. Filter by administrative area and descendants using the validated hierarchy.
2. Use bounding boxes for map viewport queries.
3. Apply distance calculations to the narrowed candidate set.
4. Validate coordinates and coordinate order.
5. Evaluate spatial indexes only after confirming MySQL version and query plans.

Do not assume a district-only filter covers all relevant administrative types.

### Verified official dataset import: `MEF-MLMUPC-2025-v1` (2026-12-27)

- **Source:** *Cambodia Geographical List 2025* (`pd_68e370856a965e00074a5e7b`), constructed by MLMUPC with MoI approval and published on DataEF / Ministry of Economy and Finance (`https://data.mef.gov.kh/api/v1/public-datasets/pd_68e370856a965e00074a5e7b`).
- **Imported locally:** **1,896 areas** — 1 capital (`"12"` Phnom Penh), 24 provinces (`"01"`–`"25"` excluding `"12"`), 14 khans, 196 districts, and 1,661 communes/sangkats. Leading zeroes are preserved as strings. Re-running `--dry-run` reports `createdCount: 0, updatedCount: 1896`.
- **Source data audit findings (why villages and `municipality` subtype were deferred):**
  1. `village_code` has **54 duplicate codes** and **43 commune-prefix mismatches** in the raw upstream CSV (e.g., commune `021405` listing `02140401`–`02140410`). Villages are intentionally excluded until upstream corrects the codes or MLMUPC confirms replacements.
  2. Neither `pd_68e370856a965e00074a5e7b` nor the companion District List (`pd_66a8603800604c000123e145`) exposes an explicit `municipality` (`ក្រុង`) type flag, so non-capital level-2 units are imported honestly as `district` rather than guessing `municipality` from names.
  3. 1 district (`1212`: `Preaek Pnov` vs `Praek Pnov`) and 11 communes have minor English spelling variants across rows; Khmer names are consistent. The converter selects the most frequent English spelling deterministically.
- **License note:** DataEF marks this as official government master data, without a machine-readable SPDX license tag in the JSON metadata — confirm formal redistribution terms before public commercial launch.

## 6. Itinerary concurrency

- Increment `trips.version` on successful mutation.
- Require client `expectedVersion` or an ETag/If-Match equivalent for conflicting edits.
- Use a transaction for reorder, move, and multi-activity updates.
- Regeneration must preserve locked activities and user-edited activities unless the user explicitly chooses otherwise.
- Return a conflict response with current version when the submitted version is stale.

## 7. Money and exchange rates

- Store amount as `DECIMAL(12,2)` or precision appropriate to the domain.
- Store `currency` as ISO-like code (`USD`, `KHR`).
- Store rate direction explicitly, e.g. `KHR per USD`.
- Store source, effective date, and retrieval date.
- Use integer minor units only if the currency precision rules are modeled carefully.
- Never silently replace historical rates or recalculate actual expenses without user consent.

## 8. Migration workflow

1. Edit schema.
2. Generate migration.
3. Review SQL.
4. Apply locally.
5. Seed only deterministic development fixtures.
6. Test migration from an empty database and from previous schema.
7. Back up before production migration.
8. Record rollback/recovery approach.

## 9. ORM note

Prisma supports MySQL, but its major-version configuration and support status can change. Verify the chosen Prisma version against the current official MySQL connector docs before setup:

- https://www.prisma.io/docs/orm/v7/core-concepts/supported-databases/mysql
- https://www.prisma.io/docs/orm/supported-versions
