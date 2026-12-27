---
name: ui-ux-design
description: Designs Web & Flutter UI/UX via briefs, UX flows, WCAG 2.2 AA, tokens, and visual critique. Don't use for E2E scripts or logic-only edits; use browsing or implement.
---

# UI/UX Design (Brief → UX Flow → Craft → Visual Critique)

Produce intentional, human-centered Web and Flutter interfaces that fit the real product workflow—zero generic AI-slop templates, unreadable density, or unverified layouts.

## Decision tree

1. **Pure logic, API, CLI, or E2E test task?**
   - **Yes** → Stop here; use `/implement`, `/tdd`, or `/browsing`.
   - **No (new screen, redesign, component system, or visual polish)** → Step 2.
2. **Design Brief & UX Flow present in `CONTEXT.md` §4, spec, or ticket?**
   - Check product archetype, primary user task flow, visual direction, typography pairing, information density, palette/tokens, language (ID/EN), and key states.
   - **Missing for a new screen or redesign** → **STOP and call `ask_question`** with 2–3 concrete, product-appropriate directions (layout + visual tone + density — never generic SaaS filler). Copy the settled choice into [resources/design-brief-template.md](./resources/design-brief-template.md) (`CONTEXT.md` §4 or ticket).
   - **Trivial 1-component tweak following an existing design system** → Reuse existing tokens/primitives directly; skip asking unless copy/state/behavior is ambiguous.
3. **Which phase needs depth?**
   - **UX flow, IA, layout, usability, WCAG 2.2 AA** → [references/ux-flow-and-heuristics.md](./references/ux-flow-and-heuristics.md)
   - **Visual craft, typography, `oklch` tokens, anti-slop Do/Don't, ID/EN microcopy** → [references/visual-craft-and-tokens.md](./references/visual-craft-and-tokens.md)
   - **Web (React/Next/Vue/Svelte/Astro/Tailwind/shadcn) or Flutter (M3/Cupertino)** → [references/web-and-flutter-patterns.md](./references/web-and-flutter-patterns.md)
   - **Post-edit visual self-critique (`/browser` / Playwright / static fallback)** → [references/visual-critique-checklist.md](./references/visual-critique-checklist.md)

## Workflow

1. **Ground first**: Read `CONTEXT.md` §4–5, theme files, and existing UI primitives (`Reuse → Extend → Compose → Create`). Never invent tokens, icon packs, or duplicate components.
2. **Lock the UX flow before layout**: Map the primary JTBD, entry → core action → feedback/recovery path, and required UI states (loading, empty, validation error, server/offline error, disabled/in-flight, responsive).
   Test the brief by swapping roles on the same records. If the first visible fact, action placement and density stay interchangeable despite different goals, revise the hierarchy before building.
3. **Apply craft & platform patterns**: Choose the layout that matches the task (data table, master-detail, wizard, timeline, dashboard, or editorial). Use semantic tokens, contextual font pairings, natural product-language copy, and authentic sample data.
4. **Critique visually before `done`**: Open rendered desktop + mobile views via `/browser` or Playwright screenshots and fix every hierarchy, contrast, wrapping, alignment, overflow, or slop defect. If no dev server or browser is available, run the static checklist in [references/visual-critique-checklist.md](./references/visual-critique-checklist.md) and record an honest blocker note in `/code-review` evidence.
