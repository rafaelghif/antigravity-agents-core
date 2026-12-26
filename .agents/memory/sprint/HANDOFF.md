# Session Handoff

- **Task / Active Ticket**: `.agents/memory/sprint/tickets/15-session-start-and-hooks-json.md` (`#15` of `#15`–`#23`, feature `antigravity-v2-alignment`)
- **Phase / Status**: `ready` (planning complete; no source code edited yet)
- **Git Base**: `main@c6b565af` (uncommitted edits: yes — new DDR, Spec, `STATE.json`, `SPRINT.md`, `PROGRESS.md`, `HANDOFF.md`, Tickets `#15`–`#23`, archived `polyglot-token-harness-SPRINT.md`)
- **Snapshot ID**: `unavailable` (no code verification run yet; run tests inside `#15`)

## 1. Progress State (Exact — Never Guess)
- **Completed**: Live Antigravity research (CLI `1.6.4` / App `v2.43.1`), DDR `.agents/memory/discovery/antigravity-v2-alignment.md`, Spec `.agents/memory/specs/antigravity-v2-alignment.md`, `STATE.json`, `SPRINT.md`, `PROGRESS.md`, Tickets `#15`–`#23`, archive `.agents/memory/sprint/archive/polyglot-token-harness-SPRINT.md`.
- **In Progress**: `none`
- **Not Started / Pending**: Wave 1 (`#15`, `#16`, `#17`, `#18`, `#19`) → Wave 2 (`#20`) → Wave 3 (`#21`, `#22`) → Wave 4 (`#23`).

## 2. Verification Evidence
| Command | Status / Exit | Valid for Current Snapshot? |
| :--- | :--- | :---: |
| `validate-board.mjs .agents/memory/sprint/STATE.json` | `PENDING` (run right after ticket generation) | `no` |
| `validate-board.mjs .agents/memory/sprint/SPRINT.md --spec=.agents/memory/specs/antigravity-v2-alignment.md` | `PENDING` | `no` |

- **Review Verdict**: `pending`
- **Files Changed (This Slice)**: Planning artifacts under `.agents/memory/` only.

## 3. Verbatim Constraints & Drift Guards (DO NOT DROP)
- **Must Preserve**: Zero quality reduction, zero test tampering, version lockstep `6.7.4`, `AGENTS.md < 3,500 B`, unconditional secret redaction, `INV-006` read-only reviewer isolation, no unrequested commit/push.
- **Do Not Touch**: `~/.agents/skills/` (workstation-only), `.agents/harness.json` (project-owned), `package.json` version.
- **Environment / Runtime Preconditions**: Node `>= 22`, local `agy --version` `1.6.4`.
- **Falsified Approaches (DO NOT RETRY)**: Do NOT claim Antigravity host enforces fail-closed on user/workspace `PreToolUse` timeouts/crashes (`docs/hooks.md` confirms host fails open). Do NOT omit `send_message` when setting `excludeDefaultComponents: true`. Do NOT use `trigger: manual` for CLI rules.

## 4. Next Session Boot Protocol
- **Read ONLY**: `.agents/memory/sprint/tickets/15-session-start-and-hooks-json.md` + `validate-board.mjs --brief=#15`
- **First Command to Run**: `node .agents/skills/to-tickets/scripts/validate-board.mjs .agents/memory/sprint/STATE.json --brief=#15`
- **Next Action**: Flip `#15` to `in-progress` in `STATE.json` + run `validate-board.mjs .agents/memory/sprint/STATE.json --sync`, then execute Step 1 (create `.agents/session-start.cjs`).
