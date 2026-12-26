# Sprint Board: <Feature Title>

- **Feature**: `<feature-slug>` | **Spec**: `.agents/memory/specs/<feature-slug>.md` (`READY FOR TICKETS`) | **State**: `.agents/memory/sprint/STATE.json` (canonical) | **Handover**: `.agents/memory/sprint/HANDOFF.md`
- **Sprint Goal**: <one sentence describing the end-to-end outcome when all tickets are done>
- **Board Status**: `READY` \| `IN_PROGRESS` \| `BLOCKED` \| `DONE`
- **Verification Command**: `<exact test + typecheck + lint command>`
- **Sync & Unblock**: `node .agents/skills/to-tickets/scripts/validate-board.mjs .agents/memory/sprint/STATE.json --sync --check-locks`
- **Quick Resume Query**: `node .agents/skills/to-tickets/scripts/validate-board.mjs .agents/memory/sprint/STATE.json --resume`
- **Ticket Brief Query**: `node .agents/skills/to-tickets/scripts/validate-board.mjs .agents/memory/sprint/STATE.json --brief=#01`

## 1. Active Decisions & Constraints Snapshot
- <DEC-### / INV-### / non-goal kept verbatim so resumed sessions never drift (3–5 bullets max)>

## 2. Ticket Queue (DAG)

| Wave | Ticket | Title | Status | Blocked By | Notes / Owner |
| :--- | :--- | :--- | :---: | :--- | :--- |
| `Wave 1` | `#01` (`tickets/01-<slug>.md`) | <Outcome Title> | `ready` | `None` | — |
| `Wave 2` | `#02` (`tickets/02-<slug>.md`) | <Outcome Title> | `blocked` | `#01` | — |

## 3. Traceability Matrix

| Source ID | Requirement / Budget / Threat | Ticket(s) | Public Seam | Test(s) | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `REQ-001` | <summary> | `#01` | `<seam>` | `<test>` | `covered` |
| `SEC-001` | <control> | `#02` | `<seam>` | `<test>` | `covered` |

## 4. Session Handover Log

| Date | Ticket | Snapshot / SHA | Checks Verified | Next Ticket |
| :--- | :--- | :--- | :--- | :--- |
| `YYYY-MM-DD` | `Initialized` | `-` | `validate-board --spec` (`PASS`) | `#01` |

## 5. Completion Gate & Lifecycle

- **Transitions**: `blocked → ready → in-progress → in-review → done`. `STATE.json` is the canonical source of truth; `SPRINT.md` and ticket `**Status**:` lines mirror it. After setting a ticket `done`, run `validate-board.mjs .agents/memory/sprint/STATE.json --sync --check-locks` to automatically unblock every `blocked` dependent whose `blockedBy` tickets are all `done` (unless `externalBlocker` is set), recompute `boardStatus`, and sync `SPRINT.md` + ticket files. Mark the board `DONE` only after the last ticket is `done` and sprint-wide acceptance is verified.
- **Completion Gate**: Never mark a ticket `done` until `Verification Output`, `Post-Ticket Review`, and `Downstream Contracts` are populated in §7 of the ticket and `acceptance[].passes === true` + concrete `evidence` in `STATE.json`. Refresh `.agents/memory/sprint/PROGRESS.md` and `.agents/memory/sprint/HANDOFF.md` at every session boundary.
