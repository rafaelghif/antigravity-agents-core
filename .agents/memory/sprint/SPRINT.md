# Sprint Board: Antigravity v2.43 / CLI 1.6.4 Harness Alignment

- **Feature**: `antigravity-v2-alignment` | **Spec**: `.agents/memory/specs/antigravity-v2-alignment.md` (`READY FOR TICKETS`) | **State**: `.agents/memory/sprint/STATE.json` (canonical) | **Handover**: `.agents/memory/sprint/HANDOFF.md`
- **Sprint Goal**: Align `@rafaelghif/aac-core` (`6.7.4`) hooks, skills, rules, subagents, workflows, and docs with live Antigravity App `v2.43.1` / CLI `1.6.4` contracts without reducing quality, security, or verification rigor.
- **Board Status**: `READY`
- **Verification Command**: `npm test && npm run pack:check`
- **Sync & Unblock**: `node .agents/skills/to-tickets/scripts/validate-board.mjs .agents/memory/sprint/STATE.json --sync --check-locks`
- **Quick Resume Query**: `node .agents/skills/to-tickets/scripts/validate-board.mjs .agents/memory/sprint/STATE.json --resume`
- **Ticket Brief Query**: `node .agents/skills/to-tickets/scripts/validate-board.mjs .agents/memory/sprint/STATE.json --brief=#15`
- **Previous Boards**: Archived at `.agents/memory/sprint/archive/enterprise-readiness-SPRINT.md` (`#01`–`#08`, `done`) and `.agents/memory/sprint/archive/polyglot-token-harness-SPRINT.md` (`#09`–`#14`, `done`).

## 1. Active Decisions & Constraints Snapshot
- `DEC-001`–`DEC-002`: Extract `SessionStart` to `.agents/session-start.cjs` (`MANAGED_FILES`), remove retired legacy matchers, `PreToolUse` timeout `10s`, use `force_ask` on high-severity git/secret/config blocks, keep `ask` on synthetic/anti-tampering; document host fail-open accurately.
- `DEC-003`: Keep valid JSON `<= 64 KB` uncompressed in `post-command.cjs` (redaction ALWAYS active); append notices to `payload.result` in `post-edit.cjs`.
- `DEC-004`–`DEC-006`: `release-audit.md` → `model_decision`; `wave-execute` → `disable-slash-command: true`; `excludeDefaultComponents: true` + `send_message` on flash workers; negative triggers on 14 overlapping repo skills (`<= 180` chars, total `< 6,000` chars); NEVER touch `~/.agents/skills/`.
- `DEC-007`–`DEC-009`: `AGENTS.md < 3,500 B` (zero dropped rules), Orchestrator + Sandbox alignment, `STATE.json` single source synced via `--sync`, docs refresh + Plugin ADR `0006`, zero unrequested version bump (`6.7.4`) or commit/push.

## 2. Ticket Queue (DAG)

| Wave | Ticket | Title | Status | Blocked By | Notes / Owner |
| :--- | :--- | :--- | :---: | :--- | :--- |
| `Wave 1` | [`#15`](tickets/15-session-start-and-hooks-json.md) | Extract SessionStart Module & Modernize hooks.json | `ready` | `None` | Tier 2 |
| `Wave 1` | [`#16`](tickets/16-pretooluse-force-ask-hardening.md) | Harden High-Severity PreToolUse Guards to force_ask | `ready` | `None` | Tier 2 |
| `Wave 1` | [`#17`](tickets/17-post-command-json-and-post-edit-append.md) | Lossless JSON post-command & Append-Preserving post-edit | `ready` | `None` | Tier 2 |
| `Wave 1` | [`#18`](tickets/18-release-audit-trigger-and-wave-execute.md) | CLI-Portable release-audit Rule & Hide Deprecated wave-execute | `ready` | `None` | Tier 1 |
| `Wave 1` | [`#19`](tickets/19-lean-subagents-and-cross-model-review.md) | Lean Worker Subagents & Optional Cross-Model Tier 2 Review | `ready` | `None` | Tier 1 |
| `Wave 2` | [`#20`](tickets/20-skill-negative-triggers.md) | Add Skill Negative Triggers & Tune INV-010 Cap (180 Chars) | `blocked` | `#18` | Tier 1 |
| `Wave 3` | [`#21`](tickets/21-orchestrator-and-sprint-sync-alignment.md) | Orchestrator, Sandbox & Single-Source Sprint Sync Alignment | `blocked` | `#15, #16, #17, #19, #20` | Tier 1 |
| `Wave 3` | [`#22`](tickets/22-docs-eval-and-plugin-adr.md) | Docs Refresh (CLI 1.6.4 / App v2.43.1), Eval Rubric & Plugin ADR | `blocked` | `#15, #16, #17, #18, #19, #20` | Tier 1 |
| `Wave 4` | [`#23`](tickets/23-final-verification-and-handover.md) | Cross-Ticket Verification, Audit & Sprint Handover | `blocked` | `#21, #22` | Tier 2 |

