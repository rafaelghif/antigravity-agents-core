# Ticket #31: Slim `AGENTS.md` to Pure Enterprise Router Map (`< 2,500` B)

- **Wave**: `Wave 1` | **Size**: `S` | **Risk Tier**: `Tier 1` | **Quality Tier**: `production`
- **Status**: `done`
- **Blocked by**: `None` | **Unblocks**: `#32, #35, #37`
- **External blocker**: `None`
- **Spec / DDR**: `.agents/memory/specs/enterprise-harness-v7.md`, `.agents/memory/discovery/enterprise-harness-v7.md`
- **Source Requirements**: `REQ-003`, `NFR-001` | **Source Decisions**: `DEC-001`, `DEC-004` | **Traceability**: `INV-011`, `INV-015`

## 1. Outcome, Scope & Settled Decisions (Verbatim From `/discover`)
- **Demoable Outcome**: `AGENTS.md` shrinks from `3,470` bytes to strictly **`< 2,500` UTF-8 bytes**, acting as a clean table-of-contents map routing **Greenfield** (`/project-init → /discover → /to-spec → /to-tickets → /implement`), **Brownfield** (`/index-project → CODEMAP.md → /implement`), and **Bugfix/Single Slice** while preserving **every** rule filename and core invariant asserted by `tests/aac.test.mjs`.
- **Settled Decisions Carried Through (DO NOT DROP OR PARAPHRASE)**:
  - `DEC-001`: Route living app docs to `docs/` and agent workspace/index to `.agents/memory/`.
  - `DEC-004`: Slim `AGENTS.md` to `< 2,500` B pure map (OpenAI ~100-line map pattern) and point to `/project-init`.
- **In Scope**: Rewrite `AGENTS.md` to concise map format (`< 2,500` B), tighten `tests/aac.test.mjs` `AGENTS.md` ceiling assertions where appropriate (`< 2500` for v7 — preserve existing test integrity, only tighten never loosen!).
- **Out of Scope / Do-Not-Touch**: Do NOT edit `.agents/rules/*.md` or `.agents/skills/*` in this ticket. Do NOT drop any invariant keyword checked by `tests/aac.test.mjs:960-990` or `:2405-2425` or `:2797-2815`.

## 2. User Flow & Ordered Execution Steps
- **Happy Path Flow**: Agent loads `AGENTS.md` at session start → immediately sees concise routing table (Greenfield / Brownfield / Bugfix), non-negotiable gates, and the 8 scoped rules with zero fluff.
- **Edge & Failure Flows**: Before editing, read exact assertions in `tests/aac.test.mjs` around lines `958-1000`, `2400-2430`, and `2790-2820` so zero required strings are dropped accidentally.
- **Execution Checklist**:
  - [x] Step 1: Read all `AGENTS.md` assertions in `tests/aac.test.mjs` (`rg -n "agents|AGENTS" tests/aac.test.mjs`).
  - [x] Step 2: Rewrite `AGENTS.md` as a `< 2,500` B pure map with Greenfield/Brownfield/Bugfix routing, `docs/` vs `.agents/memory/` split, `/project-init` + `CODEMAP.md` + `/ui-ux-design` pointers, all 8 rule filenames, and all preserved core invariants.
  - [x] Step 3: Add strict `< 2,500` B assertion in `tests/aac.test.mjs` (`v7 agents map`).
  - [x] Step 4: Run `wc -c AGENTS.md`, Verification Command, `audit-diff.mjs`, and `/code-review`.

## 3. UI / UX & Anti-Slop Visual Spec
`N/A — no UI`

## 4. Upstream Contracts, Reusable Assets & Exact File Touchpoints
- **Upstream Contracts Consumed**: `None` (Wave 1).
- **Reusable Codebase Assets (`path:symbol`)**: Existing `AGENTS.md` and `.agents/rules/*.md` filenames.
- **Config & Structured Logger Seams**: `N/A — markdown map`.
- **Callers Checked (`rg -n`)**: `tests/aac.test.mjs` (`P1-6`, `v6.7.2`, `antigravity-v2-alignment`).

### Exact File Touchpoints
| Action | File Path | Symbols / Exports | Responsibility |
| :--- | :--- | :--- | :--- |
| `MODIFY` | `AGENTS.md` | Pure router map | Concise `< 2,500` B constitution & lifecycle map |
| `MODIFY` | `tests/aac.test.mjs` | `v7 agents map` test | Enforce `< 2,500` B budget + router anchors |

## 5. Contracts, Invariants & Error Matrix
- **Public Seam**: `AGENTS.md` loaded by Antigravity workspace root.
- **Invariants**: `INV-015` (`< 2,500` UTF-8 bytes, all 8 rules listed, core invariants preserved), `INV-011` (`docs/` vs `.agents/memory/`).

| Surface / Field | Type, Bounds & Format | Error Condition (`ERR-###`) | Status / Exit Code & Recovery |
| :--- | :--- | :--- | :--- |
| `AGENTS.md` | UTF-8 Markdown, `< 2,500` B | `>= 2,500` B or missing rule ref | `npm test` fails |

## 6. Do-Not-Invent Guards & Acceptance Criteria
- **Do-Not-Invent**: Do NOT invent new slash commands other than `/project-init` (owned by `#32`). Do NOT delete any required invariant checked by `tests/aac.test.mjs`.
- **Verification Command**: `npm test`
- [x] `AC-01`: **WHEN** `AGENTS.md` UTF-8 byte size is measured, **THE** size **SHALL** be strictly `< 2,500` bytes (`REQ-003`, `NFR-001`, `INV-015`).
- [x] `AC-02`: **WHEN** `tests/aac.test.mjs` inspects `AGENTS.md`, **THE** file **SHALL** reference all 8 `.agents/rules/*.md` files, Greenfield/Brownfield/Bugfix routing (including `/project-init`, `CODEMAP.md`, `docs/`, `.agents/memory/`), and pass every existing invariant check (`REQ-003`, `INV-011`, `INV-015`).

## 7. Completion Proof & Downstream Contracts
- **Post-Ticket Review**: `Tier 1 APPROVE` | **Commit SHA**: `pending (uncommitted)`
- **Verification Output**: `wc -c AGENTS.md` -> `2347 bytes`; `npm test && npm run pack:check && audit-diff.mjs` -> `exit 0` (`26/26 pass`)
- **Downstream Contracts**: Slim `AGENTS.md` (`2,347 B`) referencing `/project-init`, `CODEMAP.md`, and all 8 rules.
- [x] Ran `node .agents/skills/to-tickets/scripts/validate-board.mjs .agents/memory/sprint/STATE.json --sync --check-locks`
