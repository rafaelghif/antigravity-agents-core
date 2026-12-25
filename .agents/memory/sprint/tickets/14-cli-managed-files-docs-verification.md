# Ticket #14: CLI `MANAGED_FILES`, README Drift Fix, `CONTEXT.md` & Verification

- **Size**: `M` | **Risk Tier**: `Tier 1` | **Quality Tier**: `production`
- **Status**: `done`
- **Blocked by**: `#10`, `#11`, `#12`, `#13`
- **Spec / DDR**: `.agents/memory/specs/polyglot-token-harness.md`, `.agents/memory/discovery/polyglot-token-harness.md`
- **Source Requirements**: `REQ-006` | **Source Decisions**: `DEC-007` | **Traceability**: `NFR-004`

## 1. Outcome & Scope
- **Demoable Outcome**: All new managed `.cjs` helpers ship cleanly via `bin/cli.mjs` (`init`/`upgrade`/`uninstall`), `README.md` subagent model tiers match frontmatter, `CONTEXT.md` documents the new seams/env vars, and comprehensive tests prove every new requirement without raising `AGENTS.md` size or `SessionStart` output.
- **Scope**: Update `bin/cli.mjs` (`MANAGED_FILES`), fix `README.md` subagent model table, update `CONTEXT.md`, add `polyglot-token-harness` tests in `tests/aac.test.mjs`, and run full verification (`npm test && npm run pack:check && audit-diff.mjs`).

## 2. Reusable Codebase Assets & Touchpoints
- **Reuse (`path:symbol`)**: `bin/cli.mjs:MANAGED_FILES`, `tests/aac.test.mjs:cleanHookEnv,runHook`
- **Callers Checked (`rg -n`)**: `tests/aac.test.mjs` (`P0-1`, `P0-4`, `P0-7`, `P1-1`, `P1-6`, `P1-9`).

### Exact File Touchpoints
| Action | File Path | Symbols / Exports | Responsibility |
| :--- | :--- | :--- | :--- |
| `MODIFY` | `bin/cli.mjs` | `MANAGED_FILES` | Track `harness-config.cjs`, `post-command.cjs`, `post-edit.cjs` |
| `MODIFY` | `README.md` | Subagents & Hooks sections | Fix `implementation-reviewer` (`inherit`) and Tier 2 (`pro`) drift; document new hooks/scripts |
| `MODIFY` | `CONTEXT.md` | §2 & §5 | Document new env vars, `.agents/harness.json`, new `.cjs` helpers, and `repo-map.mjs` |
| `MODIFY` | `tests/aac.test.mjs` | `P0-1` + new harness suite | Test all `REQ-001..006`, `INV-001..004`, `NFR-001..004`, `SEC-001..003`, `ERR-001..003` |

## 3. Contracts, Invariants & Data, Schema & Error Matrix
- **Invariants & Rules**: `INV-005` (`6.6.2` lockstep untouched), `NFR-004` (`AGENTS.md < 3,500` B, `SessionStart` unchanged on clean repos), `.agents/harness.json` stays project-owned (NOT in `MANAGED_FILES`).
- **Public Seam**: `npm test && npm run pack:check`

| Surface / Field | Type, Bounds & Format | Error Condition | Status / Code & Recovery |
| :--- | :--- | :--- | :--- |
| `MANAGED_FILES` | Includes `.agents/harness-config.cjs`, `.agents/post-command.cjs`, `.agents/post-edit.cjs` | Missing from install/uninstall | Caught by `P0-1` CLI test |

## 4. Do-Not-Invent Guards & Acceptance Criteria
- **Do-Not-Invent**: Do not bump `package.json` version. Do not add `.agents/harness.json` to `MANAGED_FILES`.
- **Verification Command**: `npm test && npm run pack:check`
- [x] **Given** `aac init` and `aac uninstall` on a temp dir, **when** CLI runs, **then** all 3 new `.cjs` helpers install and uninstall cleanly while `.agents/harness.json` is never overwritten (`REQ-006`).
- [x] **Given** `README.md`, **when** checked against `.agents/agents/*.md`, **then** model tiers match (`implementation-reviewer: inherit`, `adversarial-reviewer`/`security-auditor`/`architecture-planner: pro`) (`REQ-006`).
- [x] **Given** the complete workspace, **when** `npm test && npm run pack:check && node .agents/skills/implement/scripts/audit-diff.mjs` runs, **then** all exit `0` with `AGENTS.md < 3,500` B (`NFR-004`).

## 5. Completion Proof & Downstream Delta
- **Post-Ticket Self-Check & Review**: `Tier 1 APPROVE` | **Commit SHA**: `uncommitted`
- **Verification Output**: `npm test && npm run pack:check && audit-diff.mjs -> exit 0 (17/17 pass)`
