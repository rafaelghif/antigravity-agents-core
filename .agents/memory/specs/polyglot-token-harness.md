# Spec: Polyglot, Token-Efficient Modern Harness Upgrade

- **Status**: `ready-for-tickets`
- **Feature Slug**: `polyglot-token-harness`
- **DDR / PRD Source**: `.agents/memory/discovery/polyglot-token-harness.md`
- **Quality Bar**: `production` (industrial standard; MVP/stub/hardcoded shortcuts forbidden; inapplicable gates marked `N/A — <reason>`)
- **Verification Command**: `npm test && npm run pack:check`
- **Readiness Verdict**: `READY FOR TICKETS`

---

## 1. Problem, Scope & Non-Goals

- **Problem & Goal**: Close verified harness gaps in AAC `v6.6.2` across token efficiency (`run_command` output compression + secret redaction), retry loop protection (`Stop` doom-loop circuit breaker), multi-language flexibility (`.agents/harness.json`, polyglot `post-edit.cjs` & `stop-quality.cjs`, expanded `policy-rules.cjs`, optional `arch` linter gate), on-demand symbol mapping (`repo-map.mjs`), and README model-tier drift (`Source: DEC-001..DEC-007`).
- **In Scope**: `REQ-001` through `REQ-006` covering `.agents/harness-config.cjs`, `.agents/policy-rules.cjs`, `.agents/post-command.cjs`, `.agents/post-edit.cjs`, `.agents/stop-quality.cjs`, `.agents/hooks.json`, `.agents/skills/index-project/scripts/repo-map.mjs`, `bin/cli.mjs`, `README.md`, `CONTEXT.md`, and `tests/aac.test.mjs`.
- **Out of Scope**: Package version bump beyond `6.6.2` (`DEC-007`), third-party runtime npm dependencies, new rules/skills/subagents, lossy LLM summarization of logs, always-on `repo-map` in `SessionStart`.

## 2. Reusable Codebase Assets & Touchpoints (`CONTEXT.md`)

- **Shared UI / Widgets & Tokens to Reuse/Extend**: `N/A — CLI and lifecycle hook governance package with no UI layer`.
- **Shared Utils / Hooks / State Holders / Schemas / API Clients**:
  - `.agents/bounded-file.cjs` (`readBounded`)
  - `.agents/policy-rules.cjs` (`secretRules`, `matchSecretRules`, `hasSyntheticDataViolation`, `redactText`, `appendAuditLog`, `evaluateWriteGuard`)
  - `.agents/stop-quality.cjs` (`buildPlan`, `workspaceGates`, `runGate`, `writeFailureTail`)
  - `.agents/skills/index-project/scripts/scan-repo.mjs` (`IGNORE_DIRS` pattern, manifest conventions)
  - `bin/cli.mjs` (`MANAGED_FILES`, `atomicWrite`, `mergeHooks`)
- **Target Modules & Sibling Callers**: `.agents/hooks.json`, `.agents/harness-config.cjs`, `.agents/post-command.cjs`, `.agents/post-edit.cjs`, `.agents/stop-quality.cjs`, `.agents/policy-rules.cjs`, `.agents/skills/implement/scripts/audit-diff.mjs`, `.agents/skills/index-project/scripts/repo-map.mjs`, `.agents/skills/index-project/SKILL.md`, `bin/cli.mjs`, `README.md`, `CONTEXT.md`, `tests/aac.test.mjs`.

## 3. Domain Model, Invariants, State Machine & Design Diagrams

