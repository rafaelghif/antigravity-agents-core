# Session Handoff

- **Task / Active Ticket**: <ticket link e.g. `.agents/memory/sprint/tickets/01-slug.md` or goal>
- **Phase / Status**: `in-progress` \| `in-review` \| `blocked` \| `complete`
- **Git Base**: `<branch>@<full-40-char-SHA>` (uncommitted edits: `yes` \| `no`)
- **Snapshot ID**: `<v1:... from checkpoint.mjs | unavailable>` (re-verify with `checkpoint.mjs <id>` before reusing checks)

## 1. Progress State (Exact — Never Guess)

- **Scope**: <current outcome and exclusions>
- **Pending checks**: <commands to rerun after task, branch, base or snapshot drift>
- **Completed**: <checked steps/tickets with `path:symbol`>
- **In Progress**: <exact step number from ticket §2 or `none`>
- **Not Started / Pending**: <exact remaining steps/tickets>

## 2. Verification Evidence
| Command | Status / Exit | Valid for Current Snapshot? |
| :--- | :--- | :---: |
| `<exact command>` | `PASS (exit 0)` \| `FAIL (exit N)` \| `PENDING` | `yes` \| `no` |

- **Review Verdict**: `<pending | APPROVE | APPROVE WITH NITS | REQUEST CHANGES>`
- **Files Changed (This Slice)**: <exact relative paths + touched symbols>

## 3. Verbatim Constraints & Drift Guards (DO NOT DROP)
- **Must Preserve**: <exact user/spec constraints, config keys, security rules, or version locks>
- **Do Not Touch**: <explicit out-of-scope files/modules/behaviors>
- **Environment / Runtime Preconditions**: <changed env var names, Node/Python/Go version, or `unchanged`>
- **Falsified Approaches (DO NOT RETRY)**: <dead end + exact reason, or `none`>

## 4. Next Session Boot Protocol
- **Read ONLY**: <1–3 exact file paths (with line ranges if large) needed to resume>
- **First Command to Run**: `node .agents/skills/handoff/scripts/checkpoint.mjs <snapshot-id>` (plus `validate-board.mjs .agents/memory/sprint/STATE.json --check-locks` and `--brief=#<NN>` for sprints)
- **Next Action**: <ONE exact, concrete edit or command to run immediately after verification>
