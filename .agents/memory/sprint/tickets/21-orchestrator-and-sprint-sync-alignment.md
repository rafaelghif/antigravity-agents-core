# Ticket #21: Orchestrator, Sandbox & Single-Source Sprint Sync Alignment

- **Wave**: `Wave 3` | **Size**: `M` | **Risk Tier**: `Tier 1` | **Quality Tier**: `production`
- **Status**: `done`
- **Blocked by**: `#15, #16, #17, #19, #20` | **Unblocks**: `#23`
- **External blocker**: `None`
- **Spec / DDR**: `.agents/memory/specs/antigravity-v2-alignment.md`, `.agents/memory/discovery/antigravity-v2-alignment.md`
- **Source Requirements**: `REQ-007` | **Source Decisions**: `DEC-007` | **Traceability**: `NFR-003`

## 1. Outcome, Scope & Settled Decisions (Verbatim From `/grill-me` / DDR)
- **Demoable Outcome**: Agents spend fewer manual tool calls on sprint bookkeeping by editing `STATE.json` once and syncing `SPRINT.md` + ticket headers deterministically via `validate-board.mjs --sync --check-locks`, `AGENTS.md` uses cleaner positive-first phrasing (`< 3,500 B`, zero dropped rules), and `implement/SKILL.md` aligns cleanly with **Antigravity Orchestrator** (Neon/Carbon planner + Helium executor + 2-fail re-plan) and native **Terminal Sandbox + `Deny > Ask > Allow`**.
- **Settled Decisions Carried Through (DO NOT DROP OR PARAPHRASE)**:
  - `DEC-007`: Align `AGENTS.md` (staying strictly `< 3,500` bytes with zero dropped governance rules, shifting avoidable negations to positive targets), `implement/SKILL.md`, `to-tickets/SKILL.md`, and `.agents/rules/git-and-context.md` with: (a) **Antigravity Orchestrator** (Neon/Carbon planner + Helium executor + 2-fail re-plan), (b) **single-source-of-truth sprint transitions** (`STATE.json` edited once, `validate-board.mjs --sync` auto-syncs `SPRINT.md` and ticket `**Status**:` headers), and (c) native **Terminal Sandbox + `Deny > Ask > Allow`** layered ahead of regex guards.
