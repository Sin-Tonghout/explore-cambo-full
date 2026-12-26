---
name: backend-api
description: >-
  Implement secure, maintainable Express REST API modules for Explore Cambo
  using strict TypeScript, Zod validation, domain services, server-side
  authorization, and Prisma/MySQL transactions. Use when adding or modifying
  backend API routes, middleware, services, or database access.
---

# Skill: Backend API

## Purpose

Implement secure, maintainable Express REST API modules.

## Before coding

Read `AGENTS.md`, `docs/ARCHITECTURE.md`, `docs/DATABASE.md`, `docs/API.md`, and `docs/SECURITY.md`.

## Rules

- TypeScript strict mode.
- Thin route handlers; domain services own business rules.
- Validate params, query, and body with Zod.
- Enforce authentication, authorization, and resource ownership server-side.
- Use transactions for multi-record updates.
- Use optimistic concurrency for trip editing.
- Never leak secrets, SQL details, or stack traces.
- Use secure sessions, CSRF defenses where needed, and rate limits.
- Return consistent response and error envelopes.
- Add structured logs with request IDs and redact sensitive data.
- Use migrations; never manually patch production schema.

## Definition of done

- Unit and integration tests added.
- Unauthorized and conflict paths tested.
- API docs/contracts updated.
- Migration reviewed if schema changed.
- Lint, type-check, and tests pass.
