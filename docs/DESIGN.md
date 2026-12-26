# Design System

## 1. Experience direction

Premium Cambodian travel with cinematic editorial storytelling, contemporary warmth, and practical travel utility. Visual polish must not reduce readability or task completion.

## 2. Foundations

### Color tokens

| Token           | Value     | Usage                          |
| --------------- | --------- | ------------------------------ |
| `forest-900`    | `#173D35` | Primary brand, strong surfaces |
| `sandstone-500` | `#C99B62` | Accent, decorative highlights  |
| `ivory-50`      | `#F7F3EB` | Main light background          |
| `charcoal-900`  | `#202824` | Main text                      |
| `sage-600`      | `#66736D` | Secondary text                 |
| `white`         | `#FFFFFF` | Cards and surfaces             |
| `night-950`     | `#101C19` | Dark background                |
| `night-900`     | `#1B2B26` | Dark surface                   |

Create semantic tokens such as `background`, `surface`, `text`, `muted`, `border`, `primary`, `accent`, `success`, `warning`, `danger`, and `focus`. Do not use raw palette values throughout components.

Contrast must be measured for every text and control state. Sandstone on ivory is decorative by default, not small-text color.

### Typography

- English body/UI: Inter.
- English display: Playfair Display or a comparable editorial serif, used selectively.
- Khmer: Noto Sans Khmer.
- Khmer headings should remain sans-serif for clarity.
- Define line-height separately for Khmer and Latin typography.
- Avoid overly tight tracking and small font sizes.
- Test mixed-language lines, long province/place names, and responsive wrapping.

### Spacing and shape

- Spacing scale: 4, 8, 12, 16, 24, 32, 48, 64 px.
- Radius scale: 8, 16, 24 px.
- Use consistent container widths and readable line lengths.
- Use strong hierarchy and whitespace rather than unnecessary borders.

## 3. Components

Build and document reusable:

- Buttons: primary, secondary, quiet, destructive.
- Links and icon buttons.
- Text inputs, search, selects, date pickers, text areas.
- Cards and destination cards.
- Badges for verified/estimated/unknown states.
- Tabs, breadcrumbs, pagination.
- Dialogs, drawers, toasts.
- Skeletons, empty states, error states.
- Map controls, place markers, map bottom sheet.
- Planner timeline, activity row, day section, budget summary.

Every component needs hover, focus-visible, active, disabled, loading, and error states where applicable.

## 4. Page composition

### Homepage

- Hero with real, licensed Cambodian destination photography.
- Clear search/explore action.
- Curated destination collections.
- Popular/seasonal content only when supported by editorial data.
- Strong path into the trip planner.

### Explore

- Search and filters with visible applied state.
- Responsive grid/list and map modes.
- Clear result count and empty state.
- Filters must not unexpectedly broaden geographic scope.

### Place detail

- Title, administrative context, verified status.
- Image gallery with alt text and rights metadata.
- Description and practical facts.
- Map location and directions action.
- Hours/costs with source and last-verified date.
- Related places.

### Trip planner

- Desktop: timeline and synchronized map.
- Mobile: day tabs and map bottom sheet.
- Explicit warnings for uncertain facts and route estimates.
- Accessible keyboard controls for reorder; drag-and-drop is optional enhancement only.
- Manual edits and locked items are visually distinguishable.

### Admin

- Dense but readable data tables.
- Strong filters and bulk actions with confirmation.
- Clear publish/moderation states.
- Audit history and permission-aware actions.

## 5. Motion

- GSAP for selective scroll reveals and editorial transitions.
- CSS transitions for ordinary hover/focus states.
- Keep motion short and purposeful.
- Never delay access to content for animation.
- Respect `prefers-reduced-motion`.
- Avoid parallax that harms readability, battery, or performance.
- Provide non-motion alternatives for essential information.

## 6. Responsive behavior

Test at minimum:

- 360 px mobile width.
- 390–430 px modern mobile widths.
- 768 px tablet.
- 1024 px small desktop.
- 1440 px desktop.
- 1920 px wide desktop.

Do not simply shrink desktop layouts. Recompose navigation, map, timeline, and cards for mobile.

## 7. Accessibility baseline

Target WCAG 2.2 AA:

- Keyboard operability and visible focus.
- Correct labels, names, roles, and states.
- Text and non-text contrast.
- Zoom/reflow and readable line length.
- Meaningful alt text.
- Captions/transcripts for relevant media.
- Reduced motion.
- Accessible validation and error summaries.
- Touch targets and spacing.
- No drag-only functionality.

Reference: https://www.w3.org/TR/WCAG22/

## 8. UX principles (non-negotiable)

