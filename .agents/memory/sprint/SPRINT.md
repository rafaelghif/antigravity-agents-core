# Sprint Board: Modern UI/UX Design Skill & Anti-Slop Workflow

- **Feature**: `ui-ux-design-system` | **Spec**: `.agents/memory/specs/ui-ux-design-system.md` (`READY FOR TICKETS`) | **State**: `.agents/memory/sprint/STATE.json` (canonical) | **Handover**: `.agents/memory/sprint/HANDOFF.md`
- **Sprint Goal**: Add a modular `ui-ux-design` skill and upgrade `AGENTS.md`, `ui-and-dry.md`, workflow skills/templates, docs, tests, and lockstep version `6.8.0` to eliminate AI-slop and enforce modern UX, WCAG 2.2 AA, Nielsen heuristics, bilingual copy, and visual self-critique across Web and Flutter.
- **Board Status**: `READY`
- **Verification Command**: `npm test && npm run pack:check`
- **Sync & Unblock**: `node .agents/skills/to-tickets/scripts/validate-board.mjs .agents/memory/sprint/STATE.json --sync --check-locks`
- **Quick Resume Query**: `node .agents/skills/to-tickets/scripts/validate-board.mjs .agents/memory/sprint/STATE.json --resume`
- **Ticket Brief Query**: `node .agents/skills/to-tickets/scripts/validate-board.mjs .agents/memory/sprint/STATE.json --brief=#24`
- **Previous Boards**: Archived at `.agents/memory/sprint/archive/enterprise-readiness-SPRINT.md` (`#01`–`#08`), `polyglot-token-harness-SPRINT.md` (`#09`–`#14`), and `antigravity-v2-alignment-SPRINT.md` (`#15`–`#23`).

## 1. Active Decisions & Constraints Snapshot
- `DEC-001`–`DEC-002`: New modular `.agents/skills/ui-ux-design/` + upgrade `ui-and-dry.md`, `AGENTS.md`, workflow skills, templates, and docs; cover **both** Web and Flutter/Dart.
- `DEC-003`–`DEC-004`: Mandatory Design Brief & UX Flow (STOP with 2–3 directions via `ask_question` if missing); visual self-critique via `/browser` or Playwright desktop+mobile screenshots (or static audit + honest blocker note).
- `DEC-005`–`DEC-008`: `AGENTS.md < 3,500 B` (zero dropped rules), brace-free expanded `ui-and-dry.md` globs, contextual typography, `oklch`/semantic tokens, Do vs Don't anti-slop, natural ID/EN microcopy & authentic data, zero new `audit-ui.mjs` script.
- `DEC-009`: Plan lockstep minor release bump to **`6.8.0`** in `#28`; no unrequested commit/tag/push.

## 2. Ticket Queue (DAG)

| Wave | Ticket | Title | Status | Blocked By | Notes / Owner |
| :--- | :--- | :--- | :---: | :--- | :--- |
| `Wave 1` | [`#24`](tickets/24-ui-ux-design-skill.md) | Create Modular ui-ux-design Skill (UX Flow, Craft, Web/Flutter, Critique) | `ready` | `None` | Tier 1 |
| `Wave 1` | [`#25`](tickets/25-ui-rule-and-agents-pointer.md) | Upgrade ui-and-dry.md Rule & Add /ui-ux-design Pointer in AGENTS.md | `ready` | `None` | Tier 1 |
| `Wave 2` | [`#26`](tickets/26-workflow-skills-and-templates.md) | Integrate UI/UX Flow, Templates & Visual Critique Across Workflow Skills | `blocked` | `#24, #25` | Tier 1 |
| `Wave 3` | [`#27`](tickets/27-tests-and-docs-parity.md) | Update P1-6 Tests (21 Skills), CONTEXT.md, README.md & Skill Directory | `blocked` | `#26` | Tier 1 |
| `Wave 4` | [`#28`](tickets/28-version-6-8-0-and-final-audit.md) | Bump Version to 6.8.0 Lockstep, Tier 2 Audit & Sprint Handover | `blocked` | `#27` | Tier 2 |

## 3. Traceability Matrix

