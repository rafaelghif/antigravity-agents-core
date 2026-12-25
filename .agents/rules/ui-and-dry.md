---
trigger: glob
globs: "*.tsx, *.jsx, *.vue, *.svelte, *.astro, *.html, *.css, *.scss, *.dart, **/components/**, **/widgets/**, **/screens/**, **/pages/**, **/ui/**"
description: "Web & Dart/Flutter UI DRY rules, anti-AI-slop design craft, tokens, UI states, disposal, and rendering perf."
---

# UI, Shared Components & Anti-AI-Slop Design Craft

## 1. Pre-UI Discovery & Ambiguity Gate

Before writing UI components, widgets, screens, or styles:
1. Check `CONTEXT.md` §4–5 and the manifest (`package.json`, `pubspec.yaml`) for the active UI kit, theme system, icons, state manager, and HTTP client.
2. Search existing UI folders (`components/`, `widgets/`, `shared/`, `design-system/`, `theme/`, `hooks/`, `features/`, `screens/`, `pages/`, `app/`) and read real primitive/theme exports so props and tokens match verified code.
3. **Ask Before Designing Generic UI**: If a new screen or redesign lacks visual direction, information density, primary action, or empty/error behavior, **STOP and call `ask_question`** with 2–3 concrete layout/style options (e.g., compact operational table vs split-pane workspace vs card feed). Never invent generic template UI.

## 2. Reuse Hierarchy

1. **Reuse First**: Import existing primitives, layout wrappers, form controls, icon packs, and formatters.
2. **Extend Second**: Add optional backward-compatible props/variants instead of cloning into `CustomModal.tsx` or `CustomPrimaryButton.dart`.
3. **Compose Third**: Assemble views from existing primitives; extract repeated cards/items/filters into shared parameterized components.
4. **Create Last**: Create a new shared component/widget only after search proves no existing primitive covers it.

## 3. Anti-AI-Slop Design Craft (Web & Mobile)

- **Banned Default Slop**:
  - No default purple/indigo/blue-pink gradients, neon glow borders, or glassmorphism blur stacked everywhere on plain productivity/business apps.
  - No card-inside-card nesting (`Card > bordered box > Card`) or drop-shadows on every list row. Separate hierarchy with whitespace, alignment, `1px` hairline dividers, and subtle surface-tone shifts.
  - No cookie-cutter uniform 3-column icon-title-paragraph grids when a data table, master-detail split, timeline, or asymmetric hierarchy fits the actual workflow better.
  - No decorative emojis in headings/nav/buttons, no placeholder lorem ipsum/fake user names, and no cliché AI marketing copy (*"Elevate"*, *"Seamless"*, *"Supercharge"*, *"Unlock"*, *"Next-gen"*, *"Welcome back!"* filler).
- **Typography & Contrast**: Establish real scale and weight contrast (tight heading tracking/leading, readable `<= 65ch` body width, `tabular-nums` / `FontFeature.tabularFigures()` for prices, counts, IDs, and timestamps). Maintain WCAG AA contrast (`>= 4.5:1` body, `>= 3:1` large text/UI).
- **Visual Hierarchy & Action Focus**: One dominant focal point per screen and **one clear primary CTA** per view/dialog; demote secondary actions to outline/ghost/menu. Group related inputs logically; never dump walls of identical controls.
- **Realistic Density & Micro-Interaction**: Match spacing and density to the product (compact for operational/dashboard tools, airy for editorial/marketing). Include crisp `:hover`, `:active`, `:focus-visible`, loading-spinner/disabled submit lock, and domain-specific empty states with one clear next action.

## 4. Design Tokens, States & Rendering Performance

- **Tokens & Icons**: Never hardcode hex colors (`#123456` / `Color(0xFF...)`), magic spacing/font sizes, or inline SVGs when theme tokens (`Theme.of(context).colorScheme`/`TextTheme`, CSS variables, Tailwind scales) or icon libraries exist. Match the repo's styling/state paradigm.
- **UI State Matrix**: Explicitly handle loading (skeleton matching real layout, not lone spinner when structure is known), empty (clear copy + primary CTA), validation error (inline at field), server/offline error (retry action), and disabled in-flight states (no double-submit).
- **Rendering Perf**:
  - **Flutter/Dart**: Prefer `const` widgets, `ListView.builder`/`SliverChildBuilderDelegate` for dynamic lists, narrow rebuild scopes (`Consumer`/`BlocSelector`), and `compute()`/`Isolate` for heavy parsing/crypto.
  - **Web**: Virtualize large lists, avoid hot-list inline allocations, keep render bodies pure.
- **Disposal & A11y**: Always `dispose()`/`cancel()`/`abort()` controllers (`TextEditingController`, `AnimationController`, `ScrollController`, `FocusNode`), `StreamSubscription`, `Timer`, and `AbortController`. Use semantic elements (`<button type="button">`, `<label>`/`aria-*`, Flutter `Semantics`).
- **Logic Separation**: Keep API calls, DTO parsing, caching, and domain rules out of render/`build()` methods.