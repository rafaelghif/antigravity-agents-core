# Session Handoff

- **Task / Active Ticket**: `.agents/memory/sprint/tickets/20-skill-negative-triggers.md` (`#20` `Wave 2`, auto-unblocked to `ready`)
- **Phase / Status**: `ready` (Wave 1 `#15`–`#19` verified `done`, uncommitted)
- **Git Base**: `main@5d12cd62` (uncommitted edits: yes — Wave 1 implementation + tests + sprint state)
- **Snapshot ID**: `unavailable` (capture with `checkpoint.mjs` after committing or before pausing `#20`)

## 1. Progress State (Exact — Never Guess)
- **Completed**: Wave 1 `#15` (`.agents/session-start.cjs`, `.agents/hooks.json`, `bin/cli.mjs`), `#16` (`.agents/git-guard.cjs`, `.agents/policy-rules.cjs` `force_ask`), `#17` (`.agents/post-command.cjs` JSON `<= 64 KB`, `.agents/post-edit.cjs` append), `#18` (`release-audit.md` `model_decision`, `wave-execute` `disable-slash-command: true`), `#19` (`codebase-investigator.md` & `verification-runner.md` `excludeDefaultComponents: true` + `send_message`, optional `/swarm` `@verifier`).
- **In Progress**: `none`
- **Not Started / Pending**: Wave 2 (`#20`) → Wave 3 (`#21`, `#22`) → Wave 4 (`#23`).

## 2. Verification Evidence
| Command | Status / Exit | Valid for Current Snapshot? |
| :--- | :--- | :---: |
| `npm test` | `PASS (exit 0, 21/21 pass, 0 fail, 0 skipped)` | `yes` |
| `npm run pack:check` | `PASS (exit 0, 86 files, .agents/session-start.cjs 7.4kB)` | `yes` |
| `node .agents/skills/implement/scripts/audit-diff.mjs` | `PASS (exit 0, 21 files audited)` | `yes` |
| `validate-board.mjs .agents/memory/sprint/STATE.json --sync --check-locks` | `PASS (exit 0)` | `yes` |

- **Review Verdict**: `APPROVE` (Tier 2 Wave 1 in-session review; `ASM-001` live subagent run noted as pending optional check)
- **Files Changed (This Slice)**: `.agents/session-start.cjs`, `.agents/hooks.json`, `bin/cli.mjs`, `.agents/git-guard.cjs`, `.agents/policy-rules.cjs`, `.agents/post-command.cjs`, `.agents/post-edit.cjs`, `.agents/rules/release-audit.md`, `.agents/skills/wave-execute/SKILL.md`, `.agents/skills/code-review/SKILL.md`, `.agents/agents/{codebase-investigator,verification-runner,adversarial-reviewer}.md`, `tests/aac.test.mjs`.

## 3. Verbatim Constraints & Drift Guards (DO NOT DROP)
- **Must Preserve**: Zero quality reduction, version lockstep `6.7.4`, `AGENTS.md < 3,500 B`, unconditional secret redaction, `INV-006` read-only isolation, zero unrequested commit/push.
- **Do Not Touch**: `~/.agents/skills/`, `.agents/harness.json`, `package.json` version.
- **Environment / Runtime Preconditions**: Node `>= 22`, local `agy --version` `1.6.4`.
- **Falsified Approaches (DO NOT RETRY)**: Do not omit `send_message` when setting `excludeDefaultComponents: true`. Do not insert unquoted `: ` inside YAML skill descriptions (`#20`).

## 4. Next Session Boot Protocol
- **Read ONLY**: `.agents/memory/sprint/tickets/20-skill-negative-triggers.md` + `validate-board.mjs --brief=#20`
- **First Command to Run**: `node .agents/skills/to-tickets/scripts/validate-board.mjs .agents/memory/sprint/STATE.json --brief=#20`
- **Next Action**: Flip `#20` to `in-progress` in `STATE.json`, run `validate-board.mjs .agents/memory/sprint/STATE.json --sync --check-locks`, and add negative triggers to the 14 overlapping repo skills.
