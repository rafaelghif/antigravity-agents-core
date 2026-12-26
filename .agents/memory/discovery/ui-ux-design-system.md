# Discovery Decision Record: Modern UI/UX Design Skill & Anti-Slop Workflow

- **Date**: `2026-12-26`
- **Feature Slug**: `ui-ux-design-system`
- **Baseline Repo**: `@rafaelghif/aac-core@6.7.4` (`HEAD`: `7c237224`)
- **Primary Sources Checked (2026-12-26)**:
  - Repo files: `AGENTS.md` (`3,483 B` / `3,500 B`), `.agents/rules/ui-and-dry.md`, `.agents/skills/{browsing,discover,to-spec,to-tickets,implement,code-review,index-project}/SKILL.md`, `.agents/skills/code-review/references/review-rubric.md`, `.agents/skills/index-project/resources/context-template.md`, `.agents/skills/to-tickets/resources/ticket-template.md`, `tests/aac.test.mjs` (`P1-6`, `P1-7`, `P1-8`, `v6.7.2`, `INV-005`).
  - Web research (`search_web` 2026-12-26): Anti-slop `SKILL.md` frontend design patterns (`oklch`, intentional pairings, banned default tropes, pre-ship self-critique), **WCAG 2.2 AA** (`2.4.11` Focus Not Obscured, `2.5.7` Dragging Alternatives, `2.5.8` Target Size `>= 24x24` / `44x44` touch, `3.3.7` Redundant Entry, `3.3.2` persistent labels, `3.3.1`/`3.3.3` `aria-describedby` errors), and **Nielsen's 10 Usability Heuristics** applied to modern SaaS & mobile apps.

---

## 1. Observed Gaps & Evidence

