# Sprint Board: Enterprise Harness v7.0 (`CODEMAP`, Greenfield Lifecycle, Typed Ticketing & Sensors)

- **Feature**: `enterprise-harness-v7` | **Spec**: `.agents/memory/specs/enterprise-harness-v7.md` (`READY FOR TICKETS`) | **State**: `.agents/memory/sprint/STATE.json` (canonical) | **Handover**: `.agents/memory/sprint/HANDOFF.md`
- **Sprint Goal**: Upgrade `@rafaelghif/aac-core` to `v7.0.0` with zero-LLM `CODEMAP.md` & drift detection, `docs/` greenfield lifecycle (`project-init`), slim `AGENTS.md` map (`< 2,500 B`), `harness.json` v2 + 6 stack presets, warn-first/strict enterprise sensors, typed Ticketing v2 with `--check-scope`, `aac doctor` CLI, and a zero-network mini eval suite.
- **Board Status**: `DONE`
- **Verification Command**: `npm test && npm run eval:smoke && npm run pack:check`
- **Sync & Unblock**: `node .agents/skills/to-tickets/scripts/validate-board.mjs .agents/memory/sprint/STATE.json --sync --check-locks`
- **Quick Resume Query**: `node .agents/skills/to-tickets/scripts/validate-board.mjs .agents/memory/sprint/STATE.json --resume`
- **Ticket Brief Query**: `node .agents/skills/to-tickets/scripts/validate-board.mjs .agents/memory/sprint/STATE.json --brief=#29`
- **Previous Boards**: Archived at `.agents/memory/sprint/archive/` (`#01`–`#08` `enterprise-readiness`, `#09`–`#14` `polyglot-token-harness`, `#15`–`#23` `antigravity-v2-alignment`, `#24`–`#28` `ui-ux-design-system`).

## 1. Active Decisions & Constraints Snapshot
- `DEC-001`–`DEC-004`: `docs/` holds app living docs (`PRD`, `ARCHITECTURE`, `SCHEMA`, `openapi.yaml`); `.agents/memory/` holds agent workspace/index (`CODEMAP.md`); new v7 sensors default `warn`/`ask` (opt-in `strict`); full P0+P1+P2 v7.0 scope; single `project-init` router skill + slim `AGENTS.md < 2,500 B`.
- `DEC-005`–`DEC-008`: Zero-LLM bounded `CODEMAP.md` in `scan-repo.mjs`; backward-compatible `harness.json` v1/v2 + 6 presets; backward-compatible Ticketing v2 (`type`, `sliceType`, `contractRefs`, `migrationRef`, `adrRefs`, `initCommand`, `--check-scope`); `aac doctor` never executes `initCommand` without `--run-init`.
- `DEC-009`–`DEC-010`: Zero-network `tests/evals/` (`npm run eval:smoke`, excluded from tarball); lockstep bump `6.8.0 → 7.0.0` in `#38` (zero unrequested commit/tag/push).

## 2. Ticket Queue (DAG)

| Wave | Ticket | Title | Status | Blocked By | Notes / Owner |
| :--- | :--- | :--- | :---: | :--- | :--- |
| `Wave 1` | [`#29`](tickets/29-codemap-and-stale-drift.md) | Zero-LLM CODEMAP.md Generator & Missing/Stale Index Drift Detection | `done` | `None` | Tier 1 |
| `Wave 1` | [`#30`](tickets/30-harness-v2-and-presets.md) | harness.json v2 Backward-Compatible Schema & 6 Enterprise Stack Presets | `done` | `None` | Tier 2 |
| `Wave 1` | [`#31`](tickets/31-slim-agents-map.md) | Slim AGENTS.md to Pure Enterprise Router Map (< 2,500 B) | `done` | `None` | Tier 1 |
| `Wave 2` | [`#32`](tickets/32-project-init-skill.md) | Add project-init Router Skill & Non-Destructive docs/ Enterprise Templates | `done` | `#29, #31` | Tier 1 |
| `Wave 2` | [`#33`](tickets/33-warn-strict-sensors.md) | Warn-First / Strict Enterprise Sensors & Remediation Hints | `done` | `#29, #30` | Tier 2 |
| `Wave 2` | [`#34`](tickets/34-ticketing-v2-and-scope.md) | Ticketing v2 (Typed Slices, Contract/ADR Refs, --check-scope & initCommand) | `done` | `#30` | Tier 1 |
| `Wave 3` | [`#35`](tickets/35-align-workflow-skills.md) | Align Workflow Skills & Review Rubric to v7.0 Lifecycle & CODEMAP.md | `done` | `#29, #31, #32, #33, #34` | Tier 1 |
| `Wave 3` | [`#36`](tickets/36-aac-doctor-cli.md) | Add aac doctor Health & Doc-Gardening CLI Command | `done` | `#29, #30` | Tier 2 |
| `Wave 4` | [`#37`](tickets/37-evals-and-docs-parity.md) | Zero-Network Mini Eval Suite & Full Docs / Test Parity (22 Skills) | `done` | `#31, #32, #33, #34, #35, #36` | Tier 1 |
| `Wave 5` | [`#38`](tickets/38-version-7-0-0-and-audit.md) | Atomic Lockstep Bump 6.8.0 -> 7.0.0, CHANGELOG Migration Guide & Tier 2 Audit | `done` | `#37` | Tier 2 |

