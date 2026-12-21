# Sprint Board: <Feature Title>

- **Feature**: `<feature-slug>` | **Spec**: `.agents/memory/specs/<feature-slug>.md` (`READY FOR TICKETS`) | **Handover**: `.agents/memory/sprint/HANDOFF.md`
- **Board Status**: `READY` \| `IN_PROGRESS` \| `DONE` | **Quality Bar**: `production` | **Active Wave**: `Wave 1`
- **Verification Command**: `<exact test + typecheck + lint command>`
- **Quick Resume Query**: `node .agents/skills/to-tickets/scripts/validate-board.mjs .agents/memory/sprint/SPRINT.md --resume`

## 1. Execution Waves & Backlog (DAG)

| Wave | Ticket | Title | Size | Risk | Status | Source IDs | Blocked By | Unblocks | Commit SHA |
| :--- | :--- | :--- | :---: | :---: | :---: | :--- | :--- | :--- | :--- |
| `W1` | [`#01`](tickets/01-<slug>.md) | <Outcome Title> | `S` | `T1` | `ready` | `REQ-001` | `None` | `#02` | `-` |
| `W2` | [`#02`](tickets/02-<slug>.md) | <Outcome Title> | `M` | `T2` | `blocked` | `REQ-002`, `SEC-001` | `#01` | `None` | `-` |

## 2. Traceability Matrix

| Source ID | Requirement / Budget / Threat | Ticket(s) | Public Seam | Test(s) | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `REQ-001` | <summary> | `#01` | `<seam>` | `<test>` | `covered` |
| `SEC-001` | <control> | `#02` | `<seam>` | `<test>` | `covered` |

## 3. Wave Exit Gate & Lifecycle

- **Transitions**: `blocked → ready → in-progress → in-review → done`. Update the ticket and its row in the same checkpoint. Unblock dependents when all their blockers are done. Mark the entire board `DONE` after its last ticket is done.
- **Wave Exit Gate**: All wave tickets `done`, verification command exits `0`, `audit-diff.mjs` + risk-tiered `/code-review` pass, `.agents/memory/sprint/HANDOFF.md` updated.
