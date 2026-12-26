# UX Flow, Information Architecture, Nielsen Heuristics & WCAG 2.2 AA

Read this before choosing a screen layout, navigation model, form structure, or interaction pattern.

## 1. UX Discovery Before Pixels (JTBD → Task Flow)

Answer four questions before opening a UI file:
1. **Who & What Job (JTBD)**: What real decision or task brings the user to this screen right now?
2. **Primary Action (Single Focus)**: What is the *one* action that defines success on this screen? Every other control is visually subordinate.
3. **Failure & Recovery Path**: What happens on empty data, bad input, slow network, partial permission, or accidental destructive click?
4. **Frequency & Skill**: Daily power tool (keyboard-first, compact density, quick filters, saved views) vs occasional consumer flow (guided steps, generous breathing room, plain-language prompts)?

For multi-step flows, map the happy path and the two likeliest error exits concisely:
`Entry → Scan / Filter → Primary Action → Optimistic or Pending State → Confirm / Undo / Next Step`

## 2. Information Architecture & Layout Selection Matrix

Pick the layout that serves the task — never default to a 3-column card grid.

| User Task | Right Layout Pattern | Avoid |
| :--- | :--- | :--- |
| Compare, sort, bulk-edit many records | Dense **data table** with sticky header, right-aligned `tabular-nums`, inline filters, row actions | Card grid that hides key fields and forces scrolling |
| Browse list + inspect/edit details rapidly | **Master-detail split pane** (collapsible drawer/route on mobile) | Full-page reload or nested modal on every row click |
| Complete multi-part unfamiliar setup | **Focused wizard / stepper** with progress indicator, draft save, back navigation | One 40-field scrollable wall of inputs |
| Monitor health & spot anomalies | **KPI band + exception queue + 1–2 decision charts** | 12 equal-weight rainbow stat cards with zero priority |
| Chronicle events, approvals, audits | **Chronological timeline / activity feed** with actor, timestamp, diff/reason | Unsorted bullet lists without status cues |
| Explain product value & convert | **Asymmetric editorial flow** (strong hero claim, real visual proof, scannable sections, focused CTA) | Symmetrical 3-icon buzzword row + purple gradient hero |
| Mobile quick capture / navigation | **Bottom nav (3–5 core destinations) / sheet / thumb-zone CTA** | Desktop sidebar shrunk into a hamburger overload |

**Progressive disclosure**: Keep primary controls visible; place rare filters, bulk settings, raw metadata, and advanced options behind expandable sections, tabs, popovers, or drawers so the default view stays calm.

## 3. Nielsen's 10 Usability Heuristics → Concrete UI Patterns

| # | Heuristic | Concrete Implementation Rule |
| :---: | :--- | :--- |
| 1 | Visibility of system status | Show inline upload/save progress, skeleton matching layout, crisp pending button states, and clear sync/last-updated timestamps. |
| 2 | Match system and real world | Use the user's domain terms and product language (e.g., *Tagihan Jatuh Tempo* / *Overdue Invoices*, not *Entity State: EXPIRED*). |
| 3 | User control and freedom | Prefer **Undo toast** (5–8 s) for reversible deletes/archives; clear Cancel/Back links and `Esc` to close drawers/modals. |
| 4 | Consistency and standards | Keep icon meanings, primary button placement, date/currency formats, and keyboard shortcuts uniform across every screen. |
| 5 | Error prevention | Disable impossible states with a short reason, constrain date/number inputs, format masks gently, and require typed confirmation only for irreversible high-blast actions. |
| 6 | Recognition rather than recall | Use **persistent visible labels** (never placeholder-only labels), show recent searches/selections, and display unit/format hints (`Rp`, `UTC+7`, `YYYY-MM-DD`). |
| 7 | Flexibility and efficiency | Add search/filter shortcuts, command palette (`Cmd/Ctrl+K`) on power apps, bulk actions, and sensible smart defaults. |
| 8 | Aesthetic and minimalist design | Remove redundant borders, decorative badges, repeated headings, and helper text that merely repeats the label. |
| 9 | Recognize, diagnose, recover from errors | Validate **on blur** (not mid-keystroke hostility) and on submit. State what went wrong and how to fix it right next to the field (`aria-describedby` / `errorText`). |
| 10 | Help and documentation | Inline short hints, empty-state explanation with 1 next action, and contextual tooltips only for genuinely non-obvious terms. |