## 3. Traceability Matrix

| Source ID | Requirement / Budget / Threat | Ticket(s) | Public Seam | Test(s) | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `REQ-001` | Zero-LLM `CODEMAP.md` + missing/stale detection | `#29` | `scan-repo.mjs`, `session-start.cjs` | `tests/aac.test.mjs` (`v7 codemap/drift`) | `done` |
| `REQ-002` | `harness.json` v2 + 6 presets | `#30` | `harness-config.cjs`, `.agents/harness-presets/*`, `bin/cli.mjs` | `tests/aac.test.mjs` (`v7 harness v2 & presets`) | `done` |
| `REQ-003` | Slim `AGENTS.md` pure map (`< 2,500 B`) | `#31` | `AGENTS.md` | `tests/aac.test.mjs` (`P1-6`, `v7 agents map`) | `done` |
| `REQ-004` | `project-init` router skill & `docs/` templates | `#32` | `.agents/skills/project-init/*` | `tests/aac.test.mjs` (`P1-6`, `P1-7`, `v7 project-init`) | `done` |
| `REQ-005` | Warn-first/strict sensors & remediation hints | `#33` | `policy-rules.cjs`, `post-edit.cjs`, `stop-quality.cjs` | `tests/aac.test.mjs` (`v7 warn/strict sensors`) | `done` |
| `REQ-006` | Ticketing v2 (`type`, `sliceType`, refs, `--check-scope`) | `#34` | `validate-board.mjs`, templates | `tests/aac.test.mjs` (`v7 ticketing v2 & scope`) | `done` |
| `REQ-007` | Align workflow skills & rubric | `#35` | `discover`, `to-spec`, `implement`, `code-review`, `review-rubric.md`, `database-migration` | `tests/aac.test.mjs` (`P1-6`, `P1-7`, `P1-8`) | `done` |
| `REQ-008` | `aac doctor` health & doc-gardening CLI | `#36` | `bin/cli.mjs doctor` | `tests/aac.test.mjs` (`v7 aac doctor`) | `done` |
| `REQ-009` | Zero-network eval suite & docs/test parity | `#37` | `tests/evals/*`, `package.json`, `CONTEXT.md`, `README.md`, `skill-directory.md` | `npm test && npm run eval:smoke && npm run pack:check` | `done` |
| `REQ-010` | Lockstep bump `6.8.0 → 7.0.0` + Tier 2 audit | `#38` | Release files, `CHANGELOG.md`, `SECURITY.md` | `npm test && npm run eval:smoke && npm run pack:check`, `doctor`, `audit-diff` | `done` |
| `INV-005` | Version lockstep `7.0.0` | `#38` | Release files | `tests/aac.test.mjs` | `done` |
| `INV-010` | Skill description token budget (`<= 180`, `< 6,000`) | `#37` | `.agents/skills/*/SKILL.md` | `tests/aac.test.mjs` | `done` |
| `INV-011` | `docs/` app vs `.agents/memory/` agent split | `#29`, `#31`, `#32`, `#35`, `#37` | `project-init`, `AGENTS.md`, `scan-repo.mjs` | `tests/aac.test.mjs` | `done` |
| `INV-012` | Bounded `CODEMAP.md` + drift exit codes | `#29` | `scan-repo.mjs` | `tests/aac.test.mjs` | `done` |
| `INV-013` | Warn-first & v1/v2 backward compatibility | `#30`, `#33`, `#34`, `#35` | `harness-config.cjs`, `policy-rules.cjs`, `validate-board.mjs` | `tests/aac.test.mjs` | `done` |
| `INV-014` | Safe `initCommand` & preset execution | `#30`, `#36` | `harness-config.cjs`, `bin/cli.mjs` | `tests/aac.test.mjs` | `done` |
| `INV-015` | `AGENTS.md < 2,500 B` pure map | `#31` | `AGENTS.md` | `tests/aac.test.mjs` | `done` |
| `NFR-001` | `AGENTS.md < 2,500 B`, desc budget `< 6,000` | `#31`, `#37` | `AGENTS.md`, skills | `tests/aac.test.mjs` | `done` |
| `NFR-002` | `CODEMAP <= 18,000 B`, `< 3,000 ms` | `#29` | `scan-repo.mjs` | `tests/aac.test.mjs` | `done` |
| `NFR-003` | `SessionStart` drift probe `< 50 ms` | `#29` | `session-start.cjs` | `tests/aac.test.mjs` | `done` |
| `NFR-004` | `post-edit.cjs` sensor `< 10 ms` | `#33` | `post-edit.cjs` | `tests/aac.test.mjs` | `done` |
| `NFR-005` | `eval:smoke` `< 20 s`, `$0`, 0 network | `#37` | `tests/evals/run-evals.mjs` | `npm run eval:smoke` | `done` |
| `SEC-001` | Path containment / symlink rejection | `#29`, `#32`, `#36` | `scan-repo.mjs`, `project-init`, `bin/cli.mjs` | `tests/aac.test.mjs` | `done` |
| `SEC-002` | Prototype-key & shell-injection prevention | `#30`, `#36` | `harness-config.cjs`, `bin/cli.mjs` | `tests/aac.test.mjs` | `done` |
| `SEC-003` | Secret non-echoing & fail-safe guards | `#33` | `policy-rules.cjs`, `stop-quality.cjs` | `tests/aac.test.mjs` | `done` |
| `ERR-001` | Missing/stale index exit `2` + hint | `#29` | `scan-repo.mjs` | `tests/aac.test.mjs` | `done` |
| `ERR-002` | Invalid `harness.json` / version mismatch | `#30`, `#38` | `harness-config.cjs`, release files | `tests/aac.test.mjs` | `done` |
| `ERR-003` | Scope drift warn/strict exit codes | `#34` | `validate-board.mjs` | `tests/aac.test.mjs` | `done` |
| `ERR-004` | `doctor` warn/fail/`--strict` exit codes | `#36` | `bin/cli.mjs doctor` | `tests/aac.test.mjs` | `done` |

## 4. Session Handover Log

| Date | Ticket | Snapshot / SHA | Checks Verified | Next Ticket |
| :--- | :--- | :--- | :--- | :--- |
| `2026-12-26` | `Initialized` | `7d918f3e` (`v6.8.0`) | DDR, ADR-0007, spec, board created | `#29` |
| `2026-12-26` | `#29`–`#31` | `b1eb1fe5` | Wave 1 committed | `#32` |
| `2026-12-26` | `#32`–`#34` | `ea4f496a` | Wave 2 committed | `#35` |
| `2026-12-26` | `#35`–`#36` | `9575743a` | Wave 3 committed | `#37` |
| `2026-12-26` | `#37`–`#38` | `634b4665` | Wave 4–5 committed; deep pre-release audit remediations applied locally | `Release` |

## 5. Completion Gate & Lifecycle

- **Transitions**: `blocked → ready → in-progress → in-review → done`. `STATE.json` is canonical; run `validate-board.mjs .agents/memory/sprint/STATE.json --sync --check-locks` after every status change.
- **Fresh-Context-Per-Ticket Default**: Finish 1 verified ticket per fresh session (`#29` → `#30` → `#31` → `#32` → `#33` → `#34` → `#35` → `#36` → `#37` → `#38`).
