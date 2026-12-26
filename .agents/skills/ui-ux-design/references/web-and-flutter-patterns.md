# Platform Patterns: Web & Flutter (Material 3 / Cupertino)

Read the section matching the target repo stack. Always verify exact framework versions and installed libraries in `CONTEXT.md` / `package.json` / `pubspec.yaml` first.

## 1. Web (React, Next.js, Vue, Svelte, Astro, HTML/CSS, Tailwind, shadcn)

### Reuse & Styling Hygiene
- Reuse the repo's design system primitives (e.g., shadcn/ui, Radix, Headless UI, Ark, MUI) and CSS variables (`@theme`, `:root`) before writing raw components or custom modals.
- Use Tailwind semantic tokens (`bg-background`, `text-foreground`, `text-muted-foreground`, `border-border`, `bg-primary`) or CSS custom properties — avoid raw `bg-purple-600`, arbitrary `text-[13px]` sprawl, or inline `style={{}}` for theme colors.
- Keep `overflow-x-hidden` off `<body>` as a band-aid; fix the actual overflowing child (missing `min-w-0` on flex/grid children is the #1 culprit).

### Layout, Tables & Responsive Reflow
- Always apply `min-w-0` on flex/grid text containers holding truncatable strings (`truncate` / `break-words`).
- Wrap wide data tables in `overflow-x-auto` with sticky header/first column as needed; on mobile, switch either to horizontal scroll with clear hint or a structured summary row — never clip action buttons off-screen.
- Account for sticky headers/footers with `scroll-mt-*` / `scroll-mb-*` so anchor links and keyboard focus remain visible (`WCAG 2.4.11`).
- Test clean reflow at `320px`, `390px` (mobile), `768px` (tablet), and `1280–1440px` (desktop), plus `400%` browser zoom.

### Interaction, Forms & Accessibility
- Real `<button type="button">` for actions, `<a href>` for navigation — never clickable `<div>` or `<span>`.
- Pair every `<input>`, `<select>`, `<textarea>` with a visible `<label htmlFor="...">`; connect errors with `aria-invalid={Boolean(error)}` and `aria-describedby={errorId}` (with `role="alert"` on submit errors only when appropriate).
- Use accessible dialog/drawer primitives with automatic **focus trap**, `Esc` close, backdrop click control, and **focus restoration** to the opener button.
- Show keyboard focus cleanly (`focus-visible:outline-2 focus-visible:outline-offset-2`). Never strip focus outlines globally.
- Add `prefers-reduced-motion: reduce` guard (`motion-safe:` / `motion-reduce:` in Tailwind, `@media (prefers-reduced-motion: reduce)` in CSS).

### Performance & Disposal
- Keep API fetching, DTO mapping, and business rules outside pure presentational components.
- Virtualize large tables/lists (`> 100` heavy rows); optimize images with explicit `width`/`height` or `aspect-*` ratios to prevent CLS (`0.0`).
- Clean up `AbortController`, `ResizeObserver`, `IntersectionObserver`, timers, and window event listeners in effect cleanup / `onUnmounted`.

### Security Note for UI Examples
- Never inject raw untrusted strings via `dangerouslySetInnerHTML`, `v-html`, or `{@html ...}`; rely on framework escaping and validate `href` schemes (`https:`/`http:`/relative only).

## 2. Mobile & Multi-Platform (Flutter / Dart: Material 3 & Cupertino)

### Theme, Tokens & Platform Fidelity
- Centralize tokens in `ThemeData` (`useMaterial3: true`), `ColorScheme.fromSeed(...)` / custom `ColorScheme`, `TextTheme`, and `ThemeExtension` for domain colors (status chips, semantic surfaces). Read via `Theme.of(context)` — zero hardcoded `Color(0xFF...)` or magic font sizes inside widget trees.
- Respect platform conventions:
  - **Material 3 (Android / cross-platform)**: `NavigationBar` (3–5 destinations), `NavigationRail` on tablet/desktop (`>= 600dp`), `FilledButton` (primary) vs `OutlinedButton` / `TextButton` (secondary/tertiary), `SnackBar` for undo/feedback, `showModalBottomSheet` for focused tasks.
  - **Cupertino (iOS feel when applicable)**: `CupertinoNavigationBar`, `CupertinoSlidingSegmentedControl`, adaptive dialogs/switches (`Switch.adaptive`, `CircularProgressIndicator.adaptive`), native back-swipe gesture preserved.
- Wrap top/bottom surfaces in `SafeArea` and handle `MediaQuery.viewInsetsOf(context).bottom` so keyboards never hide active form fields or primary submit buttons (`WCAG 2.4.11`).

### Touch Targets, Typography & Accessibility
- Minimum interactive target size **`48×48dp`** (`MaterialTapTargetSize.padded` / `ConstrainedBox`), never tiny icon buttons crammed next to each other.
- Support system font scaling (`MediaQuery.textScalerOf(context)`) without clipping or `RenderFlex overflow` — wrap text inside `Expanded`/`Flexible` inside `Row`s, allow button labels to wrap or adapt gracefully.
- Apply `FontFeature.tabularFigures()` to numeric metrics, currencies, prices, and timers.
- Wrap meaningful icons/custom gestures in `Semantics(label: ..., button: true)` and mark decorative visuals with `ExcludeSemantics`.
- Respect `MediaQuery.disableAnimationsOf(context)` to simplify transitions when reduced motion is enabled.

### Forms, Lists & State Management
- Use `Form` + `TextFormField` with visible `InputDecoration.labelText`, `helperText`, concise Indonesian/English `validator` returning actionable text, `textInputAction` (`next` / `done`), and `autofillHints` (`WCAG 3.3.7`).
- Build responsive layouts with `LayoutBuilder` / breakpoints (`< 600dp` compact, `600–840dp` medium, `>= 840dp` expanded) — never fixed pixel widths that overflow narrow screens.
- Use `ListView.builder`, `CustomScrollView` + `SliverList.builder`, or `ListView.separated` for dynamic lists (never `Column(children: items.map(...))` for unbounded data).

### Performance & Resource Disposal
- Use `const` constructors everywhere possible to minimize widget rebuild allocations.
- Keep rebuild scopes narrow (`Selector` / `Consumer` / `BlocSelector` / `ref.watch(provider.select(...))`). Offload heavy JSON/crypto parsing to `Isolate.run` / `compute()`.
- Always `dispose()` every `TextEditingController`, `ScrollController`, `AnimationController`, `FocusNode`, `PageController`, and `cancel()` every `StreamSubscription` and `Timer` inside `State.dispose()` (or equivalent lifecycle hook).
- Keep API calls, DTO parsing, caching, and business logic in repositories/controllers/notifiers — never inside `build()`.
