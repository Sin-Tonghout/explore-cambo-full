---
name: motion-design
description: >-
  Create subtle, purposeful, reduced-motion-safe animations for Explore Cambo
  using CSS transitions and selective GSAP editorial sequences. Use when adding
  scroll reveals, transitions, or animated UI interactions.
---

# Skill: Motion Design

## Purpose

Create subtle, purposeful motion for Explore Cambo without harming accessibility or performance.

## Before coding

Read `docs/DESIGN.md` and inspect the existing animation approach.

## Rules

- Prefer CSS transitions for simple state changes.
- Use GSAP only for complex editorial sequences or coordinated scroll effects.
- Respect `prefers-reduced-motion`; provide a meaningful reduced-motion path.
- Never hide essential content until an animation completes.
- Avoid scroll hijacking, excessive parallax, flashing, and continuous motion.
- Animate transform/opacity where possible.
- Clean up timelines, observers, and event listeners.
- Ensure content remains usable if animation fails or JavaScript is disabled.

## Definition of done

- Motion has a clear purpose.
- Reduced-motion behavior tested.
- No layout shift or blocked interaction.
- Performance checked on a modest device.
- Keyboard and touch interactions remain unaffected.
