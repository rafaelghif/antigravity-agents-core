# Visual Self-Critique Checklist (Desktop + Mobile & Static Fallback)

Run this critique after completing UI edits during `/implement` and `/code-review` before marking a ticket `done`.

## 1. Execution Mode (Never Skip Silently)

1. **Preferred — Live Rendered Inspection (`/browser` or Playwright)**:
   - Use when a dev server, preview build, or Flutter web build can run locally and `/browser` or Playwright is available.
   - Verify the server responds on `localhost` / `127.0.0.1` before navigating (respect domain allowlist policies for non-local URLs).
   - Capture and inspect **at least 2 viewports**:
     - **Desktop**: `1440×900` (and `1280×720` if dense tables/navbars sit near breakpoints)
     - **Mobile**: `390×844` (plus spot-check `320px` width or `400%` zoom for key forms/headers)
   - Exercise key interactive states (empty/no-results, form validation error, modal/drawer open, dark mode if supported).
   - Check browser console / network: zero `console.error`, zero hydration warnings, zero failed asset/API 4xx–5xx responses (unless intentionally testing an error state).
2. **Fallback — Static Audit + Honest Blocker Note**:
   - Use **only** when no dev server, simulator/emulator, or browser tooling is available in the current environment (or for pure Flutter mobile when no device/web target exists).
   - Inspect markup/widget tree, CSS/Tailwind classes, theme tokens, responsive breakpoints, `min-w-0`/`Expanded`, semantics, and states directly from source.
   - Record an **explicit honest blocker note** in verification/review evidence (e.g., `"Live /browser critique skipped: no local browser / running simulator in CLI environment; static audit completed across tokens, states, and WCAG 2.2 AA"`). Never claim screenshots were inspected if they were not.

## 2. 10-Point Visual & UX Critique Rubric

Score every rendered screen (or static file) against these 10 checks. Fix every **`FAIL`** before finishing:

| # | Dimension | Pass Criteria | Fix Direction |
| :---: | :--- | :--- | :--- |
| 1 | **First-Glance Clarity (5-Second Test)** | Purpose, primary metric/content, and **1 dominant primary CTA** are unmistakable within 5 seconds. | Remove competing shiny buttons; tighten headline & focal contrast. |
| 2 | **Anti-AI-Slop Check** | Zero default purple/indigo gradients, card-in-card nesting, stacked glassmorphism, decorative emojis, or 3-col icon-blurb filler. | Flatten nested borders to whitespace + `1px` hairlines; align layout to real workflow. |
| 3 | **Typography & Scanability** | Intentional font pairing for archetype, clear size/weight step contrast, `<= 65ch` prose, right-aligned `tabular-nums`, crisp leading. | Increase contrast between title/body/meta; swap uniform weights for purposeful hierarchy. |
| 4 | **Color & Contrast (`WCAG 2.2 AA`)** | Semantic tokens only; `>= 4.5:1` body, `>= 3:1` large/UI; status uses icon/text + color; balanced 60-30-10 surfaces. | Darken muted text, remove raw hex, add status labels. |
| 5 | **Alignment, Spacing & Rhythm** | Consistent `4/8px` grid; optical alignment across columns, icons, and baselines; clear Proximity grouping. | Fix uneven padding, jagged card heights, cramped action rows. |
| 6 | **Responsive & Overflow** | Zero horizontal page overflow, zero clipped buttons/text, zero truncated Indonesian/English labels hiding meaning; `320px` reflow works. | Add `min-w-0`/`Expanded`, wrap wide tables in scroll container, stack split panes. |
| 7 | **Targets, Focus & Keyboard** | `>= 24×24px` desktop / `>= 44×44px` (`48dp` Flutter) touch targets; visible focus ring; nothing hidden behind sticky headers/bars (`2.4.11`). | Pad icon buttons, add `scroll-mt-*`/`SafeArea`, fix modal focus trap/restore. |
| 8 | **All 6 UI States** | Loading skeleton, empty (+ 1 CTA), inline blur validation error, server/offline retry, disabled in-flight lock, and edge copy all handled. | Add missing states; replace raw alert boxes or lone spinners. |
| 9 | **Copy & Sample Data Realism** | Natural product-language ID/EN copy (zero stiff AI clichés) and authentic varied domain sample data (no `John Doe`/`Lorem ipsum`). | Rewrite buzzwords into concrete verbs and real domain values. |
| 10 | **Motion & Resource Hygiene** | Purposeful subtle transitions (`transform`/`opacity`), `prefers-reduced-motion` / `disableAnimationsOf`, zero CLS shift, all controllers disposed. | Remove bounce/excess animation; add reduced-motion guard and `dispose()`. |

## 3. Critique Evidence Snippet (Include in Review Output)

```markdown
- **Visual Critique**: `<LIVE (/browser | Playwright 1440×900 + 390×844) | STATIC FALLBACK — reason>`
- **Checked Screens / States**: `<list routes/widgets + empty/error/modal states>`
- **Issues Found & Fixed**: `<0 or bullet list of fixes applied>`
- **Console / Network Errors**: `<0 or exact blocker>`
```
