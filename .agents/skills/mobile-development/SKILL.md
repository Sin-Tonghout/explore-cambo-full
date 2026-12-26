---
name: mobile-development
description: >-
  Build the Explore Cambo React Native and Expo mobile app after the web
  experience and API stabilize. Use when implementing mobile navigation,
  screens, secure token storage, offline/error handling, or Khmer/English
  mobile layouts.
---

# Skill: Mobile Development

## Purpose

Build the later Explore Cambo native app after web/API stabilization.

## Before coding

Read `docs/PROJECT.md`, `docs/ARCHITECTURE.md`, `docs/API.md`, and `docs/DESIGN.md`.

## Rules

- Use React Native, Expo, and TypeScript.
- Confirm current Expo SDK and compatible dependency versions at setup.
- Use Expo Router if it fits the app navigation model.
- Use shared API contracts where practical; do not share web-only components.
- Store tokens securely using platform-appropriate secure storage.
- Design for variable network quality and clear offline/error states.
- Respect safe areas, platform conventions, and reduced motion.
- Use native-friendly map behavior and verify map provider licensing.
- Support Khmer/English and test real devices.

## Definition of done

- Android and iOS navigation checked.
- API errors and offline conditions handled.
- Accessibility labels and dynamic text sizing reviewed.
- Permissions requested only when needed.
- Device testing and release notes documented.