Explore Cambo must feel like a carefully art-directed travel companion, while remaining as easy to use as a familiar consumer app. Beauty is not a substitute for clarity. Every screen must help the traveler answer: **Where am I? What can I do here? What happens if I choose this?**

1. **One dominant purpose per screen.** Give each page one clear primary action; secondary actions must not compete visually.
2. **Show, then explain.** Use strong destination photography and concise summaries, followed by practical details, sources, and deeper reading.
3. **Progressive disclosure.** Show essential information first. Put advanced filters, detailed cost breakdowns, map layers, and admin-only controls behind clear expandable controls.
4. **Keep context visible.** Preserve search terms, selected province, filters, map/list mode, planner day, and unsaved edits when navigating where technically possible.
5. **No surprise actions.** Destructive, public, paid, or irreversible actions require clear wording and confirmation. Explain what will happen before the user commits.
6. **Helpful defaults, never hidden assumptions.** Preselect sensible options only when safe; label defaults and allow easy changes.
7. **Trust is part of the interface.** Display source, verification date, estimate/actual status, and uncertainty close to the relevant fact—not buried in a footer.
8. **Design for real conditions.** Prioritize mobile use, intermittent connections, low-end devices, outdoor brightness, one-handed reach, and users unfamiliar with Cambodia's geography.
9. **Never make users rely on memory.** Use visible labels, summaries, breadcrumbs, selected states, and clear next steps instead of requiring users to remember previous screens.
10. **No dead ends.** Every empty, unavailable, or error state should explain why and provide a useful next action.

## 9. Information architecture and navigation

### Primary public navigation

- **Home** — understand the platform and start exploring.
- **Explore** — search and browse destinations.
- **Trip Planner** — create and manage itineraries.
- **Travel Stories** — read community and editorial experiences.
- **Saved** — favorites and saved trips (show sign-in prompt if needed).

Keep the brand mark and language switch easy to find. Account actions belong in a predictable account menu. On mobile, use a compact header and a bottom navigation for the most frequent destinations; do not squeeze the entire desktop navigation into a tiny row. The active destination must be obvious to sighted and assistive-technology users.

### Navigation rules

- Use plain, recognizable labels; avoid clever labels that hide a feature's purpose.
- Use breadcrumbs on deep geography and place-detail pages.
- Keep search accessible from the main Explore experience.
- Preserve filter and search state when opening a place and returning to results.
- Provide a clear back path from maps, galleries, dialogs, and planner subviews.
- Do not make hover the only way to reveal navigation or actions.

## 10. Core user journeys

### Journey A — Discover a destination

1. Traveler lands on Home and immediately understands that Explore Cambo covers Cambodia.
2. Traveler searches a place, browses a region, or selects an editorial collection.
3. Results show useful image, place name, administrative area, category, and verification cue.
4. Traveler filters or switches between list and map without losing context.
5. Place detail presents a concise overview, practical facts, location, photos, and related places.
6. Traveler can save the place, share it, get directions, or add it to a trip.

**UX acceptance:** a first-time user can reach a relevant place detail without needing an account or understanding Cambodia's administrative hierarchy.

### Journey B — Build a trip

1. Start with a clear CTA: **Plan a trip**.
2. Ask for only the information needed to create a useful first draft; group optional preferences under advanced options.
3. Explain that generated activities are suggestions, not bookings or guaranteed schedules.
4. Present the itinerary by day with readable time, activity, location, travel estimate, and warnings.
5. Let the traveler add, remove, reorder, move, replace, and lock activities using both pointer and keyboard controls.
6. Keep map and itinerary synchronized; on small screens, use a map/list toggle or bottom sheet rather than a cramped split view.
7. Show a compact trip summary and expandable budget details.
8. Make save/share status explicit and protect unsaved changes.

**UX acceptance:** the traveler always knows which changes are saved, which activities are estimates, and how to recover or undo an accidental edit.

### Journey C — Trust a place fact

- Put the source and last-verified date beside opening hours, ticket prices, contact details, and other time-sensitive facts.
- Label estimated, user-submitted, unknown, and stale values distinctly using text plus visual treatment (never color alone).
- If a value is unknown, say **Not confirmed** and offer a sensible next step; never fabricate a value to fill a blank.

### Journey D — Contribute to the community

- Explain what information is public before submission.
- Use short, focused forms with examples and field-level validation.
- Show moderation status after submission and explain that publication may take time.
- Make report, edit suggestion, and account privacy controls easy to locate.

## 11. Page-level UX requirements

### Home

