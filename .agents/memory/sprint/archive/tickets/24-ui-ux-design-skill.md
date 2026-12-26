# Ticket #24: Create Modular `ui-ux-design` Skill (UX Flow, Craft, Web/Flutter, Critique)

- **Wave**: `Wave 1` | **Size**: `M` | **Risk Tier**: `Tier 1` | **Quality Tier**: `production`
- **Status**: `done`
- **Blocked by**: `None` | **Unblocks**: `#26`
- **External blocker**: `None`
- **Spec / DDR**: `.agents/memory/specs/ui-ux-design-system.md`, `.agents/memory/discovery/ui-ux-design-system.md`
- **Source Requirements**: `REQ-001`, `REQ-002`, `REQ-003` | **Source Decisions**: `DEC-001`, `DEC-002`, `DEC-003`, `DEC-004`, `DEC-006`, `DEC-007`, `DEC-008` | **Traceability**: `NFR-002`, `NFR-003`, `SEC-001`, `SEC-002`, `ERR-001`

## 1. Outcome, Scope & Settled Decisions (Verbatim From `/grill-me` / DDR)
- **Demoable Outcome**: A new progressive-disclosure skill `.agents/skills/ui-ux-design/` gives agents concrete UX discovery, information architecture, Nielsen's 10 heuristics, WCAG 2.2 AA, contextual typography, `oklch`/semantic tokens, real Do vs Don't anti-slop examples, bilingual ID/EN microcopy, Web + Flutter platform patterns, and desktop+mobile visual self-critique before shipping any UI.
- **Settled Decisions Carried Through**:
  - `DEC-001`, `DEC-007`: Modular progressive disclosure: lean `SKILL.md`, 4 `references/` (`ux-flow-and-heuristics.md`, `visual-craft-and-tokens.md`, `web-and-flutter-patterns.md`, `visual-critique-checklist.md`), and `resources/design-brief-template.md`. Zero new `audit-ui.mjs` script.
  - `DEC-002`: Both Web (React/Next/Vue/Svelte/Astro/HTML/CSS/Tailwind/shadcn) and Mobile (Flutter/Dart Material 3/Cupertino).
  - `DEC-003`: Require Design Brief & UX Flow before UI code; STOP and call `ask_question` with 2–3 concrete product-appropriate directions if missing.
  - `DEC-004`: Visual self-critique via `/browser` or Playwright desktop+mobile screenshots when available; else static audit + honest blocker note.
  - `DEC-006`: Contextual anti-AI-slop by product type (SaaS/operational allows `Geist`, `Plus Jakarta Sans`, `Inter`, `DM Sans` with crisp scale/`tabular-nums`; marketing requires expressive font pairings; universally ban default purple/indigo gradients, card-in-card, excessive glassmorphism, decorative emojis, AI cliché copy) + concrete Do vs Don't examples.
  - `DEC-008`: Natural product-language microcopy (ID/EN — zero stiff clichés like *"Selamat datang kembali!"*, *"Tingkatkan produktivitas Anda"*, *"Elevate"*, *"Seamless"*, *"Unlock"*) + domain-authentic sample data.
- **Out of Scope**: Do NOT edit `AGENTS.md`, `ui-and-dry.md`, or other skills here (`#25`/`#26`). Do NOT add `audit-ui.mjs`.

