---
trigger: glob
globs: "*.tsx, *.jsx, *.vue, *.svelte, *.astro, *.html, *.css, *.scss, *.dart, **/components/**, **/widgets/**, **/screens/**, **/pages/**, **/ui/**, app/**, **/app/**, tailwind.config.*, **/tailwind.config.*, theme.*, **/theme.*"
description: "Web & Dart/Flutter UI DRY rules, /ui-ux-design workflow, anti-AI-slop craft, WCAG 2.2 AA, Nielsen heuristics, ID/EN microcopy, tokens, disposal, and perf."
---

# UI, Shared Components & Anti-AI-Slop Design Craft

For new screens, redesigns, or component systems, follow **`/ui-ux-design`** (Design Brief → UX Flow → Platform Craft → Visual Critique).

## 1. Pre-UI Discovery & Ambiguity Gate

Before writing UI components, widgets, screens, or styles:
1. Check `CONTEXT.md` §4–5 and the manifest (`package.json`, `pubspec.yaml`) for the active UI kit, Design Brief, theme tokens, icons, state manager, and HTTP client.
2. Search existing UI folders (`components/`, `widgets/`, `shared/`, `design-system/`, `theme/`, `hooks/`, `features/`, `screens/`, `pages/`, `app/`) and read real primitive/theme exports so props and tokens match verified code.
3. **Ask Before Designing Generic UI**: If a new screen or redesign lacks visual direction, information density, primary user flow, or empty/error behavior, **STOP and call `ask_question`** with 2–3 concrete, product-appropriate directions (e.g., compact operational table vs split-pane workspace vs focused wizard). Never invent generic template UI.

## 2. Reuse Hierarchy

1. **Reuse First**: Import existing primitives, layout wrappers, form controls, icon packs, and formatters.
2. **Extend Second**: Add optional backward-compatible props/variants instead of cloning into `CustomModal.tsx` or `CustomPrimaryButton.dart`.
3. **Compose Third**: Assemble views from existing primitives; extract repeated cards/items/filters into shared parameterized components.
4. **Create Last**: Create a new shared component/widget only after search proves no existing primitive covers it.

## 3. Anti-AI-Slop Design Craft & Usability (Web & Mobile)

- **Contextual Typography (By Product Archetype)**:
  - Operational/SaaS/admin/fintech apps may use ultra-legible sans (`Geist`, `Plus Jakarta Sans`, `Inter`, `DM Sans`) paired with mono for IDs/logs — enforce clear size/weight contrast and `tabular-nums` / `FontFeature.tabularFigures()`.
  - Marketing/landing/editorial pages require expressive font pairings (distinct display + readable body). Keep prose `<= 65ch`.
- **Universal Slop Bans (All Product Types)**:
  - No default purple/indigo/blue-pink gradients, glowing neon borders, or excessive glassmorphism stacked across cards/forms/tables.
  - No card-inside-card nesting (`Card > bordered panel > Card`) or drop-shadows on every list row. Separate hierarchy with whitespace, alignment, `1px` hairlines, and subtle surface shifts.
  - No default uniform 3-column icon-title-paragraph grids when a data table, master-detail split, timeline, or asymmetric hierarchy fits the task better.
  - No decorative emojis in headings/nav/buttons, no placeholder `Lorem ipsum`/`John Doe`, and no stiff AI clichés in **Indonesian or English** (*"Selamat datang kembali!"*, *"Tingkatkan produktivitas Anda"*, *"Solusi revolusioner"*, *"Elevate"*, *"Seamless"*, *"Unlock"*, *"Next-gen"*). Use natural product-language copy and domain-authentic sample data.
- **Nielsen Usability Patterns**:
  - One dominant focal point and **one clear primary CTA** per view/dialog; demote secondary actions to outline/ghost/menu.
  - Use **progressive disclosure** (hide rare filters/advanced fields behind expandable sections/drawers), **Undo toasts** for reversible deletes (save modals for irreversible high-blast actions), **inline validation on blur** + submit, and shortcuts/`Cmd+K` on power tools.
- **WCAG 2.2 AA Baseline**:
  - Contrast `>= 4.5:1` body, `>= 3:1` large text/UI/focus rings; never encode status by color alone.
  - **Focus Not Obscured (`2.4.11`)**: keep focused items clear of sticky headers/bars (`scroll-mt-*`/`SafeArea` + `viewInsets`).
  - **Target Size (`2.5.8`)**: `>= 24×24px` desktop (`>= 44×44px` touch / `48×48dp` Material).
  - **Dragging Alt (`2.5.7`)**: provide click/keyboard alternatives for drag-and-drop/reorder controls.
  - **Redundant Entry (`3.3.7`)**: reuse already-entered data in the same flow; never force re-typing.
  - **Labels & Errors (`3.3.1–3.3.3`)**: persistent visible `<label>` / `labelText` (never placeholder-only) + `aria-describedby` / `errorText` recovery copy.

## 4. Design Tokens, States, Perf & Visual Self-Critique

- **Tokens & Icons**: Prefer `oklch()`/CSS variables, Tailwind semantic tokens, or Flutter `ColorScheme`/`ThemeExtension` — never hardcode hex colors (`#123456` / `Color(0xFF...)`), magic sizes, or inline SVGs when theme tokens or icon packs exist. Respect `prefers-reduced-motion` / `MediaQuery.disableAnimationsOf(context)`.
- **UI State Matrix**: Handle loading (layout-matching skeleton), empty (domain copy + 1 primary CTA), inline validation error, server/offline error (retry + keep unsaved input), disabled in-flight lock (no double-submit), and `320px`/`400%` responsive reflow.
- **Rendering Perf & Disposal**:
  - **Flutter/Dart**: Prefer `const` widgets, `ListView.builder`/`SliverChildBuilderDelegate`, narrow rebuilds (`Consumer`/`BlocSelector`), and `Isolate`/`compute()`.
  - **Web**: Virtualize large lists, add `min-w-0` on truncatable flex/grid children, keep render pure, never inject raw HTML (`dangerouslySetInnerHTML`/`v-html`).
  - Always `dispose()`/`cancel()`/`abort()` controllers (`TextEditingController`, `AnimationController`, `ScrollController`, `FocusNode`), `StreamSubscription`, `Timer`, and `AbortController`.
- **Logic Separation**: Keep API calls, DTO parsing, caching, and domain rules out of render/`build()` methods.
- **Visual Self-Critique Gate**: Before marking UI work `done`, inspect rendered desktop + mobile views via `/browser` or Playwright screenshots using `/ui-ux-design`; if unavailable, run the static checklist and note the honest blocker in review evidence.