- Lead with a memorable Cambodian destination image, a concise value proposition, and one primary **Explore Cambodia** action.
- Search should be prominent and keyboard accessible; support Khmer and English names and useful partial matches.
- Follow the hero with curated regions, popular categories, and a clear trip-planner entry point.
- Avoid a wall of cards. Use a deliberate editorial rhythm: one featured story, a few destination collections, and clear section headings.
- Do not label content “popular”, “trending”, or “best” without supporting data or editorial criteria.

### Explore and search results

- Keep search input, result count, applied filters, and clear-all action visible and understandable.
- Show active filters as removable chips; communicate when no filters are active.
- Filters should be relevant and explainable (area, category, interest, facilities, budget where reliable).
- Use a responsive card grid on desktop and a readable single-column/list layout on mobile.
- Map/list toggle must preserve the current query and filters. Map markers need accessible list equivalents.
- Sort options must explain their meaning; do not imply distance sorting if the user's location is unavailable.
- Empty state should suggest changing filters, broadening the area, or exploring a nearby category without silently changing the query.

### Destination and place detail

- Above the fold: place name, administrative context, category, concise description, strong image, and primary actions.
- Organize detail into scannable sections: overview, highlights, practical information, location, gallery, visitor tips, and related places.
- Keep map location and directions easy to find, but do not promise route accuracy beyond the provider's data.
- Put hours, prices, facilities, and accessibility information in structured rows with source/verification labels.
- Gallery supports keyboard navigation, touch gestures, captions/credits, and meaningful alt text.
- Provide a graceful fallback when there are no photos, no confirmed hours, or no cost information.

### Trip planner

- Use a calm workspace, not a dense spreadsheet. Distinguish days with clear headings and activities with strong time/place hierarchy.
- Make the primary actions (add stop, edit day, save trip) easy to locate.
- Show travel gaps, overlaps, long transfers, missing data, and budget warnings in plain language.
- Provide undo for common editing actions where practical; confirm only genuinely destructive actions.
- Drag-and-drop is an enhancement, never the only reorder method. Provide Move up/down or Move to day actions.
- On mobile, use day tabs/selector and a dedicated map sheet; keep the current day and selected activity clear.
- Never regenerate over locked or manually edited content without explicit user consent.

### Budget

- Show the total first, then daily and category breakdowns.
- Keep USD and KHR values clearly labeled; expose the exchange-rate source/date used for conversions.
- Visually distinguish estimated from actual expenses and shared from per-person costs.
- Let users edit a cost in its original currency and explain conversion rounding.
- Avoid false precision; estimates should be rounded sensibly and labeled as estimates.

### Authentication and profile

- Explain the benefit of creating an account before requesting registration.
- Keep sign-in and registration forms short; label fields persistently and support password managers.
- Show password requirements before or during entry, not only after failure.
- Provide accessible recovery, clear errors, and a visible password-visibility toggle with an accessible name.
- Do not block public browsing behind a sign-in wall.

### Community and stories

- Prioritize readable long-form typography, author/date context, image credits, and clear content hierarchy.
- Separate editorial content from user-generated content.
- Make report and correction actions discoverable but not visually dominant.
- Show moderation and publication status to the contributor.

### Admin workspace

- Use a consistent application shell with clear page title, breadcrumbs, primary action, and account/role context.
- Optimize for accurate work: readable tables, sticky column headers where helpful, filters, search, pagination, column alignment, and clear empty states.
- Use status text and badges consistently; color must not be the only status signal.
- Put destructive actions away from common actions and require confirmation with the affected record named.
- Support bulk actions with a preview of how many records will change.
- Forms should be grouped by task, support draft/save feedback, and warn before leaving with unsaved changes.
- Admin screens must remain responsive; on narrow screens, convert tables to stacked record summaries or provide a deliberate horizontal-scroll pattern with clear affordance.

## 12. Visual art direction and component quality

### Overall visual character

The interface should feel **warm, adventurous, calm, contemporary, and distinctly Cambodian**. Use photography, editorial composition, subtle texture, and thoughtful typography to create character. Avoid generic travel-template layouts, excessive rounded cards, noisy gradients, glassmorphism everywhere, decorative blobs, and random animation.

### Layout and hierarchy

- Establish a consistent centered content container and responsive gutters.
- Use a clear type scale with a small number of heading levels.
- Keep body text comfortably readable; do not shrink text to fit cards.
- Use whitespace to separate sections and borders only when they improve grouping.
- Align card image ratios, content baselines, action placement, and spacing consistently.
- Use one clear primary button style per context; secondary actions should look secondary.
- Use icons consistently and pair unfamiliar icons with labels or tooltips.

### Photography and media

