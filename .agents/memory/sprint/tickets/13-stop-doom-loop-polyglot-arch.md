# Ticket #13: `Stop` Doom-Loop Circuit Breaker, Polyglot Gates & `arch` Seam

- **Size**: `M` | **Risk Tier**: `Tier 2` | **Quality Tier**: `production`
- **Status**: `done`
- **Blocked by**: `#09`
- **Spec / DDR**: `.agents/memory/specs/polyglot-token-harness.md`, `.agents/memory/discovery/polyglot-token-harness.md`
- **Source Requirements**: `REQ-005` | **Source Decisions**: `DEC-002`, `DEC-003`, `DEC-005` | **Traceability**: `INV-003`, `ERR-003`

## 1. Outcome & Scope
- **Demoable Outcome**: `quality-gate-stop-sensor` stops infinite retry loops on repeated identical failures (`PIVOT` on attempt 2, `allow` + escalation on attempt 3), detects additional language manifests (Gradle, Maven, Composer, Gemfile, `.csproj`/`.sln`, `go.work`, Python `uv`/`poetry`/`ruff`/`mypy`), and executes optional `.agents/harness.json` `gates` / `arch` structural checks.
- **Scope**: Extend `.agents/stop-quality.cjs` with bounded `.scratch/hook-state.json` retry tracking, optional `loadHarnessConfig` integration, expanded manifest/gate detection, and optional `arch` commands.

## 2. Reusable Codebase Assets & Touchpoints
- **Reuse (`path:symbol`)**: `.agents/harness-config.cjs:loadHarnessConfig`, `.agents/bounded-file.cjs:readBounded`, `.agents/policy-rules.cjs:appendAuditLog,redactText`
- **Config & Structured Logger Seams**: `AAC_STOP_MAX_RETRIES` (default `3`, `1..10`), optional `.agents/harness.json` (`gates`, `arch`, `stop.maxRetries`).
- **Callers Checked (`rg -n`)**: `.agents/hooks.json` (`quality-gate-stop-sensor`), `tests/aac.test.mjs` (`P0-7`, deadline test).

### Exact File Touchpoints
| Action | File Path | Symbols / Exports | Responsibility |
| :--- | :--- | :--- | :--- |
| `MODIFY` | `.agents/stop-quality.cjs` | `checkStop`, `workspaceGates`, `manifests`, `recordFailureStreak`, `clearFailureStreak` | Doom-loop breaker, polyglot manifests, `harness.json` `gates` + `arch` |

## 3. Contracts, Invariants & Data, Schema & Error Matrix
- **Invariants & Rules**: `INV-003` (`streak < maxRetries - 1` -> normal `continue`; `streak === maxRetries - 1` -> `continue` with `PIVOT REQUIRED`; `streak >= maxRetries` -> `allow` with escalation notice), passing check resets streak, corrupt `.scratch/hook-state.json` resets cleanly (`ERR-003`).
- **Public Seam**: `module.exports = async function checkStop(payload)`

| Surface / Field | Type, Bounds & Format | Error Condition | Status / Code & Recovery |
| :--- | :--- | :--- | :--- |
| `.scratch/hook-state.json` | JSON map `<= 64 KB`, max 32 conversations, atomic write | Corrupt/unreadable file | Reset cleanly to `{}` (`ERR-003`) |
| `AAC_STOP_MAX_RETRIES` | Integer `1..10`, default `3` | Invalid/out-of-range | Fall back to `3` |

## 4. Do-Not-Invent Guards & Acceptance Criteria
- **Do-Not-Invent**: Preserve existing `Stop` deadline sharing, process-group termination, non-echoing tail log, and cache fingerprint behavior. Work safely even when `harness-config.cjs` is absent in minimal fixtures? No — require it gracefully (`try/catch` only on missing module; rethrow malformed `.agents/harness.json` config error so `INV-004` stays fail-closed!).
- **Verification Command**: `npm test && npm run pack:check`
- [x] **Given** the same failing `Stop` check runs 3 times for the same `conversationId`, **when** `checkStop` runs, **then** attempt 1 returns `continue`, attempt 2 returns `continue` with `PIVOT REQUIRED`, and attempt 3 returns `allow` with escalation note (`INV-003`, `REQ-005`).
- [x] **Given** a passing check after failure, **when** `checkStop` runs, **then** retry streak clears (`INV-003`).
- [x] **Given** `.agents/harness.json` defining `arch` or custom `gates`, **when** `checkStop` runs on a dirty tree, **then** it runs them under the shared deadline (`REQ-005`).

## 5. Completion Proof & Downstream Delta
- **Post-Ticket Self-Check & Review**: `Tier 2 APPROVE` | **Commit SHA**: `uncommitted`
- **Verification Output**: `npm test && npm run pack:check && audit-diff.mjs -> exit 0 (17/17 pass)`