```mermaid
C4Container
    title AAC Polyglot Token-Efficient Harness Boundaries
    Person(dev, "Developer", "Runs Antigravity CLI/App")
    System_Boundary(aac, "AAC Local Harness (.agents/)") {
        Container(hooks, "hooks.json", "Antigravity JSON Protocol", "SessionStart, PreToolUse, PostToolUse, Stop")
        Container(cfg, "harness-config.cjs", "Node CJS", "Optional .agents/harness.json validator")
        Container(policy, "policy-rules.cjs", "Node CJS", "Polyglot secrets, mocks, tampering, redaction")
        Container(postCmd, "post-command.cjs", "Node CJS", "run_command redactor + compressor + spill log")
        Container(postEdit, "post-edit.cjs", "Node CJS", "Polyglot syntax back-pressure")
        Container(stop, "stop-quality.cjs", "Node CJS", "Workspace gates, arch gate, doom-loop breaker")
        Container(map, "repo-map.mjs", "Node ESM CLI", "On-demand bounded symbol outline")
    }
    ContainerDb(scratch, ".scratch/", "Ephemeral Gitignored Files", "last-cmd.log, last-gate.log, hook-state.json")
    Rel(dev, hooks, "Lifecycle events (stdin JSON)")
    Rel(hooks, postCmd, "PostToolUse run_command")
    Rel(hooks, postEdit, "PostToolUse write/edit")
    Rel(hooks, stop, "Stop")
    Rel(postCmd, policy, "redactText")
    Rel(postCmd, scratch, "atomic write last-cmd.log")
    Rel(stop, cfg, "loadHarnessConfig")
    Rel(stop, scratch, "read/write hook-state.json")
    Rel(dev, map, "on-demand CLI")
```

```mermaid
stateDiagram-v2
    [*] --> Clean
    Clean --> Retry1: Gate fails (streak 1)
    Retry1 --> Retry2: Same failure signature (streak 2 -> PIVOT)
    Retry1 --> Clean: Gate passes
    Retry1 --> Retry1: Different failure signature (streak reset to 1)
    Retry2 --> Escalated: Same failure signature (streak >= maxRetries -> allow + escalate)
    Retry2 --> Clean: Gate passes
    Retry2 --> Retry1: Different failure signature (streak reset to 1)
    Escalated --> Clean: Gate passes
```

```mermaid
erDiagram
    %% N/A — file-based governance state only; zero database schema change
```

```mermaid
sequenceDiagram
    participant Host as Antigravity Host
    participant Hook as post-command.cjs
    participant Policy as policy-rules.cjs
    participant Disk as .scratch/last-cmd.log
    Host->>Hook: PostToolUse { toolCall, result, error, workspacePaths }
    Hook->>Policy: redactText(result)
    alt Small clean output (<= minBytes and <= minLines and unredacted)
        Hook-->>Host: {}
    else Redacted or large output
        opt Large output (> minBytes or > minLines)
            Hook->>Disk: atomic write bounded redacted log (<= 512 KB)
        end
        Hook-->>Host: { overwriteResult: compact summary + log pointer }
    end
```

| ID | Invariant | Forbidden State / Transition | Enforced By | Source |
| :--- | :--- | :--- | :--- | :--- |
| `INV-001` | `post-command.cjs` always runs `redactText()` before spilling to `.scratch/last-cmd.log` or emitting `overwriteResult`. | Raw secret literal written to spill log or returned to model context. | `post-command.cjs`, `tests/aac.test.mjs` | `DEC-001` |
| `INV-002` | Clean `run_command` outputs `<= minBytes` and `<= minLines` return `{}` unchanged. | Altering or truncating small clean command output. | `post-command.cjs`, `tests/aac.test.mjs` | `DEC-001` |
| `INV-003` | Identical `Stop` failure signatures escalate at `maxRetries - 1` (min 2 when `maxRetries >= 2`) and stop returning `continue` at `attempt >= maxRetries`. | Infinite `decision: "continue"` loop on an unchanged failure signature. | `stop-quality.cjs`, `tests/aac.test.mjs` | `DEC-002` |
| `INV-004` | Existing malformed `.agents/harness.json` fails closed with an explicit error; absent file uses safe zero-config defaults. | Silently ignoring a broken `.agents/harness.json`. | `harness-config.cjs`, `tests/aac.test.mjs` | `DEC-003` |

| State | Allowed Transitions | Forbidden Transitions | Trigger / Guard |
| :--- | :--- | :--- | :--- |
| `Clean` | `Retry1` | `Escalated` | Gate failure initializes streak `1` (`Source: DEC-002`) |
| `Retry1` | `Clean`, `Retry1`, `Retry2` | `Escalated` (when `maxRetries >= 3`) | Same failure hash increments streak; different hash resets to `1` (`Source: DEC-002`) |
| `Retry2` | `Clean`, `Retry1`, `Escalated` | `Retry2` forever | Streak reaching `maxRetries` emits `allow` with escalation notice (`Source: DEC-002`) |

