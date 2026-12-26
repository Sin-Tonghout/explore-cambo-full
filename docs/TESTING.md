# Testing Strategy

## 1. Test pyramid

- Unit tests: pure domain rules, validators, ranking, budget calculations.
- Integration tests: API + database behavior, authorization, transactions.
- Contract tests: request/response schemas and OpenAPI compatibility.
- End-to-end tests: critical traveler and admin journeys.
- Manual exploratory tests: Khmer typography, map behavior, responsive layout, accessibility.

## 2. Required test areas

### Geography

- Correct parent-child hierarchy.
- Official codes preserve leading zeroes.
- Different administrative types are handled.
- Filters remain scoped unless expansion is explicitly enabled.
- Import rejects duplicates and malformed relationships.

### Places and content

- Khmer/English fallback behavior.
- Unknown and stale values remain visibly labeled.
- Unapproved submissions are not public.
- Image rights metadata is required before publication.

### Planner

- Three-day input produces exactly three days.
- Activity order is stable.
- Locked activities survive regeneration.
- User-edited activities are preserved.
- Overlaps and travel buffers create warnings.
- Missing hours/costs are not fabricated.
- Concurrent updates return a conflict rather than losing edits.

### Budget

- USD and KHR values remain distinct.
- Conversion uses the selected rate and direction.
- Shared and per-person costs calculate correctly.
- Estimated and actual expenses remain distinguishable.
- Rounding rules are tested.

### Authorization

- Anonymous users cannot access private trips.
- A traveler cannot edit another user's trip.
- View-only members cannot mutate.
- Revoked/expired share links stop working.
- Moderators cannot perform admin-only actions.

### UI and accessibility

- Keyboard-only navigation.
- Visible focus.
- Screen-reader labels and error messages.
- Reduced-motion mode.
- Color contrast.
- 200% zoom/reflow.
- Khmer font and mixed-script layout.
- Mobile navigation, timeline, and map sheet.
- Loading, empty, error, and success states.

## 3. Tooling

Choose test tools during implementation based on framework compatibility. A likely stack:

- Vitest or Jest for unit/integration tests.
- Supertest for Express HTTP tests.
- Playwright for browser E2E.
- axe-core for automated accessibility checks.
- ESLint and TypeScript compiler for static checks.

Do not add all tools blindly; confirm current maintenance and setup needs.

## 4. CI gates

Pull requests should run:

1. Install from lockfile.
2. Format check.
3. Lint.
4. Type check.
5. Unit tests.
6. Integration tests against disposable MySQL.
7. Build.
8. E2E smoke tests for critical paths where feasible.
9. Dependency/security checks.

## 5. Release readiness

Do not release with:

- Known critical/high security issues.
- Broken authorization tests.
- Failed migrations or untested restore.
- Unlabeled unknown or stale destination facts.
- Core planner data-loss defects.
- Keyboard-inaccessible critical flows.
- Missing legal/media attribution requirements.