| Source ID | Requirement / Budget / Threat | Ticket(s) | Public Seam | Test(s) | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `REQ-001` | Modular `ui-ux-design/SKILL.md` + `design-brief-template.md` | `#24` | `.agents/skills/ui-ux-design/SKILL.md`, `resources/` | `tests/aac.test.mjs` (`P1-6`, `P1-7`, `ui-ux`) | `covered` |
| `REQ-002` | `ux-flow-and-heuristics`, `visual-craft-and-tokens`, `web-and-flutter-patterns` | `#24` | `.agents/skills/ui-ux-design/references/*` | `tests/aac.test.mjs` (`P1-7`, `ui-ux`) | `covered` |
| `REQ-003` | `visual-critique-checklist.md` | `#24` | `.agents/skills/ui-ux-design/references/visual-critique-checklist.md` | `tests/aac.test.mjs` (`P1-7`, `ui-ux`) | `covered` |
| `REQ-004` | Upgraded `ui-and-dry.md` + `AGENTS.md` pointer | `#25` | `AGENTS.md`, `.agents/rules/ui-and-dry.md` | `tests/aac.test.mjs` (`P1-6`, `v6.7.2`, `ui-ux`) | `covered` |
| `REQ-005` | `discover`, `to-spec`, `to-tickets`, `index-project` + 3 templates | `#26` | Workflow skills & templates | `tests/aac.test.mjs` (`P1-6`, `P1-7`, `P1-8`, `ui-ux`) | `covered` |
| `REQ-006` | `implement`, `code-review`, `review-rubric.md`, `browsing` | `#26` | Review & visual critique loop | `tests/aac.test.mjs` (`P1-6`, `P1-8`, `ui-ux`) | `covered` |
| `REQ-007` | `tests/aac.test.mjs` (21 skills), `CONTEXT.md`, `README.md`, `skill-directory.md` | `#27` | Tests & docs | `npm test && npm run pack:check` | `covered` |
| `REQ-008` | Lockstep bump `6.8.0` + Tier 2 final audit | `#28` | Release manifests/docs | `npm test && npm run pack:check`, `audit-diff.mjs`, `validate-board.mjs` | `covered` |
| `INV-001` | `AGENTS.md < 3,500 B`, zero dropped rules | `#25` | `AGENTS.md` | `tests/aac.test.mjs` (`P1-6`, `v6.7.2`) | `covered` |
| `INV-002` | Valid frontmatter, desc `<= 180`, total `< 6,000`, brace-free globs | `#25`, `#27` | Rules & skills | `tests/aac.test.mjs` (`P1-6`) | `covered` |
| `INV-003` | `implement` free of `invoke_subagent`/`wave-execute`; valid links | `#26`, `#27` | Skills & markdown | `tests/aac.test.mjs` (`P1-7`, `P1-8`) | `covered` |
| `INV-004` | Version lockstep `6.8.0` after `#28` | `#28` | Release files | `tests/aac.test.mjs` | `covered` |
| `NFR-001` | `AGENTS.md < 3,500 B` | `#25` | `AGENTS.md` | `tests/aac.test.mjs` | `covered` |
| `NFR-002` | Skill descriptions `<= 180`, total `< 6,000` | `#24`, `#27` | `.agents/skills/*/SKILL.md` | `tests/aac.test.mjs` (`P1-6`) | `covered` |
| `NFR-003` | Rules `< 24,000 B`, 0 runtime deps | `#24`, `#25` | `.agents/rules/*`, `package.json` | `tests/aac.test.mjs` | `covered` |
| `SEC-001` | Zero secrets/CDNs/XSS examples | `#24` | `ui-ux-design` | `audit-diff.mjs` | `covered` |
| `SEC-002` | Preserve `browsing` domain allowlist note | `#24`, `#26` | `browsing/SKILL.md` | `code-review` | `covered` |
| `ERR-001` | Broken link / invalid frontmatter fails gate | `#24`, `#26`, `#27` | Markdown & frontmatter | `tests/aac.test.mjs` (`P1-6`, `P1-7`) | `covered` |
| `ERR-002` | Version mismatch fails lockstep check | `#28` | Release files | `tests/aac.test.mjs` | `covered` |

## 4. Session Handover Log

| Date | Ticket | Snapshot / SHA | Checks Verified | Next Ticket |
| :--- | :--- | :--- | :--- | :--- |
| `2026-12-26` | `Initialized` | `7c237224` | Pending `validate-board --spec` | `#24` |

## 5. Completion Gate & Lifecycle

- **Transitions**: `blocked → ready → in-progress → in-review → done`. `STATE.json` is canonical; run `validate-board.mjs .agents/memory/sprint/STATE.json --sync --check-locks` (drop `--check-locks` only if untracked) after every status change to mirror `SPRINT.md` + ticket `**Status**:` lines and auto-unblock dependents.
- **Fresh-Context-Per-Ticket Default**: Finish 1 verified ticket per fresh session (`#24` → `#25` → `#26` → `#27` → `#28`).