- **UI States (if UI)**: `N/A — no UI`.

## 4. Functional Requirements & Acceptance Criteria

| ID | Requirement | Given / When / Then | Priority | Source |
| :--- | :--- | :--- | :---: | :--- |
| `REQ-001` | Optional `.agents/harness.json` loader & polyglot `policy-rules.cjs` | **Given** a repo with optional `.agents/harness.json` (or absent), **when** `loadHarnessConfig(root)` or `policy-rules.cjs` evaluates JS/TS/Py/Go/Rust/Java/C#/PHP/Ruby snippets, **then** valid config overrides apply cleanly, malformed config throws, modern secret/mock/tamper patterns are caught, and hardcoded `aac.test.mjs` is moved to AAC's local `.agents/harness.json` (`exemptFiles`). | `must` | `DEC-003`, `DEC-005` |
| `REQ-002` | `PostToolUse` `run_command` redactor & deterministic compressor | **Given** a `PostToolUse` payload for `run_command`, **when** output contains secrets or exceeds `minBytes`/`minLines`, **then** secrets are masked with `<REDACTED:<rule>>`, full bounded redacted log spills atomically to `.scratch/last-cmd.log`, and `overwriteResult` returns a compact failure-preserving summary + pointer; small clean outputs return `{}`. | `must` | `DEC-001` |
| `REQ-003` | Zero-dep on-demand `repo-map.mjs` symbol outline | **Given** a multi-language directory, **when** `repo-map.mjs` runs with `--root`, optional `--scope`, `--budget-chars`, or `--json`, **then** it emits a sorted, budget-capped symbol outline across JS/TS/Go/Rust/Py/Dart/Java/Kotlin/Swift/PHP/Ruby/C# without touching `SessionStart`. | `must` | `DEC-006` |
| `REQ-004` | Polyglot `post-edit.cjs` back-pressure hook | **Given** a `PostToolUse` file-edit event on `.json`, `.js/.mjs/.cjs`, `.py`, `.go`, `.sh` (or custom `.agents/harness.json` `syntax`), **when** syntax is invalid, **then** `overwriteResult` returns a compact redacted file:line diagnostic; when valid or checker binary is missing, it returns `{}`. | `must` | `DEC-004` |
| `REQ-005` | `Stop` doom-loop circuit breaker, polyglot manifests & optional `arch` gate | **Given** changed files in `Stop`, **when** checks run across supported manifests (adding Gradle, Maven, Composer, Gemfile, `.csproj`/`.sln`, `go.work`, Python `uv`/`poetry`/`ruff`/`mypy`) and optional `.agents/harness.json` `gates`/`arch`, **then** identical repeated failures escalate at attempt `maxRetries - 1` (PIVOT) and stop auto-continuing at `maxRetries`. | `must` | `DEC-002`, `DEC-003`, `DEC-005` |
| `REQ-006` | CLI `MANAGED_FILES`, README drift fix, `CONTEXT.md` update & regression suite | **Given** AAC `init`/`upgrade`/`uninstall`, **when** tests and packaging run, **then** all new `.cjs` helpers are installed/pruned safely, `README.md` subagent model tiers match frontmatter (`implementation-reviewer`: `inherit`, Tier 2 reviewers: `pro`), `CONTEXT.md` reflects new seams, and `npm test && npm run pack:check` exits `0`. | `must` | `DEC-007` |

## 5. Non-Functional & Performance Optimization Budgets

