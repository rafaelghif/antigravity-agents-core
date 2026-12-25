# Sprint Board: Polyglot, Token-Efficient Modern Harness Upgrade

- **Feature**: `polyglot-token-harness` | **Spec**: `.agents/memory/specs/polyglot-token-harness.md` (`READY FOR TICKETS`) | **Handover**: `.agents/memory/sprint/HANDOFF.md`
- **Board Status**: `DONE`
- **Verification Command**: `npm test && npm run pack:check`
- **Quick Resume Query**: `node .agents/skills/to-tickets/scripts/validate-board.mjs .agents/memory/sprint/SPRINT.md --resume`
- **Previous Board**: Archived at `.agents/memory/sprint/archive/enterprise-readiness-SPRINT.md` (`enterprise-readiness` tickets `#01`..`#08`, all `done`).

## 1. Ticket Queue (DAG)

| Wave | Ticket | Title | Status |
| :--- | :--- | :--- | :---: |
| `Wave 1` | [`#09`](tickets/09-harness-config-and-polyglot-rules.md) | Optional `.agents/harness.json` Loader & Polyglot Policy Rules | `done` |
| `Wave 1` | [`#10`](tickets/10-post-command-redactor-compressor.md) | `PostToolUse` `run_command` Secret Redactor & Output Compressor | `done` |
| `Wave 1` | [`#11`](tickets/11-repo-map-outline-script.md) | Zero-Dep On-Demand Polyglot Symbol Outline (`repo-map.mjs`) | `done` |
| `Wave 2` | [`#12`](tickets/12-polyglot-post-edit-backpressure.md) | Polyglot Fast Syntax Hook (`.agents/post-edit.cjs`) | `done` |
| `Wave 2` | [`#13`](tickets/13-stop-doom-loop-polyglot-arch.md) | `Stop` Doom-Loop Circuit Breaker, Polyglot Gates & `arch` Seam | `done` |
| `Wave 3` | [`#14`](tickets/14-cli-managed-files-docs-verification.md) | CLI `MANAGED_FILES`, README Drift Fix, `CONTEXT.md` & Verification | `done` |

## 2. Traceability Matrix

| Source ID | Requirement / Budget / Threat | Ticket(s) | Public Seam | Test(s) | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `REQ-001` | Optional `.agents/harness.json` & polyglot `policy-rules.cjs` | `#09` | `.agents/harness-config.cjs`, `.agents/policy-rules.cjs` | `tests/aac.test.mjs` (`polyglot-token-harness`) | `covered` |
| `REQ-002` | `PostToolUse` `run_command` redactor & compressor | `#10` | `.agents/post-command.cjs`, `.agents/hooks.json` | `tests/aac.test.mjs` (`polyglot-token-harness`) | `covered` |
| `REQ-003` | Zero-dep on-demand `repo-map.mjs` symbol outline | `#11` | `.agents/skills/index-project/scripts/repo-map.mjs` | `tests/aac.test.mjs` (`polyglot-token-harness`) | `covered` |
| `REQ-004` | Polyglot `post-edit.cjs` syntax back-pressure | `#12` | `.agents/post-edit.cjs`, `.agents/hooks.json` | `tests/aac.test.mjs` (`polyglot-token-harness`) | `covered` |
| `REQ-005` | `Stop` doom-loop breaker, polyglot manifests & `arch` gate | `#13` | `.agents/stop-quality.cjs` | `tests/aac.test.mjs` (`polyglot-token-harness`) | `covered` |
| `REQ-006` | CLI `MANAGED_FILES`, README drift, `CONTEXT.md`, tests | `#14` | `bin/cli.mjs`, `README.md`, `CONTEXT.md` | `tests/aac.test.mjs` (`P0-1`, `P1-6`) + `npm run pack:check` | `covered` |
| `INV-001` | Redact secrets before spill or `overwriteResult` | `#10` | `.agents/post-command.cjs` | `tests/aac.test.mjs` (`post-command`) | `covered` |
| `INV-002` | Lossless passthrough for small clean outputs | `#10` | `.agents/post-command.cjs` | `tests/aac.test.mjs` (`post-command`) | `covered` |
| `INV-003` | Bounded `Stop` failure streak (`PIVOT` -> `allow` escalate) | `#13` | `.agents/stop-quality.cjs` | `tests/aac.test.mjs` (`stop-doom-loop`) | `covered` |
| `INV-004` | Fail-closed malformed `.agents/harness.json` | `#09` | `.agents/harness-config.cjs` | `tests/aac.test.mjs` (`harness-config`) | `covered` |
| `NFR-001` | `post-command.cjs` `< 100` ms on `200` KB output | `#10` | `.agents/post-command.cjs` | `tests/aac.test.mjs` (`post-command`) | `covered` |
| `NFR-002` | `post-edit.cjs` timeout `<= 3,000` ms per edit | `#12` | `.agents/post-edit.cjs` | `tests/aac.test.mjs` (`post-edit`) | `covered` |
| `NFR-003` | `repo-map.mjs` `< 2,000` ms & strict `--budget-chars` | `#11` | `repo-map.mjs` | `tests/aac.test.mjs` (`repo-map`) | `covered` |
| `NFR-004` | Always-on `AGENTS.md < 3,500` B; `0` bytes added to `SessionStart` | `#14` | `AGENTS.md`, `.agents/hooks.json` | `tests/aac.test.mjs` (`P1-1`, `P1-6`) | `covered` |
| `SEC-001` | Non-echoing redaction on `run_command` stdout + spill log | `#10` | `.agents/post-command.cjs` | `tests/aac.test.mjs` (`post-command`) | `covered` |
| `SEC-002` | Reject traversal/absolute paths in `exemptFiles` & symlinks | `#09` | `.agents/harness-config.cjs` | `tests/aac.test.mjs` (`harness-config`) | `covered` |
| `SEC-003` | Expanded polyglot secret rules, non-echoing | `#09` | `.agents/policy-rules.cjs` | `tests/aac.test.mjs` (`polyglot-rules`) | `covered` |
| `ERR-001` | Explicit thrown error on malformed `.agents/harness.json` | `#09` | `.agents/harness-config.cjs` | `tests/aac.test.mjs` (`harness-config`) | `covered` |
| `ERR-002` | Malformed stdin returns `{}` in `post-command` / `post-edit` | `#10`, `#12` | `.agents/post-command.cjs`, `.agents/post-edit.cjs` | `tests/aac.test.mjs` (`post-command`, `post-edit`) | `covered` |
| `ERR-003` | Corrupt `hook-state.json` resets; missing `repo-map` root exits `1` | `#11`, `#13` | `repo-map.mjs`, `.agents/stop-quality.cjs` | `tests/aac.test.mjs` (`repo-map`, `stop-doom-loop`) | `covered` |

## 3. Completion Gate & Lifecycle

- **Transitions**: `blocked → ready → in-progress → in-review → done`. Update the ticket and its row in the same checkpoint. Unblock dependents when all their blockers are done. Mark the entire board `DONE` after its last ticket is done.
- **Completion Gate**: Record passing checks and the review verdict before `done`. Reconcile `--resume` and update `.agents/memory/sprint/HANDOFF.md` at the checkpoint. Verify sprint-wide acceptance when the last ticket closes.