- **In Scope**:
  - `AGENTS.md` (polish negations → positive targets, keep every required invariant & `< 3,500 B`).
  - `.agents/skills/implement/SKILL.md` (single-source `STATE.json` + `--sync`, Orchestrator + Sandbox alignment; NEVER mention `invoke_subagent` or `wave-execute` — enforced by `P1-8`!).
  - `.agents/skills/to-tickets/SKILL.md` (`STATE.json` canonical + `--sync` mirrors `SPRINT.md` & ticket headers).
  - `.agents/rules/git-and-context.md` (rule #9 aligned to `STATE.json` single-source + `--sync --check-locks`).
  - Focused assertions in `tests/aac.test.mjs`.
- **Out of Scope / Do-Not-Touch**:
  - Do NOT remove `SPRINT.md` or break legacy `SPRINT.md`-only fallback in `validate-board.mjs`.
  - Do NOT remove any invariant checked by `tests/aac.test.mjs` (`P1-6` lines 967–980, `P1-8`, `v6.7.2`, `v6.7.3`).
  - Do NOT mention `invoke_subagent` or `wave-execute` inside `implement/SKILL.md` (explicit `assert.doesNotMatch` in `P1-8`!).

## 2. User Flow & Ordered Execution Steps
- **Happy Path Flow**: Agent starting a ticket updates status in `STATE.json` → runs `validate-board.mjs .agents/memory/sprint/STATE.json --sync --check-locks` → `SPRINT.md` and ticket `**Status**:` headers mirror automatically (no 3-file manual editing!). Orchestrator runs read-only planning (Neon/Carbon) → executes edits/tests (Helium) → re-plans automatically after 2 failures.
- **Edge & Failure Flows**: If `STATE.json` is not yet tracked in Git (initial bootstrap), drop `--check-locks` on first sync; once tracked, keep `--check-locks`.
- **Execution Checklist**:
  - [x] Step 1: Check `tests/aac.test.mjs` lines 967–980 & 1190–1205 before editing `AGENTS.md` / `implement/SKILL.md` so zero regex assertions break.
  - [x] Step 2: Refine `AGENTS.md` (shift avoidable negations to positive targets, note `STATE.json` → `--sync` and Orchestrator/Sandbox posture, keep ALL tested phrases and `< 3,500 B`).
  - [x] Step 3: Update `.agents/skills/implement/SKILL.md`, `.agents/skills/to-tickets/SKILL.md`, and `.agents/rules/git-and-context.md` to establish `STATE.json` as canonical write target synced via `validate-board.mjs --sync --check-locks` (preserving legacy `SPRINT.md` compatibility), plus concise Orchestrator (Neon/Carbon planner, Helium executor, 2-fail re-plan) & Terminal Sandbox (`Deny > Ask > Allow`) note in `implement/SKILL.md`.
  - [x] Step 4: Add assertions in `tests/aac.test.mjs` confirming single-source `STATE.json` sync across all 3 files and Orchestrator/Sandbox phrasing in `implement/SKILL.md`. Run `npm test && node .agents/skills/implement/scripts/audit-diff.mjs`.

## 3. UI / UX & Anti-Slop Visual Spec
`N/A — no UI`.

## 4. Upstream Contracts, Reusable Assets & Exact File Touchpoints
- **Upstream Contracts Consumed**: `#15`, `#16`, `#17`, `#19`, `#20` (completed hooks/subagents/skill descriptions).
- **Reusable Codebase Assets (`path:symbol`)**: `.agents/skills/to-tickets/scripts/validate-board.mjs` (`--sync`, `--check-locks`, `updateSprintBoardMarkdown`, `updateTicketStatusInMarkdown`).
- **Config & Structured Logger Seams**: `N/A — governance prose/procedures`.
- **Callers Checked (`rg -n`)**: `tests/aac.test.mjs` (`P1-6` lines 955–981, `P1-8` lines 1159–1200, `v6.7.2` lines 2357–2380, `v6.7.3`).

### Exact File Touchpoints
| Action | File Path | Symbols / Exports | Responsibility |
| :--- | :--- | :--- | :--- |
| `MODIFY` | `AGENTS.md` | Always-on constitution | Positive-first clarity, `< 3,500 B`, zero dropped rules |
| `MODIFY` | `.agents/skills/implement/SKILL.md` | Phases 1 & 3 | Single-source `STATE.json` sync, Orchestrator + Sandbox alignment |
| `MODIFY` | `.agents/skills/to-tickets/SKILL.md` | Workflow §4 | Clarify `STATE.json` canonical + `--sync` |
| `MODIFY` | `.agents/rules/git-and-context.md` | Rule #9 | Align transition wording to `STATE.json` + `--sync` |
| `MODIFY` | `tests/aac.test.mjs` | `P1-8` / `v2-align` | Guard single-source sync & Orchestrator alignment |

## 5. Contracts, Invariants & Error Matrix
- **Public Seam**: `AGENTS.md`, `implement/SKILL.md`, `to-tickets/SKILL.md`, `git-and-context.md`.
- **Invariants**: `NFR-003` (`AGENTS.md < 3,500 B`, rules `< 24,000 B`), `P1-8` (`implement/SKILL.md` must NOT match `/invoke_subagent|wave-execute/`).

| Surface / Field | Type, Bounds & Format | Error Condition | Status / Exit Code & Recovery |
| :--- | :--- | :--- | :--- |
| `AGENTS.md` | `< 3,500` UTF-8 bytes | Exceeds cap or misses rule name | Caught by `P1-6` (`exit 1`) |
| `implement/SKILL.md` | No `invoke_subagent` / `wave-execute` | Accidental mention | Caught by `P1-8` (`exit 1`) |

## 6. Do-Not-Invent Guards & Acceptance Criteria
- **Do-Not-Invent**: Do not invent undocumented Orchestrator CLI flags or model names outside `docs/models.md`. Do not weaken security, zero-hardcoding, or verification standards.
- **Verification Command**: `npm test && npm run pack:check`
- [x] `AC-01`: **WHEN** `AGENTS.md` is measured, **THE** file **SHALL** be strictly `< 3,500` UTF-8 bytes and retain every invariant checked by `P1-6` and `v6.7.2` tests (`REQ-007`, `NFR-003`, `DEC-007`).
- [x] `AC-02`: **WHEN** `implement/SKILL.md`, `to-tickets/SKILL.md`, and `git-and-context.md` describe sprint status transitions, **ALL THREE** **SHALL** designate `STATE.json` as canonical source synced to `SPRINT.md` and ticket headers via `validate-board.mjs --sync --check-locks` (`REQ-007`, `DEC-007`).
- [x] `AC-03`: **WHEN** `implement/SKILL.md` is read, **IT** **SHALL** align multi-step execution with Antigravity Orchestrator (planner/executor/2-fail re-plan) and Terminal Sandbox + `Deny > Ask > Allow` layering without referencing `wave-execute` or `invoke_subagent` (`REQ-007`, `DEC-007`).

## 7. Completion Proof & Downstream Contracts
- **Post-Ticket Review**: `APPROVE` (Tier 1 in-session; `🟢` nit: `AGENTS.md` has `17 B` headroom under `3,500 B`) | **Commit SHA**: `uncommitted`
- **Verification Output**: `wc -c AGENTS.md -> 3483; npm test -> exit 0 (22/22 pass, 0 fail, 0 skipped); npm run pack:check -> exit 0 (86 files); audit-diff.mjs -> exit 0 (14 files)`
- **Downstream Contracts**: Finalized `AGENTS.md` (`3,483 B`) and single-source `STATE.json` → `validate-board.mjs --sync --check-locks` workflow ready for `#23` final audit.
- [x] Ran `node .agents/skills/to-tickets/scripts/validate-board.mjs .agents/memory/sprint/STATE.json --sync --check-locks`