## 4. WCAG 2.2 AA Practical Checklist

Every generated Web or Flutter interface must satisfy these standards:

- **Contrast (`1.4.3`, `1.4.11`)**: `>= 4.5:1` for normal body text, `>= 3:1` for large text (`>= 18pt`/`24px` or `>= 14pt` bold), icons, form borders, and active focus rings. Never convey status by color alone — pair color with text or icon.
- **Reflow & Resize (`1.4.4`, `1.4.10`)**: Clean single-column reflow at `320px` CSS width / `400%` zoom with zero horizontal page scroll (except genuinely 2D data like wide tables inside scroll containers).
- **Focus Visible & Focus Not Obscured (`2.4.7`, `2.4.11`)**: Distinct `:focus-visible` ring (never `outline: none` without a visible replacement). Focused elements must **not** be hidden behind sticky headers, bottom bars, cookie banners, or floating FABs (`scroll-margin-top`/`bottom` or `SafeArea` + `scrollPadding`).
- **Keyboard & Dialogs (`2.1.1`, `2.1.2`)**: Full Tab/Shift+Tab/Enter/Space/Escape navigation; trap focus inside open modals/drawers and restore focus to the trigger on close.
- **Dragging Alternatives (`2.5.7`)**: Any drag-and-drop, slider, or reorder interaction must offer a single-pointer/keyboard alternative (e.g., Move Up/Down menu, numeric input, button arrows).
- **Target Size (`2.5.8`)**: Minimum `24×24px` CSS hit target on Web desktop (`>= 44×44px` CSS / `48×48dp` Material recommended for touch/mobile controls), with spacing so adjacent actions never cause mis-taps.
- **Labels & Errors (`3.3.1`, `3.3.2`, `3.3.3`)**: Every input has a **persistent visible `<label>`** (or Flutter `labelText` / `Semantics`). Error text links programmatically via `aria-describedby` + `aria-invalid="true"` (or `InputDecoration.errorText`) and gives concrete correction guidance.
- **Redundant Entry (`3.3.7`)**: Never ask users to re-type information already supplied in the same session/flow — auto-fill, pre-select, or carry it forward (e.g., shipping → billing checkbox).
- **Reduced Motion (`2.3.3`)**: Respect `prefers-reduced-motion: reduce` / `MediaQuery.disableAnimationsOf(context)`; disable parallax/bounce/continuous spinners when reduced motion is active.
- **Semantic Structure**: One `<h1>` per page, ordered heading levels, real `<button>`/`<a>`/`<nav>`/`<main>`/`<table>` elements, `alt=""` for decorative images, descriptive `alt` for meaningful visuals.

## 5. Required UI State Matrix

Every data-driven screen/view should explicitly design all six states:
1. **Loading**: Layout-matching skeleton (preserve column widths/heights to avoid CLS) — not a lone centered spinner when structure is known.
2. **Empty**: Domain-specific reason + short guidance + **1 clear primary CTA** (distinguish "no records yet" from "no filter matches — Reset filters").
3. **Validation Error**: Inline next to offending field; preserve user input; focus first invalid field on submit.
4. **Server / Offline Error**: Honest plain-language message, preserve unsaved work, clear **Retry** button (never blank screen or raw stack trace).
5. **Disabled / In-Flight**: Lock submit button during mutation, show subtle progress label (*"Menyimpan…"* / *"Saving…"*), prevent double submission.
6. **Responsive / Edge Copy**: Long names, zero/huge numbers, missing avatars, multi-line Indonesian/German labels wrap or truncate cleanly without clipping actions.
