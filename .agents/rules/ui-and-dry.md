---
trigger: glob
globs: "*.tsx, *.jsx, *.vue, *.svelte, *.astro, *.html, *.css, *.scss, *.dart, **/components/**, **/widgets/**, **/screens/**, **/pages/**, **/ui/**, **/app/**, **/features/**"
description: "Web & Dart/Flutter UI DRY rules: Reuse->Extend->Compose->Create, design tokens, UI states, disposal, and rendering perf."
---

# UI, Shared Components & Frontend/Mobile DRY Rules

## 1. Pre-UI Discovery Gate

Before writing UI components, widgets, screens, or styles:
1. Check `CONTEXT.md` §4–5 and the manifest (`package.json`, `pubspec.yaml`) for the active UI kit, theme system, icons, state manager, and HTTP client.
2. Search existing UI folders (`components/`, `widgets/`, `shared/`, `design-system/`, `theme/`, `hooks/`, `features/`, `screens/`, `pages/`, `app/`) and read real primitive/theme exports so props and tokens match verified code.

## 2. Reuse Hierarchy

1. **Reuse First**: Import existing primitives, layout wrappers, form controls, icon packs, and formatters.
2. **Extend Second**: Add optional backward-compatible props/variants instead of cloning into `CustomModal.tsx` or `CustomPrimaryButton.dart`.
3. **Compose Third**: Assemble views from existing primitives; extract repeated cards/items/filters into shared parameterized components.
4. **Create Last**: Create a new shared component/widget only after search proves no existing primitive covers it.

## 3. Design Tokens, States & Rendering Performance

- **Tokens & Icons**: Never hardcode hex colors (`#123456` / `Color(0xFF...)`), magic spacing/font sizes, or inline SVGs when theme tokens (`Theme.of(context).colorScheme`/`TextTheme`, CSS variables, Tailwind scales) or icon libraries exist. Match the repo's styling/state paradigm.
- **UI State Matrix**: Explicitly handle loading, empty, validation error, server/offline error, and disabled in-flight states (no double-submit); call `ask_question` only if behavior is undefined.
- **Rendering Perf**:
  - **Flutter/Dart**: Prefer `const` widgets, `ListView.builder`/`SliverChildBuilderDelegate` for dynamic lists, narrow rebuild scopes (`Consumer`/`BlocSelector`), and `compute()`/`Isolate` for heavy parsing/crypto.
  - **Web**: Virtualize large lists, avoid hot-list inline allocations, keep render bodies pure.
- **Disposal & A11y**: Always `dispose()`/`cancel()`/`abort()` controllers (`TextEditingController`, `AnimationController`, `ScrollController`, `FocusNode`), `StreamSubscription`, `Timer`, and `AbortController`. Use semantic elements (`<button type="button">`, `<label>`/`aria-*`, Flutter `Semantics`).
- **Logic Separation**: Keep API calls, DTO parsing, caching, and domain rules out of render/`build()` methods.
