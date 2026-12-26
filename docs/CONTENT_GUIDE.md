# Content and Research Guide

## 1. Purpose

Keep Explore Cambo useful, culturally respectful, accurate, and transparent about uncertainty.

## 2. Source hierarchy

Prefer:

1. Cambodian government ministries and official datasets.
2. Provincial/municipal authorities and official tourism offices.
3. UNESCO and recognized conservation/scientific bodies for relevant heritage/nature facts.
4. Established institutions and operators for their own services.
5. Reputable editorial sources for context.
6. Community submissions as leads requiring review, not automatic truth.

Wikipedia and social media can help discover leads but should not be the sole authority for high-impact factual claims.

## 3. Cambodia geography

- Import the latest approved official administrative list.
- Preserve official area codes exactly as strings.
- Store Khmer and English names from authoritative data.
- Store area type and parent-child relation.
- Keep source publication date, effective date, and import timestamp.
- Do not assume old counts remain valid after administrative changes.
- Review boundary licensing and coordinate reference systems.

Research starting points:

- Cambodia Geographical List 2025 (MEF data portal): https://data.mef.gov.kh/datasets/pd_68e370856a965e00074a5e7b
- 2025 Inter-Ministerial Prakas on geographical area codes: https://data.mef.gov.kh/datasets/pd_69d4f3d075bdc100087f426d
- Official Tourism Handbook (MEF data portal / Ministry of Tourism): https://data.mef.gov.kh/datasets/pd_6a55e140e5154a0007a32e65

Verify downloadable data, license, schema, and latest amendments before use.

## 4. Place record checklist

For every public place, collect:

- Canonical name in Khmer and English.
- Alternate names and transliterations, if sourced.
- Place type and categories.
- Administrative area.
- Coordinates and coordinate source.
- Description and historical/cultural claims with citations.
- Opening hours, including exceptions and seasonal schedule.
- Costs, currency, and whether price is estimated or confirmed.
- Contact/official website where available.
- Facilities and accessibility notes only when verified.
- Photos, creator, rights/license, attribution, and alt text.
- Source URLs, publisher, date accessed, verification date, reviewer.
- Status: draft, pending review, verified, stale, rejected, archived.

## 5. Verification labels

Use explicit labels:

- **Verified:** supported by a reliable source and checked within the freshness window.
- **Community reported:** submitted by a user and not yet independently verified.
- **Estimated:** derived from a stated method or provider, not a confirmed fact.
- **Unknown:** no reliable information available.
- **Stale:** once verified, but beyond the configured review interval or known to have changed.

Never display stale information as current fact.

## 6. Freshness policy

Set review intervals by field:

- Opening hours and prices: short interval; verify before trips when possible.
- Contact details and operational status: periodic review.
- Administrative boundaries: update when official dataset changes.
- Historical and cultural descriptions: review when new authoritative sources or corrections appear.
- Photos: review rights and availability continuously.

Store `verified_at`; do not rely on `updated_at` as proof of factual verification.

## 7. Khmer/English editorial rules

- Do not machine-translate and publish without human review.
- Preserve official Khmer names.
- Use consistent English transliteration and aliases.
- Keep language-specific content fields separate.
- Fallback behavior must be explicit and visible when content is unavailable.
- Avoid mixing scripts in ways that make names hard to read.
- Review Khmer line breaks, punctuation, and font rendering.

## 8. Responsible storytelling

- Respect local communities, sacred places, and cultural protocols.
- Avoid sensationalism and unsupported claims.
- Do not reveal sensitive ecological locations where disclosure could cause harm.
- Obtain permission for identifiable people and private property photography where required.
- Provide a correction/reporting mechanism.
- Make sponsored or promotional content clearly identifiable.

## 9. Image and media rights

Record creator, original source, license/permission, attribution text, allowed uses, and expiration/withdrawal conditions. Do not scrape images and assume they are free to reuse. Store alt text in Khmer and English where practical.