- Prefer authentic, high-quality Cambodian photography over generic stock imagery.
- Crop intentionally while preserving the recognizable subject; avoid repeating the same hero image across multiple destinations.
- Use responsive image sizes, modern formats, lazy loading below the fold, and stable aspect-ratio placeholders.
- Provide meaningful alt text for informative images; decorative images use empty alt text.
- Store image source, license/permission, attribution, creator, and usage restrictions.
- Never use an image as the only carrier of important text or controls.

### Interaction details

- Buttons communicate action with verbs (e.g. “Add to trip”, “Save changes”).
- Links navigate; buttons perform actions. Do not style one as the other without reason.
- Inputs have persistent labels, helpful examples, clear required/optional indicators, and field-level errors.
- Loading states preserve layout to prevent jumps and explain long operations.
- Toasts are brief confirmations, not the only place an important error is shown.
- Dialogs have a clear title, concise consequence, obvious cancel action, focus management, and Escape behavior where appropriate.
- Avoid auto-playing audio/video and avoid blocking popups on first visit.

## 13. Responsive and touch behavior

Design mobile-first, then enhance for larger screens. At 360 px wide, users must be able to search, read place details, save a place, and edit a trip without horizontal page scrolling.

- Use touch targets at least 44 × 44 CSS px where practical; never pack critical controls tightly together.
- Keep primary mobile actions within comfortable thumb reach without covering content.
- Use bottom sheets for map details and contextual actions only when they remain easy to dismiss and accessible.
- Do not rely on hover; provide tap and keyboard equivalents.
- Avoid fixed elements that cover form fields, map attribution, or browser controls.
- Test portrait and landscape layouts, virtual keyboard behavior, and long Khmer labels.

## 14. Localization and inclusive content

- Every interface string comes from a translation resource; no hardcoded UI labels in components.
- Khmer is not a visual afterthought: review native Khmer copy, line-height, font rendering, punctuation, and line wrapping with fluent readers.
- Do not truncate Khmer labels aggressively; allow wrapping or use a carefully designed alternate layout.
- Keep dates, number formatting, currency, and units locale-aware and consistent.
- Use plain language and explain travel terms that may be unfamiliar to first-time visitors.
- Never rely on color, position, shape, or animation alone to convey meaning.

## 15. Performance and resilience UX

- Target a fast first meaningful view on a mid-range mobile device and constrained network.
- Prioritize hero image loading without downloading every gallery image immediately.
- Use skeletons only when the content shape is known; otherwise use a simple progress indicator and clear message.
- Preserve user input during recoverable network failures.
- Offer retry actions and explain when a feature needs a connection.
- Avoid layout shift by reserving image and map dimensions.
- Map experiences must not prevent access to the equivalent place list when map tiles fail or load slowly.

## 16. Usability validation

Before declaring a major screen complete, test it with at least these tasks:

1. A first-time visitor finds a destination in a chosen province.
2. A traveler switches between map and list without losing filters.
3. A traveler understands whether opening hours and ticket prices are verified.
4. A traveler creates a short trip, edits an activity, and saves it.
5. A traveler understands the trip budget and currency conversion date.
6. A Khmer-language user completes the same key journeys.
7. A keyboard-only user can complete search, place saving, and itinerary editing.
8. A user recovers from an empty result, slow network, and failed save.

Record observed confusion, task completion, time-on-task where useful, and accessibility issues. Fix critical blockers before adding decorative polish.

## 17. Design QA checklist (definition of done)

- [ ] Page has one clear primary purpose and primary action.
- [ ] Visual hierarchy is obvious at a glance; no tiny or low-contrast essential text.
- [ ] Layout feels intentional at 360, 390, 768, 1024, 1440, and 1920 px.
- [ ] Khmer and English have both been checked with realistic long labels and mixed text.
- [ ] Default, hover, focus-visible, active, disabled, loading, success, empty, and error states are designed as applicable.
- [ ] Keyboard navigation, focus order, dialog focus handling, and touch targets are checked.
- [ ] WCAG 2.2 AA contrast and semantics are reviewed; color is never the only cue.
- [ ] Reduced-motion preference is respected; animation never blocks content or controls.
- [ ] Images have correct rights metadata, responsive loading, and appropriate alt text.
- [ ] Search/filter/map state and unsaved user work are preserved where expected.
- [ ] Important facts show source and verification/estimate status.
- [ ] Page works with slow or failed network and has a useful recovery path.
- [ ] A representative user task has been tested, not just visually inspected.

A screen is not “finished” because it looks attractive in a static screenshot. It is finished when it is clear, usable, responsive, accessible, trustworthy, and resilient in its real interaction states.