| ID | Attribute | Budget / Target | Optimization Strategy | Measurement Method | Behavior When Exceeded | Source |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `NFR-001` | `post-command.cjs` latency | `< 100` ms on `200` KB stdout | Pure Node single-pass ANSI strip, line dedup, bounded `512` KB spill | Unit test timing in `tests/aac.test.mjs` | Bounded stdin (`4` MB cap) falls back safely to `{}` | `DEC-001` |
| `NFR-002` | `post-edit.cjs` timeout | `<= 3,000` ms per edit | Fast syntax parsers only (`node --check`, `gofmt -e`, `python3 -B`, `bash -n`) | `spawnSync` `timeout: 3000` + unit test | Killed via `SIGKILL`, returns `{}` | `DEC-004` |
| `NFR-003` | `repo-map.mjs` latency & budget | `< 2,000` ms, strictly `<= budgetChars` | Prune `IGNORE_DIRS`, cap depth `5`, max files `2,000`, line-level packing | CLI test with `--budget-chars` | Stops packing cleanly and marks `truncated: true` | `DEC-006` |
| `NFR-004` | Always-on token ceiling | `AGENTS.md < 3,500` B; `0` bytes added to `SessionStart` | Zero changes to `AGENTS.md` or `SessionStart` message output | `tests/aac.test.mjs` (`P1-6`, `P1-1`) | CI fails test if exceeded | `DEC-006` |

## 6. Security, Credential Hygiene & Abuse Cases

| ID | Threat / Control Area | Rule | Verification | Source |
| :--- | :--- | :--- | :--- | :--- |
| `SEC-001` | Secret leakage in command stdout & spill logs | Redact `secretRules` before writing `.scratch/last-cmd.log` and before returning `overwriteResult` (even when compression is disabled). | Non-echoing assertions on both `overwriteResult` and `.scratch/last-cmd.log` | `DEC-001`, `DEC-005` |
| `SEC-002` | Path traversal / symlink escape in `exemptFiles` & syntax checks | Normalize paths relative to repo root, reject `..`/absolute paths in `exemptFiles`, and reject symlink targets outside regular files (`readBounded`). | Unit test with traversal `exemptFiles` and malformed config | `DEC-003`, `DEC-004` |
| `SEC-003` | Credential & secret hygiene (polyglot rules + non-echoing) | Expand `secretRules` (`sk-proj-`, `sk-ant-`, `github_pat_`, `npm_`, `pypi-`, `hf_`, `ENCRYPTED PRIVATE KEY`); report rule ID only, never raw value. | Expanded synthetic secret corpus test in `tests/aac.test.mjs` | `DEC-005` |

## 7. Configurability, Logging, API Contract & Persistence

- **Config Contract (Zero Hardcoded Values)**:
  - Env vars: `AAC_CMD_COMPRESS_MIN_BYTES` (default `4096`), `AAC_CMD_COMPRESS_MIN_LINES` (default `80`), `AAC_CMD_COMPRESS_DISABLE` (`0` default), `AAC_STOP_MAX_RETRIES` (default `3`, range `1..10`).
  - Optional `.agents/harness.json` (`<= 64 KB`, `version: 1`): `{ version, exemptFiles?: string[], syntax?: Record<string, string[]>, gates?: Record<string, { command: string[], type: string }>, arch?: string[][], stop?: { maxRetries?: number } }`. (`Source: DEC-003`)
- **Logging & Audit Contract**: Reuse `appendAuditLog` in `.agents/policy-rules.cjs` (`AAC_HOOK_AUDIT_LOG=1`); redact all emitted/spilled content with `<REDACTED:<rule>>`. (`Source: DEC-001`)
- **API Contract & Schema Compatibility**: `N/A — internal CLI/hook module only; preserves Antigravity hook stdin/stdout JSON contract (decision / overwriteResult / injectSteps) and backwards-compatible zero-config behavior when .agents/harness.json is absent.` (`Source: DEC-003`)
- **Entry Signatures / Schemas**:
  - `loadHarnessConfig(rootDir) -> { version: 1, exemptFiles: string[], syntax: object, arch: string[][], stop: { maxRetries: number | null }, gates: object | null }`
  - `processPostCommand(payload) -> {} | { overwriteResult: string }`
  - `processPostEdit(payload) -> {} | { overwriteResult: string }`
  - `repo-map.mjs [--root <dir>] [--scope <rel>] [--budget-chars <n>] [--json] [--help]`
- **Persistence & Migrations**: `N/A — ephemeral gitignored .scratch/last-cmd.log and .scratch/hook-state.json only; no database schema change.`