## 2. User Flow & Ordered Execution Steps
- [x] Step 1: Create `.agents/skills/ui-ux-design/SKILL.md` (`name: ui-ux-design`, `description` `<= 180` chars with `"Don't use for..."` naming `browsing` / `implement`, zero unquoted `: `, `## Decision tree` enforcing Design Brief + `ask_question` gate, links to all 4 `references/` and template).
- [x] Step 2: Create `references/ux-flow-and-heuristics.md` (JTBD, primary task flow, IA/layout selection matrix: data table vs master-detail vs wizard vs dashboard vs editorial, Nielsen 10 heuristics → concrete UI patterns, WCAG 2.2 AA checklist including `2.4.11`, `2.5.7`, `2.5.8`, `3.3.7`, persistent labels, `aria-describedby`) and `references/visual-craft-and-tokens.md` (contextual typography pairings, `oklch`/semantic tokens, spacing/elevation, motion + `prefers-reduced-motion`, concrete Do vs Don't anti-slop table, natural ID/EN microcopy & authentic data examples).
- [x] Step 3: Create `references/web-and-flutter-patterns.md` (Web React/Next/Vue/Svelte/Tailwind/shadcn vs Flutter Material 3/Cupertino, responsive 320px/400% reflow, focus trap/restoration, `dispose()`, perf) and `references/visual-critique-checklist.md` (desktop+mobile `/browser` / Playwright screenshot pass + honest static-audit fallback).
- [x] Step 4: Create `resources/design-brief-template.md` and verify all internal relative links resolve cleanly.

## 3. UI / UX & Anti-Slop Visual Spec
`N/A — authoring the skill documentation itself.`

## 4. Upstream Contracts, Reusable Assets & Exact File Touchpoints
- **Upstream Contracts Consumed**: `None` (`Wave 1`).
- **Reusable Codebase Assets**: `.agents/rules/ui-and-dry.md`, `.agents/skills/browsing/SKILL.md`, `.agents/skills/discover/SKILL.md`.

### Exact File Touchpoints
| Action | File Path | Responsibility |
| :--- | :--- | :--- |
| `CREATE` | `.agents/skills/ui-ux-design/SKILL.md` | Lean workflow + Decision tree + links |
| `CREATE` | `.agents/skills/ui-ux-design/references/ux-flow-and-heuristics.md` | JTBD, IA, Nielsen 10, WCAG 2.2 AA |
| `CREATE` | `.agents/skills/ui-ux-design/references/visual-craft-and-tokens.md` | Typography, `oklch`, anti-slop Do/Don't, ID/EN copy |
| `CREATE` | `.agents/skills/ui-ux-design/references/web-and-flutter-patterns.md` | Platform-aware Web & Flutter craft |
| `CREATE` | `.agents/skills/ui-ux-design/references/visual-critique-checklist.md` | `/browser`/Playwright critique & static fallback |
| `CREATE` | `.agents/skills/ui-ux-design/resources/design-brief-template.md` | Reusable brief for `CONTEXT.md` §4 / spec / ticket |

## 5. Contracts, Invariants & Error Matrix
- **Public Seam**: Skill YAML frontmatter (`name`, `description`) and markdown references.
- **Invariants**: `NFR-002` (`<= 180` chars, zero unquoted `: `), `SEC-001` (zero secrets/CDN/XSS examples), `ERR-001` (all relative links valid).

## 6. Do-Not-Invent Guards & Acceptance Criteria
- **Verification Command**: `npm test && npm run pack:check`
- [x] `AC-01`: **WHEN** `.agents/skills/ui-ux-design/SKILL.md` is inspected, **IT** **SHALL** declare valid frontmatter (`name` `'ui-ux-design'`, `description <= 180` chars with `'Don\'t use for'`, zero unquoted `': '`), a `'## Decision tree'` stopping via `ask_question` when visual direction is missing, and valid links to all 4 `references/` and `design-brief-template.md`.
- [x] `AC-02`: **WHEN** `references/` are read, **THEY** **SHALL** cover Web & Flutter patterns, JTBD/IA/Nielsen 10 heuristics, WCAG 2.2 AA (`2.4.11`, `2.5.7`, `2.5.8`, `3.3.7`, persistent labels, `aria-describedby`), contextual typography, `oklch`/semantic tokens, Do vs Don't anti-slop examples, and natural ID/EN microcopy.
- [x] `AC-03`: **WHEN** `references/visual-critique-checklist.md` is read, **IT** **SHALL** specify desktop + mobile `/browser` or Playwright screenshot critique and an explicit static-audit fallback with honest blocker note when unavailable.

## 7. Completion Proof & Downstream Contracts
- **Post-Ticket Review**: `APPROVE` (Tier 1 in-session `/code-review`) | **Commit SHA**: `pending Wave 1 commit`
- **Verification Output**: `npm test` (`task-496` `exit 0`, `22/22 pass`, `0 fail`), `audit-diff.mjs` (`PASS: 13 files, 0 violations`), `npm run pack:check` (`exit 0`, `92 files`), inline Node AC check (`exit 0`: `descLen=165`, `colonSpace=false`, `dontUseFor=true`, all 5 unique links resolve).
- **Downstream Contracts**: `.agents/skills/ui-ux-design/**` ready for `#26` & `#27`.
- [x] Ran `node .agents/skills/to-tickets/scripts/validate-board.mjs .agents/memory/sprint/STATE.json --sync --check-locks`
