# Agent Instructions — Explore Cambo

You are contributing to **Explore Cambo**, a bilingual Cambodia travel discovery and itinerary platform.

## 1. Read before changing code

Before implementing a feature:

1. Read `Explore-Cambo-Blueprint.md`.
2. Read `docs/PROJECT.md`, `docs/ARCHITECTURE.md`, `docs/PROGRESS.md`, and `docs/TODO.md`.
3. Read the relevant domain document (`DATABASE.md`, `API.md`, `DESIGN.md`, `CONTENT_GUIDE.md`, `TESTING.md`, or `SECURITY.md`).
4. Read the applicable skill in `.agents/skills/`.
5. Inspect the existing implementation before proposing structural changes.

Do not assume a feature exists because it is described here. The repository starts as a plan; mark implementation status honestly.

## 2. Product principles

- Build web first. Stabilize and version the API before beginning the mobile app.
- Support Khmer and English from the beginning.
- Treat Cambodia's administrative geography as structured, versioned reference data.
- Prefer trustworthy, sourced, recently verified destination information over volume.
- Never invent opening hours, prices, travel times, accessibility claims, historical facts, or image rights.
- Clearly distinguish verified facts, estimates, unknown values, and user-generated content.
- Do not silently overwrite a traveler's manual itinerary edits.
- Keep the experience responsive, accessible, fast, and usable on low-bandwidth connections.

## 3. Engineering rules

- TypeScript strict mode for application code.
- Validate all external input at system boundaries with shared Zod schemas.
- Keep business rules out of route handlers and UI components.
- Use explicit domain services and repository/data-access boundaries.
- Use database migrations; never rely on an undocumented manual schema edit.
- Use transactions for multi-record itinerary changes.
- Enforce authorization on the server for every private resource.
- Never expose secrets, database credentials, private media keys, or internal stack traces.
- Avoid `any`; if unavoidable, explain and isolate it.
- Prefer small reusable components and focused modules over giant files.
- Do not add a dependency without explaining the need and checking maintenance/licensing.
- Pin compatible dependency versions at implementation time; do not copy stale version numbers from planning documents.

## 4. Design, UX, and accessibility

- Treat `docs/DESIGN.md` as a product requirement, not optional visual guidance.
- Explore Cambo must feel premium, warm, adventurous, contemporary, and distinctly Cambodian while remaining immediately understandable to first-time travelers.
- Optimize for task clarity before decoration: one primary purpose/action per screen, progressive disclosure, persistent context, clear feedback, and no dead ends.
- Design complete user journeys and all states (default, loading, empty, error, success, disabled, offline/slow network), not just attractive static screens.
- Never sacrifice readability for card density, animation, photography, or visual effects.
- Keep Khmer and English equally polished; test real Khmer copy, long labels, mixed scripts, line-height, and responsive wrapping.
- Use authentic, rights-cleared Cambodian imagery with responsive loading, meaningful alt text, and attribution metadata.
- Follow `docs/DESIGN.md` tokens and component rules.
- Use Lucide icons; do not use emoji as interface icons.
- Do not introduce gradients unless the design system is deliberately revised.
- Respect `prefers-reduced-motion`.
- Every interactive element needs keyboard support, visible focus, an accessible name, and appropriate disabled/loading states.
- Target WCAG 2.2 AA for the web experience.
- Test Khmer font coverage, line height, wrapping, truncation, and mixed Khmer/Latin content.

## 5. Data and content integrity

- Preserve official administrative codes as strings (leading zeroes matter).
- Store Khmer and English names separately; do not infer translations from transliteration.
- Keep source URL, publisher, verification date, contributor, and review state for factual content.
- Keep currency explicit (USD or KHR); never silently convert using an unstated rate.
- Store timestamps in UTC and display them in the user's locale/time zone.
- Respect photo ownership, licenses, attribution, and takedown requests.

## 6. Security and privacy

- Follow `docs/SECURITY.md`.
- Hash passwords using a modern password-hashing algorithm; never store plaintext passwords.
- Use secure, HTTP-only, same-site cookies for browser sessions where applicable.
- Apply CSRF protection when cookie-authenticated mutations require it.
- Rate-limit authentication, account recovery, uploads, and expensive search/planning endpoints.
- Validate file type, size, content, and ownership for uploads.
- Log security-relevant events without logging passwords, tokens, or sensitive personal data.
- Collect the minimum personal data required for the feature.

## 7. Testing and completion

For each change:

1. Add or update unit tests.
2. Add integration tests for API/database behavior.
3. Add end-to-end coverage for critical user journeys when relevant.
4. Run formatting, linting, type-checking, tests, and build checks that exist.
5. Test loading, empty, error, and success states.
6. Check keyboard access and responsive layouts for UI changes.
7. Update docs, `docs/PROGRESS.md`, and `docs/TODO.md`.

Never claim tests passed unless they were actually run. Never mark a roadmap item complete based only on code being written; include evidence.

## 8. Change reporting

At the end of a task, report:

- What changed and why.
- Exact paths changed.
- Commands/tests run and their results.
- Known limitations, risks, and follow-up tasks.
- Any migration, environment variable, or manual setup required.

Keep progress notes factual. Do not rewrite unrelated files or change public API contracts without documenting the reason.