| ID | Condition | Status / Code | Recovery Behavior | Source |
| :--- | :--- | :--- | :--- | :--- |
| `ERR-001` | Malformed JSON or invalid schema in `.agents/harness.json` | Thrown `Error` (Stop returns `continue`; PreToolUse returns `ask`) | Fail closed with actionable field error | `DEC-003` |
| `ERR-002` | Unparseable stdin or oversized payload in `post-command.cjs` / `post-edit.cjs` | Returns `{}` (exit `0`) | Avoid breaking host tool loop on malformed hook input | `DEC-001`, `DEC-004` |
| `ERR-003` | Corrupt `.scratch/hook-state.json` or missing `repo-map.mjs` root | State resets to `{}`; `repo-map.mjs` exits `1` (`FAIL:`) | Recover cleanly without blocking verification | `DEC-002`, `DEC-006` |

## 8. Resilience, Rollout, Observability & Test Strategy

- **Failure Modes**: Hook timeouts enforced (`post-edit.cjs`: `3,000` ms child, `5` s hook; `post-command.cjs`: pure JS `5` s hook; `stop-quality.cjs`: shared deadline `<= 110,000` ms). Unwritable `.scratch/` fails open cleanly for telemetry/spill/state.
- **Rollout, Feature-Flag, Canary & Rollback SOP**: `N/A — non-deployed local CLI package (v6.6.2 unchanged; users opt out per env via AAC_CMD_COMPRESS_DISABLE=1 or hooks.json enabled: false, and rollback via git/backup in .scratch/backups/).`
- **Observability (SLI/SLO & Runbook)**: `N/A — no runtime service (opt-in local metadata telemetry in .scratch/hook-audit.jsonl when AAC_HOOK_AUDIT_LOG=1; hook stderr/logs omit raw secrets).`
- **Public Seams & Test Matrix**: happy path, boundary (`N-1`/`N`/`N+1` compression thresholds, `budget-chars`, retry streaks `1/2/3`), malformed config/stdin/state, secret non-echoing (stdout + `.scratch/last-cmd.log`), traversal rejection in `exemptFiles`, absent binary skip in `post-edit.cjs`, multi-language syntax/mock/tamper/manifest checks, CLI `init`/`upgrade`/`uninstall` manifest coverage.

## 9. Traceability Matrix

| Source ID | Related IDs covered by the same check | Ticket(s) | Public Seam | Test(s) |
| :--- | :--- | :--- | :--- | :--- |
| `REQ-001` | `INV-004`, `SEC-002`, `SEC-003`, `ERR-001` | Assigned on the board | `harness-config.cjs`, `policy-rules.cjs`, `audit-diff.mjs` | `tests/aac.test.mjs` (harness config + polyglot rules) |
| `REQ-002` | `INV-001`, `INV-002`, `NFR-001`, `SEC-001`, `ERR-002` | Assigned on the board | `post-command.cjs`, `.agents/hooks.json` (`run_command`) | `tests/aac.test.mjs` (post-command redact + compress) |
| `REQ-003` | `NFR-003`, `NFR-004`, `ERR-003` | Assigned on the board | `repo-map.mjs` CLI | `tests/aac.test.mjs` (repo-map polyglot + budget) |
| `REQ-004` | `NFR-002`, `ERR-002` | Assigned on the board | `post-edit.cjs`, `.agents/hooks.json` (`post-edit-backpressure`) | `tests/aac.test.mjs` (polyglot syntax + graceful skip) |
| `REQ-005` | `INV-003`, `ERR-003` | Assigned on the board | `stop-quality.cjs` | `tests/aac.test.mjs` (doom-loop streak + polyglot/arch) |
| `REQ-006` | `NFR-004` | Assigned on the board | `bin/cli.mjs`, `README.md`, `CONTEXT.md` | `tests/aac.test.mjs` (`P0-1`, `P1-6`) + `npm run pack:check` |

## 10. Production Readiness Definition & Open Questions

- [x] Every requirement, invariant, NFR, security, config, and logging rule maps to a source, seam, and test.
- [x] Existing shared UI primitives, helpers, and sibling callers are mapped.
- [x] No blocking `OQ-###` remains (`Status: ready-for-tickets`).

| ID | Type | Statement | Impact | Owner | Resolution | Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `ASM-001` | `assumption` | Antigravity `PostToolUse` sends `result` on `run_command` and honors `overwriteResult`. | `REQ-002` | Maintainer | Verified in official docs; covered by unit tests against documented contract. | `assumed` |
