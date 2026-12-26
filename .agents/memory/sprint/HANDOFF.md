# Session Handoff

- **Task / Active Ticket**: `.agents/memory/sprint/tickets/21-orchestrator-and-sprint-sync-alignment.md` (`#21` `Wave 3`, auto-unblocked to `ready`; `#22` also unblocked)
- **Phase / Status**: `ready` (Wave 1 `#15`–`#19` committed at `732562f8`; Wave 2 `#20` verified `done`, uncommitted)
- **Git Base**: `main@732562f8` (uncommitted edits: yes — Wave 2 `#20` skill descriptions + `P1-6` + sprint state)
- **Snapshot ID**: `unavailable` (capture with `checkpoint.mjs` after committing or before pausing `#21`)

## 1. Progress State (Exact — Never Guess)
- **Completed**: Wave 1 `#15`–`#19` (committed `732562f8`). Wave 2 `#20` (added `"Don't use for..."` negative triggers to 14 overlapping repo skills, tuned `P1-6` cap `125 → 180` chars, added `< 6,000` total chars & negative-trigger checks; `MAX=180`, `TOTAL=3,057`, `colon=false`).
- **In Progress**: `none`
- **Not Started / Pending**: Wave 3 (`#21`, `#22`) → Wave 4 (`#23`).

## 2. Verification Evidence
| Command | Status / Exit | Valid for Current Snapshot? |
| :--- | :--- | :---: |
| `npm test` | `PASS (exit 0, 21/21 pass, 0 fail, 0 skipped)` | `yes` |
| `npm run pack:check` | `PASS (exit 0, 86 files)` | `yes` |
| `node .agents/skills/implement/scripts/audit-diff.mjs` | `PASS (exit 0, 18 files audited)` | `yes` |
| `validate-board.mjs .agents/memory/sprint/STATE.json --sync --check-locks` | `PASS (exit 0)` | `yes` |

- **Review Verdict**: `APPROVE` (Tier 1 Wave 2 in-session review; 2 `🟢` nits on `research`/`tdd` first-branch phrasing, 0 `🔴`/`🟡`)
- **Files Changed (This Slice)**: `.agents/skills/{browsing,code-review,codebase-design,diagnosing-bugs,discover,domain-modeling,handoff,implement,research,safe-refactor,self-learn,tdd,to-spec,to-tickets}/SKILL.md`, `tests/aac.test.mjs`, `.agents/memory/sprint/{STATE.json,SPRINT.md,PROGRESS.md,HANDOFF.md}`, `.agents/memory/sprint/tickets/20-skill-negative-triggers.md`.

## 3. Verbatim Constraints & Drift Guards (DO NOT DROP)
- **Must Preserve**: Zero quality reduction, version lockstep `6.7.4`, `AGENTS.md < 3,500 B` (keep all tested phrases in `#21`), `implement/SKILL.md` must NOT match `/invoke_subagent|wave-execute/` (`P1-8`), unconditional secret redaction, `INV-006` read-only isolation, zero unrequested commit/push.
- **Do Not Touch**: `~/.agents/skills/`, `.agents/harness.json`, `package.json` version.
- **Environment / Runtime Preconditions**: Node `>= 22`, local `agy --version` `1.6.4`.
- **Falsified Approaches (DO NOT RETRY)**: Do not exceed `180` chars per skill description or `6,000` chars total; keep subagent descriptions `<= 125` chars.

## 4. Next Session Boot Protocol
- **Read ONLY**: `.agents/memory/sprint/tickets/21-orchestrator-and-sprint-sync-alignment.md` + `validate-board.mjs --brief=#21`
- **First Command to Run**: `node .agents/skills/to-tickets/scripts/validate-board.mjs .agents/memory/sprint/STATE.json --brief=#21`
- **Next Action**: Flip `#21` to `in-progress` in `STATE.json`, run `validate-board.mjs .agents/memory/sprint/STATE.json --sync --check-locks`, and align `AGENTS.md`, `implement/SKILL.md`, `to-tickets/SKILL.md`, and `git-and-context.md`.