| Area | Current Repo Reality (`path:line`) | Impact on Generated UI |
| :--- | :--- | :--- |
| No dedicated UI/UX workflow skill | 20 repo skills; zero `ui-ux-design` skill. `.agents/rules/ui-and-dry.md` only fires reactively via `trigger: glob`. | Agent jumps straight into code without UX thinking (JTBD, task flow, IA, navigation, progressive disclosure). |
| Negative-only anti-slop rules | `.agents/rules/ui-and-dry.md:23-32` bans purple gradients/card-in-card/emojis, but lacks positive modern craft (archetype direction, `oklch`/semantic tokens, spacing rhythm, motion + `prefers-reduced-motion`, real Do vs Don't examples). | Output avoids purple gradients yet still looks bland, generic, and structurally awkward. |
| Missing WCAG 2.2 AA & Nielsen heuristics | `ui-and-dry.md:30,41` mentions contrast `4.5:1` and `aria-*`, omitting `24x24`/`44x44` targets, Focus Not Obscured, Dragging alternatives, Redundant Entry, persistent visible labels, Undo vs confirm modal, command palette/shortcuts, inline blur validation. | Generated apps feel clunky, fail real usability, and break keyboard/mobile ergonomics. |
| Missing visual self-critique loop | `.agents/skills/browsing/SKILL.md` covers E2E regression scripts only; `/implement` and `/code-review` do not require opening rendered desktop+mobile views. | Broken alignment, wrapping, contrast, overflow, and sloppy hierarchy ship unnoticed. |
| Missing Design Brief in `CONTEXT.md` §4 | `index-project/resources/context-template.md:42-48` lists tokens/icons/components only — no product personality, aesthetic direction, typography pairing, or density profile. | Every new screen guesses a fresh visual style and drifts from product needs. |
| English-only cliché guidance | `ui-and-dry.md:28` lists English buzzwords (`Elevate`, `Seamless`, `Unlock`), ignoring unnatural Indonesian AI copy (`Selamat datang kembali!`, `Tingkatkan produktivitas Anda`). | Indonesian/bilingual apps get stiff, robotic copy and unrealistic sample data. |
| `AGENTS.md` headroom | `AGENTS.md` is `3,483 / 3,500 B` (`17 B` headroom). | Needs concise wording trim (zero dropped rules) to add a `/ui-ux-design` pointer cleanly. |

---

## 2. Settled `/grill-me` Decisions (`DEC-###`, Verbatim)

| ID | Exact User Decision | Rejected Alternative(s) | Scope / Constraint |
| :--- | :--- | :--- | :--- |
| `DEC-001` | Add 1 new skill `.agents/skills/ui-ux-design/` (lean `SKILL.md` + modular `references/` + `resources/`) **AND** upgrade `.agents/rules/ui-and-dry.md`, `discover`, `to-spec`, `to-tickets`, `implement`, `code-review`, `review-rubric.md`, `index-project`, `browsing`, and `CONTEXT.md` §4 (template + repo docs). | Adding only a standalone skill without updating rules/workflow; expanding only `ui-and-dry.md` with no skill. | Full end-to-end UX/UI quality loop. |
| `DEC-002` | Cover **both** Web (React/Next.js/Vue/Svelte/Astro/HTML/CSS/Tailwind/shadcn) **AND** Mobile (Flutter/Dart Material 3/Cupertino) with platform-aware guidance inside `references/`. | Web-only or Flutter-only focus. | Maintain full cross-platform fidelity. |
| `DEC-003` | Require a **Design Brief & UX Flow** before writing UI code. If a project/screen lacks visual direction, information density, or primary user flow, the agent MUST **STOP and call `ask_question`** offering 2–3 concrete product-appropriate directions (never generic templates). | Auto-picking a default neutral SaaS preset without asking; requiring mandatory ASCII wireframes for trivial 1-component tweaks. | Preserves `AGENTS.md` Zero Guessing rule. |
| `DEC-004` | Require **visual self-critique** via `/browser` (or Playwright desktop + mobile screenshots) during `/implement` & `/code-review` whenever a dev server / browser is available; when unavailable, require static audit + an honest blocker note in review evidence. | Making `/browser` hard-fail when no browser/server exists; relying purely on static code review. | Honest verification evidence, zero silent skipping. |
| `DEC-005` | Tighten minor wording in `AGENTS.md` **without dropping any governance rule** so it remains strictly `< 3,500 B` while adding 1 brief pointer to `/ui-ux-design`. Expand `.agents/rules/ui-and-dry.md` `globs` (adding `*.scss`, `*.css`, `app/**`, `tailwind.config.*`, `theme.*` — zero brace `{}` syntax). | Leaving `AGENTS.md` without a `/ui-ux-design` pointer; raising the `3,500 B` ceiling in `P1-6`. | `P1-6` `AGENTS.md < 3,500 B` & zero brace globs stay enforced. |
| `DEC-006` | Apply **contextual anti-AI-slop rules by product type**: operational/SaaS apps may use ultra-legible sans-serifs (`Geist`, `Plus Jakarta Sans`, `Inter`, `DM Sans`) with crisp scale/weight contrast & `tabular-nums`; marketing/landing pages require expressive font pairings. Universally ban default purple/indigo gradients, card-in-card nesting, excessive glassmorphism, decorative emojis, and AI cliché copy across ALL product types. Include concrete Do vs Don't examples. | Globally banning `Inter`/`Roboto`/`system-ui` even on dense SaaS tables; loose suggestions with no clear bans. | Balances visual craft with real-world legibility. |
| `DEC-007` | Structure `.agents/skills/ui-ux-design/` with modular progressive disclosure: lean `SKILL.md`, 4 `references/` (`ux-flow-and-heuristics.md`, `visual-craft-and-tokens.md`, `web-and-flutter-patterns.md`, `visual-critique-checklist.md`), and 1 `resources/design-brief-template.md` (stored in `CONTEXT.md` §4 / spec / ticket). No extra static auditor script (`audit-ui.mjs`) in this sprint. | One monolithic `SKILL.md`; single tiny checklist losing Web vs Flutter depth; adding a brittle regex `audit-ui.mjs` wrapper. | Keeps AAC's lean script philosophy intact (4 scripts only). |
| `DEC-008` | Require natural **product-language microcopy** (e.g., natural Bahasa Indonesia / English — zero stiff translated AI clichés like *"Selamat datang kembali!"*, *"Tingkatkan produktivitas Anda"*, *"Elevate"*, *"Seamless"*, *"Unlock"*) plus realistic domain-authentic sample data when prototyping or seeding UI states. | English-only copywriting rules. | Matches bilingual real-world product needs. |
| `DEC-009` | Archive completed sprint `#15`–`#23` first (done at `7c237224`). Plan a **minor version bump to `6.8.0`** in lockstep (`package.json`, `bin/cli.mjs`, `install.sh`, `install.ps1`, `README.md`, `CHANGELOG.md`, `SECURITY.md`, `CONTEXT.md`) in the closing sprint ticket `#28` (do NOT commit/tag/push without explicit user authorization). | Staying at `6.7.4` after adding a new skill and minor feature set. | `INV-005` version lockstep passes at `6.8.0` after `#28`. |

---

## 3. Non-Blocking Assumptions & Open Questions

| ID | Type | Statement | Validation / Trigger | Status |
| :--- | :--- | :--- | :--- | :--- |
| `ASM-001` | `assumption` | Adding 1 skill (`ui-ux-design`, description `<= 180` chars) keeps total repo skill descriptions well under `6,000` chars (`3,057 + ~170 ≈ 3,227` chars). | Verified by `tests/aac.test.mjs` `P1-6`. | `assumed` |
| `ASM-002` | `assumption` | Expanding `ui-and-dry.md` globs stays brace-free and `< 24,000` bytes. | Verified by `tests/aac.test.mjs` `P1-6`. | `assumed` |
| `OQ-001` | `question` (non-blocking) | Should a live matched visual benchmark (comparing a sample prompt before/after `6.8.0` in `/browser`) be run after `#28`? | Optional user-directed smoke test post-`#28`. | `deferred` |
