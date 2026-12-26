---
name: frontend-design
description: >-
  Build polished, accessible, bilingual (Khmer/English) Explore Cambo web
  interfaces using Next.js App Router, Tailwind CSS, and docs/DESIGN.md tokens.
  Use when designing or implementing web pages, components, forms, maps, or UI
  states.
---

# Skill: Frontend Design

## Purpose

Build polished, accessible, bilingual Explore Cambo web interfaces consistent with `docs/DESIGN.md`.

## Before coding

- Read `AGENTS.md`, `docs/PROJECT.md`, and `docs/DESIGN.md`.
- Identify the user task and page state.
- Inspect existing components and tokens before creating new ones.

## Experience quality bar

- Design for a real traveler, not a portfolio screenshot. Every screen needs a clear user goal, one dominant primary action, understandable labels, and a useful next step.
- Make the product feel warm, premium, contemporary, adventurous, and recognizably Cambodian. Use authentic licensed local photography and the established forest/ivory/sandstone visual system.
- Prefer editorial hierarchy, strong typography, generous spacing, and restrained details over generic card grids, excessive rounded containers, glass effects, or decorative gradients.
- Design the complete journey and all interaction states before calling a screen complete. Never deliver only the happy path.
- Make first-time use self-explanatory; do not assume users understand Cambodian administrative geography, travel jargon, or map conventions.

## Rules

- Use Next.js App Router, React, TypeScript, and the project's chosen Tailwind setup.
- Use server components by default where appropriate; add client components only for interaction.
- Use reusable components and feature folders.
- Use semantic HTML and accessible names.
- Use Lucide icons, never emoji as interface icons.
- Use the design tokens; do not invent a new palette per page.
- Design loading, empty, error, success, disabled, offline/slow-network, and unsaved-change states.
- Preserve search/filter/map context and user edits across navigation where expected.
- Make map interactions available through an equivalent accessible list; never rely on drag-and-drop or hover alone.
- Put source, verification date, and estimated/unknown labels beside relevant travel facts.
- Use clear action verbs, persistent form labels, field-level validation, and confirmation for destructive actions.
- Test Khmer font coverage, line height, overflow, and mixed-script content.
- Keep forms understandable and show field-level validation.
- Avoid unnecessary client-side JavaScript and oversized animation packages.

## Definition of done

- Responsive at mobile/tablet/desktop widths, including 360 px without page-level horizontal scrolling.
- A representative traveler task has been usability-tested; visual inspection alone is not sufficient.
- Keyboard usable with visible focus.
- Contrast and reduced motion reviewed.
- Khmer/English layout checked.
- Type check, lint, and relevant tests pass.
- Exact changed paths and test results reported.
