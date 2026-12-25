# Sprint Board: <Feature Title>

- **Feature**: `<feature-slug>` | **Spec**: `.agents/memory/specs/<feature-slug>.md` (`READY FOR TICKETS`) | **Handover**: `.agents/memory/sprint/HANDOFF.md`
- **Board Status**: `READY` \| `IN_PROGRESS` \| `BLOCKED` \| `DONE`
- **Verification Command**: `<exact test + typecheck + lint command>`
- **Quick Resume Query**: `node .agents/skills/to-tickets/scripts/validate-board.mjs .agents/memory/sprint/SPRINT.md --resume`

## 1. Ticket Queue (DAG)

| Wave | Ticket | Title | Status |
| :--- | :--- | :--- | :---: |
| `Wave 1` | [`#01`](tickets/01-<slug>.md) | <Outcome Title> | `ready` |
| `Wave 2` | [`#02`](tickets/02-<slug>.md) | <Outcome Title> | `blocked` |

## 2. Traceability Matrix

| Source ID | Requirement / Budget / Threat | Ticket(s) | Public Seam | Test(s) | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `REQ-001` | <summary> | `#01` | `<seam>` | `<test>` | `covered` |
| `SEC-001` | <control> | `#02` | `<seam>` | `<test>` | `covered` |

## 3. Completion Gate & Lifecycle

- **Transitions**: `blocked → ready → in-progress → in-review → done`. Update the ticket and its row in the same checkpoint. Unblock dependents when all their blockers are done. Mark the entire board `DONE` after its last ticket is done.
- **Completion Gate**: Record passing checks and the review verdict before `done`. Reconcile `--resume` and update `.agents/memory/sprint/HANDOFF.md` at the checkpoint. Verify sprint-wide acceptance when the last ticket closes.
