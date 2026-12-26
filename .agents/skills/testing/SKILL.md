---
name: testing
description: >-
  Write and run unit, integration, and end-to-end tests for Explore Cambo
  covering geography, trip planning, budgets, authorization, Khmer/English
  localization, and accessibility. Use when adding features, fixing bugs, or
  verifying release readiness.
---

# Skill: Testing and Quality

## Purpose

Prevent regressions in geography, trip planning, budgets, authorization, localization, and accessibility.

## Before coding

Read `docs/TESTING.md` and the domain document relevant to the change.

## Rules

- Test behavior, not implementation trivia.
- Add unit tests for pure business rules.
- Add integration tests for database and authorization behavior.
- Add E2E tests for high-value user journeys.
- Include boundary, invalid, empty, and conflict cases.
- Test that missing data remains unknown rather than fabricated.
- Test Khmer/English and responsive behavior.
- Use deterministic fixtures; do not depend on live third-party APIs in ordinary tests.
- Never claim a test passed unless it was executed.

## Definition of done

- Tests cover the changed behavior and critical regressions.
- Relevant lint/type/build checks executed.
- Failures and skipped tests reported honestly.
- `docs/TODO.md` updated when roadmap state changes.
