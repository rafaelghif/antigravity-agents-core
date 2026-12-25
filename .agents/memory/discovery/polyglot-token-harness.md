# Discovery Decision Record: Polyglot, Token-Efficient Modern Harness Upgrade

- **Feature Slug**: `polyglot-token-harness`
- **Date**: `2026-12-25`
- **Status**: `confirmed`
- **Next Artifact**: `.agents/memory/specs/polyglot-token-harness.md`

> Provenance rule: cite `DEC-###`, `path:line`, or a live primary-source URL (`/research` / `search_web`). Unknowns stay `OQ-###` (`open`); inapplicable areas use `N/A — <reason>`.

---

## 1. Problem, Goal & Non-Goals

- **Problem & Goal**: AAC `v6.6.2` has a lean constitution (`AGENTS.md`: 3,054 B), scoped rules (17,171 B), single-agent delivery, and cross-platform lifecycle hooks, but exhibits five concrete harness gaps verified against current repo source and 2026 agent-harness research:
  1. Uncompressed, unredacted `run_command` tool outputs enter model context verbatim and compound across turns.
  2. `Stop` quality gate has no deterministic doom-loop circuit breaker (repeated identical failures return `decision: "continue"` until `MAX_INVOCATIONS`).
  3. `post-edit-backpressure` only checks `.json/.js/.mjs/.cjs`, `stop-quality.cjs` misses JVM/.NET/PHP/Ruby/`go.work`/`uv`/`poetry`/`ruff`/`mypy` and has no declarative project config override.
  4. `policy-rules.cjs` uses JS/Dart-skewed regexes, hardcodes `aac.test.mjs` in a generic shipped rule, and provides no optional structural/AST linter seam.
  5. `scan-repo.mjs` maps directories and manifests only; no zero-dependency on-demand symbol outline exists to reduce multi-turn exploration tax.
  6. Documentation drift: `README.md` lists stale subagent model tiers compared to `.agents/agents/*.md` frontmatter and `tests/aac.test.mjs`.
- **Success Metrics**:
  - `run_command` outputs exceeding `4,096` bytes or `80` lines are deterministically compressed with secret redaction and full redacted output spilled to `.scratch/last-cmd.log`; outputs below threshold pass through unchanged.
  - Identical `Stop` gate failure signatures trigger a `PIVOT` directive on attempt 2 and stop auto-continuing on attempt 3 (`decision: "allow"` with explicit escalation note).
  - Zero-dependency polyglot syntax/gate coverage across JS/TS, Python, Go, Rust, Dart/Flutter, Swift, Elixir, JVM (Gradle/Maven), .NET, PHP, Ruby, and shell scripts, plus custom commands via optional `.agents/harness.json`.
  - On-demand `repo-map.mjs` returns a budget-capped (`<= 6,000` chars default) symbol outline without adding bytes to `SessionStart` or `AGENTS.md`.
  - Existing `npm test`, `npm run pack:check`, and `audit-diff.mjs` exit `0` with zero new runtime npm dependencies.
- **Non-Goals**:
  - Bumping `package.json` version beyond `6.6.2` (deferred to explicit release request; keeps `INV-005` lockstep intact).
  - Adding third-party npm dependencies (must stay zero-dependency Node `>=22`).
  - Adding new rules, skills, or subagents (existing catalog counts are contract-tested in `tests/aac.test.mjs`).
  - Lossy LLM summarization of terminal/test logs or mid-turn prompt-cache-breaking compaction.
  - Always-on `repo-map` injection into `SessionStart`.

## 2. Existing Codebase Reuse & Constraints (`CONTEXT.md`)

- **Reusable UI Primitives / Widgets / Tokens**: `N/A — CLI and hook governance package with no UI layer`.
- **Reusable Utils / API Clients / State Holders / Schemas**:
  - `.agents/bounded-file.cjs:3` (`readBounded`) — symlink-safe bounded regular-file reader.
  - `.agents/policy-rules.cjs:125` (`secretRules`, `matchSecretRules`, `hasSyntheticDataViolation`, `redactText`, `appendAuditLog`, `evaluateWriteGuard`).
  - `.agents/stop-quality.cjs:1` (`buildPlan`, `workspaceGates`, `runGate`, `writeFailureTail`).
  - `.agents/skills/index-project/scripts/scan-repo.mjs:1` (manifest detection and `IGNORE_DIRS`).
  - `bin/cli.mjs:62` (`MANAGED_FILES`, `atomicWrite`, `mergeHooks`).