## 3. Traceability Matrix

| Source ID | Requirement / Budget / Threat | Ticket(s) | Public Seam | Test(s) | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `REQ-001` | Extract `SessionStart`, drop legacy matchers, `timeout: 10` | `#15` | `.agents/session-start.cjs`, `.agents/hooks.json`, `bin/cli.mjs` | `tests/aac.test.mjs` (`P0-1`, `P0-4`, `P1-1`, `v2-align`) | `covered` |
| `INV-001` | Single managed-write path tracks `session-start.cjs` | `#15` | `bin/cli.mjs` `MANAGED_FILES` | `tests/aac.test.mjs` (`P0-1`) | `covered` |
| `SEC-001` | Script fail-closed exit-0 `force_ask` wrapper | `#15` | `.agents/hooks.json` | `tests/aac.test.mjs` (`P0-4`, `v6.6.2`) | `covered` |
| `ERR-001` | Malformed/oversize/missing PreToolUse wrapper -> `force_ask` | `#15` | `.agents/hooks.json` | `tests/aac.test.mjs` (`P0-4`, `v6.6.2`) | `covered` |
| `ERR-003` | Malformed `STATE.json` fails quiet in `SessionStart` | `#15` | `.agents/session-start.cjs` | `tests/aac.test.mjs` (`P1-1`) | `covered` |
| `REQ-002` | High-severity `PreToolUse` `force_ask` hardening | `#16` | `.agents/git-guard.cjs`, `.agents/policy-rules.cjs` | `tests/aac.test.mjs` (`P0-4`, `v6.6.2`) | `covered` |
| `SEC-002` | No cached Always-Allow bypass on critical blocks | `#16` | `.agents/git-guard.cjs`, `.agents/policy-rules.cjs` | `tests/aac.test.mjs` (`P0-4`) | `covered` |
| `REQ-003` | Lossless JSON `post-command` & append-preserving `post-edit` | `#17` | `.agents/post-command.cjs`, `.agents/post-edit.cjs` | `tests/aac.test.mjs` (`polyglot`, `v6.7.0`, `v2-align`) | `covered` |
| `INV-002` | Unconditional secret redaction on all `post-command` paths | `#17` | `.agents/post-command.cjs` | `tests/aac.test.mjs` (`post-command`) | `covered` |
| `NFR-001` | `post-command.cjs` `< 100 ms` on `200 KB`, zero JSON corruption `<= 64 KB` | `#17` | `.agents/post-command.cjs` | `tests/aac.test.mjs` (`post-command`) | `covered` |
| `SEC-003` | Redact secrets inside JSON passthrough & spill log | `#17` | `.agents/post-command.cjs`, `.agents/post-edit.cjs` | `tests/aac.test.mjs` (`post-command`) | `covered` |
| `ERR-002` | Unparseable JSON stdout falls through safely | `#17` | `.agents/post-command.cjs` | `tests/aac.test.mjs` (`post-command`) | `covered` |
| `REQ-004` | `release-audit.md` `model_decision` & `wave-execute` hidden slash | `#18` | `.agents/rules/release-audit.md`, `.agents/skills/wave-execute/SKILL.md` | `tests/aac.test.mjs` (`P1-6`) | `covered` |
| `INV-003` | Cross-surface rule & skill frontmatter validity | `#18` | `.agents/rules/release-audit.md`, `.agents/skills/wave-execute/SKILL.md` | `tests/aac.test.mjs` (`P1-6`, `P1-7`) | `covered` |
| `REQ-005` | Lean flash workers & optional cross-model `/swarm` `@verifier` | `#19` | `.agents/agents/*.md`, `.agents/skills/code-review/SKILL.md` | `tests/aac.test.mjs` (`P1-6`) | `covered` |
| `INV-004` | Read-only isolation + `send_message` when `excludeDefaultComponents` | `#19` | `.agents/agents/*.md` | `tests/aac.test.mjs` (`P1-6`) | `covered` |
| `SEC-004` | No write tools / unknown tool names in subagents | `#19` | `.agents/agents/*.md` | `tests/aac.test.mjs` (`P1-6`) | `covered` |
| `REQ-006` | Negative triggers on 14 overlapping repo skills | `#20` | `.agents/skills/*/SKILL.md` | `tests/aac.test.mjs` (`P1-6`) | `covered` |
| `NFR-002` | Skill descriptions `<= 180` chars; total `< 6,000` chars | `#20` | `.agents/skills/*/SKILL.md` | `tests/aac.test.mjs` (`P1-6`) | `covered` |
| `REQ-007` | Orchestrator, Sandbox & single-source `STATE.json` sync | `#21` | `AGENTS.md`, `implement`, `to-tickets`, `git-and-context.md` | `tests/aac.test.mjs` (`P1-6`, `P1-8`, `v6.7.2`) | `covered` |
| `NFR-003` | `AGENTS.md < 3,500 B`; rules `< 24,000 B` | `#21` | `AGENTS.md` | `tests/aac.test.mjs` (`P1-6`, `v6.7.2`) | `covered` |
| `REQ-008` | Docs refresh (CLI `1.6.4` / App `v2.43.1`), eval rubric & ADR `0006` | `#22` | `CONTEXT.md`, `README.md`, `docs/agents/*.md`, `adr/0006-*.md` | `tests/aac.test.mjs` (`P1-7`) + `npm run pack:check` | `covered` |
| `NFR-004` | Zero runtime deps & `npm pack` includes `session-start.cjs` | `#22` | `package.json`, `bin/cli.mjs` | `npm run pack:check` | `covered` |
| `REQ-009` | Final cross-ticket verification, audit & handover | `#23` | Full repository | `npm test && npm run pack:check`, `audit-diff.mjs`, `validate-board.mjs` | `covered` |
| `INV-005` | Version lockstep `6.7.4` & zero test tampering | `#23` | Full repository | `tests/aac.test.mjs` + `audit-diff.mjs` | `covered` |
| `ERR-004` | Invalid frontmatter / broken links fail gate | `#23` | Full repository | `tests/aac.test.mjs` (`P1-6`, `P1-7`) | `covered` |

## 4. Session Handover Log

| Date | Ticket | Snapshot / SHA | Checks Verified | Next Ticket |
| :--- | :--- | :--- | :--- | :--- |
| `2026-12-26` | `Initialized` | `c6b565af` | `validate-board --spec` (pending run after tickets) | `#15` |

## 5. Completion Gate & Lifecycle

- **Transitions**: `blocked → ready → in-progress → in-review → done`. `STATE.json` is the canonical source of truth; run `validate-board.mjs .agents/memory/sprint/STATE.json --sync --check-locks` after every status flip (drop `--check-locks` only before baseline commit if `STATE.json` is not yet tracked in Git) to auto-unblock eligible dependents and sync `SPRINT.md` + ticket `**Status**:` lines.
- **Fresh-Context-Per-Ticket Default**: Finish 1 verified ticket per fresh session (`#15` → `#16` → `#17` → `#18` → `#19` → `#20` → `#21` → `#22` → `#23`) and never skip §7 completion proof.