- **Existing Constraints / Conflicts**:
  - `AGENTS.md` `< 3,500` B; every `.agents/rules/*.md` `< 24,000` B; skill/subagent descriptions `<= 125` chars (`tests/aac.test.mjs`).
  - Rule, skill, and subagent catalogs are asserted by exact list in `tests/aac.test.mjs`.
  - Windows `cmd.exe` inline hook safety: encode quotes as `\x22`, `$` as `\x24`, backticks as `\x60` (`ADR-0004`, `LESSONS.md` `L-001`).
  - All managed `.cjs` helpers installed by `bin/cli.mjs` must be registered in `MANAGED_FILES` and follow `INV-001..003`.

## 3. Architecture, Config & Live-Researched Decisions

| ID | Decision | Alternatives Considered | Rationale (6 Pillars) | Trade-Off / Ceiling | Primary Source / Citation | Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `DEC-001` | Add `PostToolUse` hook on `run_command` (`.agents/post-command.cjs`) combining `redactText()` + deterministic output compression + spill log to `.scratch/last-cmd.log`. | (a) Leave raw stdout; (b) LLM summarization; (c) Require external Rust binary (`rtk`). | Zero-dep Node helper fits AAC; preserves exact error lines/file:line; Antigravity natively supports `result` and `overwriteResult`. | Output `<= 4 KB` & `<= 80` lines passes through; regex test-summary folding is best-effort per runner. | [Antigravity hooks](https://antigravity.google/docs/hooks/), [Claude Code microcompaction](https://docs.anthropic.com/en/docs/claude-code/hooks), [RTK](https://github.com/rtk-ai/rtk) | `settled` |
| `DEC-002` | Add deterministic `Stop` doom-loop circuit breaker backed by `.scratch/hook-state.json` (keyed by `conversationId`, bounded & pruned). | (a) Prompt-only circuit breaker in `AGENTS.md`; (b) Hard infinite `continue` until `MAX_INVOCATIONS`. | Stops quota-draining retry loops deterministically on repeated identical failure signatures; attempt 2 forces PIVOT, attempt 3 stops auto-continue with clear escalation message. | State lives in gitignored `.scratch/`; unwritable scratch fails open to current behavior without breaking `Stop`. | [LangChain Deep Agents middleware](https://docs.langchain.com/oss/python/langchain/middleware/built-in), `.agents/stop-quality.cjs` | `settled` |
| `DEC-003` | Introduce optional `.agents/harness.json` loaded and strictly validated by `.agents/harness-config.cjs`; zero-config defaults remain unchanged when absent. | (a) Hardcode every build tool in JS; (b) Mandatory config file on `init`. | Supports any language/monorepo (Bazel, Gradle, Maven, .NET, PHP, Ruby, `turbo`/`nx`/`uv`/`ruff`/`mypy`) and custom `arch`/`syntax`/`exemptFiles` without bloating `init`. | Malformed existing `.agents/harness.json` fails closed with clear error rather than silently ignoring user policy. | `.agents/stop-quality.cjs`, [OpenAI Harness Engineering](https://openai.com/index/harness-engineering/) | `settled` |
| `DEC-004` | Extract `post-edit-backpressure` logic to `.agents/post-edit.cjs` with polyglot fast syntax checks (`.json`, `.js/.mjs/.cjs`, `.py`, `.go`, `.sh`, plus configured `syntax` rules) gracefully skipping absent binaries. | (a) Inline `node -e` growing past readability; (b) Spawn heavy `tsc`/`cargo check` per edit. | Matches existing `stop-quality.cjs` / `git-guard.cjs` thin-loader pattern; instant local syntax checks only (`<= 3,000` ms). | Heavy typecheckers (`tsc`, `cargo clippy`, `mypy`) remain in `Stop`. | [Antigravity hooks](https://antigravity.google/docs/hooks/), `ADR-0004` | `settled` |
| `DEC-005` | Expand `policy-rules.cjs` polyglot secret/mock/tamper patterns, remove hardcoded `aac.test.mjs` into repo-local `.agents/harness.json`, and support optional `arch` gate commands in `stop-quality.cjs` / `audit-diff.mjs`. | (a) Keep JS/Dart-only regexes; (b) Bundle `ast-grep`/`semgrep` binaries. | Zero-dep core improves coverage across Python/Go/Rust/Java/Kotlin/C#/PHP/Ruby; optional `arch` command lets repos plug in `ast-grep`/`semgrep`/`dependency-cruiser` with actionable error guidance. | Regex cannot replace full AST analysis; `arch` gate bridges that gap whenever installed. | [OpenAI Harness Engineering](https://openai.com/index/harness-engineering/), `.agents/policy-rules.cjs` | `settled` |
| `DEC-006` | Add zero-dep on-demand `.agents/skills/index-project/scripts/repo-map.mjs` (`--root`, `--scope`, `--budget-chars`, `--json`), keeping it out of `SessionStart`. | (a) Inject repo map into `SessionStart`; (b) Require tree-sitter native bindings. | Avoids always-on prefix bloat (Pi vs Oh My Pi lesson); uses optional `ctags` if available with zero-dep multi-language signature extraction fallback. | Fallback extractor is heuristic (exports/defs/signatures), not full cross-file PageRank graph. | [Aider Repo Map](https://aider.chat/docs/repomap.html), `.agents/skills/index-project/scripts/scan-repo.mjs` | `settled` |
| `DEC-007` | Keep `package.json` version at `6.6.2` and fix `README.md` subagent model drift to match `.agents/agents/*.md` and `tests/aac.test.mjs`. | (a) Unrequested version bump to `6.7.0`. | Respects release consent and preserves `INV-005` lockstep across installers/workflows. | Release bump happens separately when user authorizes publishing. | `tests/aac.test.mjs:1032`, `README.md` | `settled` |

- **Configurability & Env Contract**:
  - `AAC_CMD_COMPRESS_MIN_BYTES` (integer, default `4096`, min `512`, max `1048576`)
  - `AAC_CMD_COMPRESS_MIN_LINES` (integer, default `80`, min `20`, max `10000`)
  - `AAC_CMD_COMPRESS_DISABLE` (`"0"` default | `"1"`/`"true"` to skip compression while keeping secret redaction active!)
  - `AAC_STOP_MAX_RETRIES` (integer, default `3`, min `1`, max `10` in `.agents/stop-quality.cjs`)
  - Optional project file: `.agents/harness.json` (versioned schema, strict validation, bounded `<= 64 KB`).
- **Structured Logging & Audit Trail**: Reuse `appendAuditLog` in `.agents/policy-rules.cjs` (`AAC_HOOK_AUDIT_LOG=1`) and keep hook stdout strictly single-line Antigravity JSON with `<REDACTED:<rule>>` masking.

## 4. Domain Language, Invariants & UI/State Behavior

| ID | Term / Invariant | Exact Definition | Forbidden State / Transition | Source |
| :--- | :--- | :--- | :--- | :--- |
| `INV-001` | Redact Before Spill or Emit | `post-command.cjs` must run `redactText()` before writing `.scratch/last-cmd.log` and before returning `overwriteResult`. | Raw secret literal written to `.scratch/last-cmd.log` or echoed in `overwriteResult`. | `DEC-001` |
| `INV-002` | Lossless Small Output Passthrough | Commands whose output is `<= minBytes` and `<= minLines` and contain no secrets must return `{}` (unchanged). | Truncating or altering short, clean command output. | `DEC-001` |
| `INV-003` | Bounded Doom-Loop Streak | Repeated identical `Stop` failure signatures for the same `conversationId` must escalate at `attempt == maxRetries - 1` (minimum 2 when `maxRetries >= 2`) and stop returning `continue` at `attempt >= maxRetries`. | Infinite `decision: "continue"` loop on an unchanged failure signature. | `DEC-002` |
| `INV-004` | Fail-Closed Corrupt Harness Config | If `.agents/harness.json` exists and fails JSON/schema validation, `harness-config.cjs` throws a typed config error so callers fail closed rather than silently dropping policy overrides. | Silently ignoring a broken `.agents/harness.json`. | `DEC-003` |

- **State Machine (`ST-001`)**: `Stop` retry streak per `(conversationId, failureKey)`: `0 (clean)` → `1 (continue: fix)` → `2 (continue: PIVOT REQUIRED)` → `3 (allow: ESCALATED / stop looping)`. Any passing check or different failure signature resets/updates the streak cleanly.
- **Authorization / Tenancy (`SEC-001..003`)**: Local single-user developer CLI/hooks; reject symlink escapes, traversal paths in `exemptFiles`, and unapproved shell interpolation (spawn with explicit argv array where possible; config `arch`/`syntax` commands run strictly from repo-owned `.agents/harness.json`).
- **UI States (if UI)**: `N/A — CLI and lifecycle hook governance package with no UI layer`.

## 5. Data Contracts, Performance & Verification

| Contract / Seam | Schema & Bounds | Idempotency & Concurrency | Error Contract (`ERR-###`) | Source |
| :--- | :--- | :--- | :--- | :--- |
| `.agents/harness-config.cjs` (`loadHarnessConfig(rootDir)`) | Reads optional `.agents/harness.json` (`<= 64 KB`), strict keys (`version`, `exemptFiles`, `syntax`, `gates`, `arch`, `stop`) | Pure read, cached per invocation | `ERR-001`: malformed JSON/schema throws descriptive error | `DEC-003` |
| `.agents/post-command.cjs` (`processPostCommand(payload)`) | Stdin `<= 4 MB`, `result` string, spill log `<= 512 KB` atomic temp+rename | Atomic write via PID temp file | `ERR-002`: unparseable payload returns `{}` (never crashes tool loop) | `DEC-001` |
| `.agents/post-edit.cjs` (`processPostEdit(payload)`) | File `<= 1 MB`, syntax subprocess timeout `<= 3,000` ms | Read-only check, no `__pycache__` writes | Missing syntax binary skips silently (`{}`) | `DEC-004` |
| `.agents/stop-quality.cjs` | Adds doom-loop state `.scratch/hook-state.json` (`<= 64 KB`, max 32 conversations) | Atomic temp+rename update | `ERR-003`: corrupt state resets safely to empty map | `DEC-002` |
| `.agents/skills/index-project/scripts/repo-map.mjs` | `--root`, `--scope`, `--budget-chars` (default `6000`), `--json`, `IGNORE_DIRS`, max depth `5`, max files `2000` | Read-only deterministic sorted output | Missing root exits `1` with `FAIL:` on `stderr` | `DEC-006` |

- **Performance & Scaling Budgets (`NFR-###`)**:
  - `NFR-001`: `post-command.cjs` overhead `< 100` ms on a `200` KB output payload (pure JS string pass, zero subprocesses).
  - `NFR-002`: `post-edit.cjs` timeout `<= 3,000` ms per file edit (`timeout: 5` host ceiling).
  - `NFR-003`: `repo-map.mjs` completes in `< 2,000` ms on a bounded repo and respects `--budget-chars` strictly.
  - `NFR-004`: Always-on `AGENTS.md` stays `< 3,500` B; zero bytes added to `SessionStart` on clean repos.
- **Verification Command**: `npm test && npm run pack:check`
- **Required Test Cases**: happy path, boundary (`N-1`/`N`/`N+1` compression thresholds, retry streak `1/2/3`, budget cap truncation), malformed `.agents/harness.json` / stdin / hook-state, secret redaction non-echoing (stdout + spill log), polyglot mock/tamper/syntax corpus, absent syntax binary graceful skip, CLI `init`/`upgrade`/`uninstall` tracking new `.cjs` files, `repo-map.mjs` multi-language output & `--help`.

## 6. Open Questions (`OQ-###`) & Approved Assumptions (`ASM-###`)

| ID | Type | Statement | Owner | Resolution / Validation | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `ASM-001` | `assumption` | Antigravity `PostToolUse` sends `result` (string) on `run_command` and replaces tool output with `overwriteResult` (verified against `antigravity.google/docs/hooks`). | Maintainer | Validate via unit tests against documented contract; note live CLI smoke check in final report if quota/UI permits. | `assumed` |
| `OQ-001` | `question` | Exact release version bump after these upgrades ship (`6.6.3` vs `6.7.0`). | User | Non-blocking follow-up; keep `6.6.2` per `DEC-007` until user requests release. | `closed` |

## 7. Completeness Gate

- [x] Live research (`search_web`) was executed for external library/architecture recommendations.
- [x] Every blocking `OQ-###` is resolved before routing to `/to-spec`, `/to-tickets`, or `/implement`.
- [x] Existing codebase reusable UI primitives/helpers are verified against real files.
- [x] Zero numbers, endpoints, schemas, or commands are invented.
- [x] User requested proceeding directly with discovery, spec, tickets, and implementation.
