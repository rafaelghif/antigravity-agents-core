# Project Context, Codebase Index & Domain Map

> **Living Codebase Index** for `@rafaelghif/aac-core@7.2.0`. Open §1 for commands, §2 for environment, §3–5 for entry points, and §6–7 for invariants and budgets.

---

## 1. Stack, Tooling & Exact Verification Commands

- **Primary Purpose**: `@rafaelghif/aac-core` v7.2.0 — CLI package and `.agents/` engineering governance layer for single-agent delivery in Google Antigravity (21 workflow skills including `/project-init` and `/ui-ux-design`, one legacy compatibility skill, scoped rules, lifecycle hooks, 6 stack presets, `aac doctor`, and 6 optional sandboxed specialists).
- **Languages, Runtimes & Package Manager**: Node.js `>=22.0.0` (ESM and CJS), `npm@10.9.0` declared in `package.json`, Bash (`install.sh`), PowerShell (`install.ps1`). CI runs Node 26 on Linux, Intel macOS and Windows, Node 24 on Linux and Node 22 on Linux and Windows.
- **Frameworks & Core Libraries**: Zero third-party runtime npm dependencies (`node:test`, `node:assert/strict`, `node:fs`, `node:path`, `node:crypto`, `node:child_process`, `node:os`, `node:url`).
- **UI Kit, Styling & Icon Library**: `N/A — CLI and markdown/hook governance package with no UI layer`.
- **State, Validation & Data Layer**: File-based SHA-256 manifest (`.agents/.aac-manifest.json`), Markdown-based Sprint DAG (`.agents/memory/sprint/SPRINT.md`, `.agents/memory/sprint/HANDOFF.md`), and stdin/stdout JSON hook protocol (`.agents/hooks.json`).
- **Path Aliases & Import Style**: Native ESM relative imports (`node:*`, `./`, `../`) with zero bundlers or path aliases.
- **Verification Commands** (from `package.json` & `.github/workflows/verify.yml`):
  - Test: `npm test` (`node tests/run-suite.mjs, recursive *.test.mjs discovery under tests/`)
  - Eval Smoke: `npm run eval:smoke` (`node tests/evals/run-evals.mjs`, 5 zero-network scenarios, `< 20 s`)
  - Health Check: `node bin/cli.mjs doctor --target . --strict`
  - Static Analysis / Typecheck: `N/A — plain JavaScript ESM/CJS with no TypeScript compiler configured`
  - Static checks: `npm run check:syntax` (tracked CJS/MJS) and `npm run pack:check` (offline inventory and packed install lifecycle, requires tar)
  - Build: `N/A — zero build step`

---

## 2. Configurability, Logging & Environment Contract

- **Configuration Entry Point**: `bin/cli.mjs` CLI flags (`--target`, `--force`, `--dry-run`, `--with-sidecar`, `--project-id`) and environment variables read at runtime in hooks/CLI/installers.
- **Required Env / Build Variables** (names only, never values):
  - `AAC_PROJECT_ID` (required only when `--with-sidecar` is enabled; `bin/cli.mjs:17,113`)
  - `AAC_REF` (optional pinned ref override in `install.sh` and `install.ps1`, defaults to `v7.2.0`)
  - `AAC_SCRATCH_HANDOFF_MAX_AGE_DAYS` (optional integer days before `SessionStart` ignores stale `.scratch/handoff.md`; default `14`, `0` disables)
  - `AAC_HOOK_AUDIT_LOG` (`"0"` default | `"1"`/`"true"` to append sanitized hook metadata JSONL to `.scratch/hook-audit.jsonl`)
  - `AAC_STOP_CACHE` or `AAC_STOP_CACHE_CROSS_SESSION` (`"0"` defaults, opt in at session or cross-session scope)
  - `AAC_STOP_RUN_BUILD` (`"0"` default | `"1"`/`"true"` to include `scripts.build` in `Stop` checks)
  - `AAC_PERSONA` (optional `neutral` persona toggle in `.agents/hooks.json:7`)
  - `AAC_GIT_GUARD_MODE` (`strict` default | `legacy` fallback in `.agents/git-guard.cjs:6`)
  - `AAC_STOP_TEST_TIMEOUT_MS` (one shared deadline, integer milliseconds, default `60000`, minimum configured value `5000`, capped at `110000` in `.agents/stop-quality.cjs`)
  - `AAC_STOP_RUN_TYPECHECK`, `AAC_STOP_RUN_LINT` (`"1"` default | `"0"`/`"false"` in `.agents/hooks.json`)
  - `AAC_STOP_MAX_RETRIES` (integer `1..10`, default `3`; doom-loop circuit breaker threshold in `.agents/stop-quality.cjs`)
  - `AAC_CMD_COMPRESS_MIN_BYTES` (default `4096`), `AAC_CMD_COMPRESS_MIN_LINES` (default `80`), `AAC_CMD_JSON_PASSTHROUGH_MAX_BYTES` (`1024..262144`, default `65536` for valid raw/wrapped JSON), `AAC_CMD_COMPRESS_DISABLE` (`"0"` default | `"1"`/`"true"`; redaction stays active) in `.agents/post-command.cjs`
  - Optional project-owned `.agents/harness.json` (`version: 1 | 2`, `<= 64 KB`, validated fail-closed by `.agents/harness-config.cjs`; see `.agents/harness.example.json` and 6 stack presets under `.agents/harness-presets/`) for `exemptFiles`, custom `syntax`, `gates`, `arch`, `stop.maxRetries`, `stop.verifyMarkdown`, plus v2 `enforcement` (`staleIndex`, `scopeDrift`, `sqlGuard`, `prodConsole`, `localhostUrl` — default `warn`, opt-in `strict`/`off`), `codemap`, `sqlGuard.allowDestructive`, `ticketScope.maxTouchpoints`, and display-only `initCommand`
  - `AAC_STOP_NO_CACHE` (`"0"` default | `"1"`/`"true"` to bypass diff-fingerprint cache in `.agents/hooks.json:62`)
  - `AAC_QUALITY_GATE_RUNNING`, `AAC_SKIP_STOP_TEST` (loop/skip guards in `.agents/hooks.json:62`)
  - Optional GitHub MCP uses an Authorization header configured privately in Antigravity. `GITHUB_PERSONAL_ACCESS_TOKEN` in `.agents/mcp.env.example` is available for local integrations.
- **Structured Logger & Redaction Seam**: CLI prints prefixed status lines to `stdout`/`stderr` (`bin/cli.mjs`); hooks emit strict single-line JSON (`{ decision, reason }`, `{ injectSteps }`, `{ overwriteResult }`, or `{}`) on `stdout` without echoing secrets (`INV-007`, `<REDACTED>`).

---

## 3. Repository Topology & Entry Points

| Directory / File | Responsibility | Key Entry Points / Exports | Notes |
| :--- | :--- | :--- | :--- |
| `bin/` | Non-destructive CLI installer, upgrader, uninstaller, and health check | `bin/cli.mjs` (`runInstallOrUpgrade`, `runUninstall`, `runDoctor`, `resolveManagedPath`, `managedHookStatus`) | Single canonical write path; `install.sh` & `install.ps1` delegate here |
| `.agents/` | Runtime hooks, git guard, harness presets, MCP templates, sidecar | `.agents/hooks.json`, `.agents/run-hook.cjs`, `.agents/session-start.cjs`, `.agents/git-guard.cjs`, `.agents/harness-presets/*.json`, `.agents/mcp_config.example.json` | Installed into target projects under `.agents/.aac-manifest.json` |
| `.agents/rules/` | 8 progressive-disclosure engineering rules | `coding-standards.md`, `ui-and-dry.md`, `security-and-auth.md`, `testing.md`, `database-migrations.md`, `architecture-and-flow.md`, `git-and-context.md`, `release-audit.md` | Triggers: `glob`, `model_decision` (CLI-portable); each `< 24 KB` |
| `.agents/skills/` | 21 workflow skills (incl. `project-init`, `ui-ux-design`), one legacy compatibility skill (`disable-slash-command: true`), and 4 lean Node scripts | `scan-repo.mjs`, `validate-board.mjs`, `checkpoint.mjs`, `audit-diff.mjs` | Verified by `tests/aac.test.mjs` |
| `.agents/agents/` | 6 sandboxed subagent definitions | `implementation-reviewer.md` (Tier 1), `adversarial-reviewer.md` (Tier 2), `security-auditor.md`, `architecture-planner.md`, `codebase-investigator.md`, `verification-runner.md` | Reviewers use read-only tools/commands (`INV-006`); flash workers use `excludeDefaultComponents: true` + `send_message`; `mainAgent: false` |
| `.agents/memory/` | Project-owned agent workspace (excluded from npm package & CLI overwrite/uninstall) | `CODEMAP.md`, `LESSONS.md`, `adr/0001..0007`, `discovery/*.md`, `specs/*.md`, `sprint/*` | Keeps `docs/` 100% exclusive to application/system documentation |
| `docs/` | System/platform reference documentation (application/system docs namespace) | `docs/agents/*.md` | Relative links verified by `tests/aac.test.mjs` |
| `tests/` | Automated contract, security corpus, and zero-network smoke eval suite | `tests/aac.test.mjs`, `tests/evals/run-evals.mjs` | `tests/evals/` excluded from published npm tarball; runs on Ubuntu, macOS, Windows in CI |

---

## 4. Shared UI, Design System & Frontend Inventory

`N/A — @rafaelghif/aac-core is a Node.js CLI and agent-governance package without a frontend/UI layer.`

- **Design Tokens / Theme Entry**: `N/A — no UI layer`
- **Design Brief** (populated via `/ui-ux-design` in UI consumer repos): `N/A — no UI layer`
- **Icon Library**: `N/A — no UI layer`
- **Layout, Async & Feedback Patterns**: `N/A — CLI stdout/stderr and hook JSON stdout only`

| Component / Widget | File Path | Exported Symbols & Props/Variants | Reuse / Extend Guidance |
| :--- | :--- | :--- | :--- |
| `N/A` | `N/A` | `N/A` | No UI primitives exist in this repository |

---

## 5. Shared Utilities, Hooks, API Clients & Schemas

| Category | File Path | Exported Symbols / Commands | Purpose |
| :--- | :--- | :--- | :--- |
| Installer, Path Guard & Doctor | `bin/cli.mjs` | `resolveManagedPath`, `atomicWrite`, `backupFile`, `mergeHooks`, `configureSidecar`, `runDoctor` | SHA-256 tracked install/upgrade/uninstall plus read-only `doctor` (`--strict`, `--json`, explicit `--run-init`) with traversal/symlink containment |
| Session Bootstrap | `.agents/session-start.cjs` | `buildSessionStart`, `checkIndexDrift`, `computeManifestHash` | Extracted OS-portable `SessionStart` bootstrap (fresh `.scratch/handoff.md`, active ticket recital `<= 320` chars, unindexed `CONTEXT.md`, stale `CODEMAP.md` drift probe `< 50 ms`) |
| Git Branch Guard | `.agents/git-guard.cjs` | Stdin JSON hook (`strict` default \| `legacy`) | Intercepts protected branch pushes, `reset --hard`, `clean -fd/-fdx`, raw `--force` (`decision: "force_ask"`) |
| Lifecycle Hooks | `.agents/hooks.json` | `lifecycle-session-bootstrap`, `git-destructive-guard`, `production-no-mock-guard`, `post-edit-backpressure`, `quality-gate-stop-sensor` | `SessionStart`, `PreToolUse` (`timeout: 10`, active matchers only), `PostToolUse`, and monorepo `Stop` runtime guardrails |
| Stop Verification & Sensors | `.agents/stop-quality.cjs`, `.agents/bounded-file.cjs`, `.agents/policy-rules.cjs`, `.agents/harness-config.cjs` | Shared polyglot policy rules (`force_ask` on secrets/config errors, `ask` on synthetic/anti-tampering, warn/strict `evaluateSqlMigration`, `evaluateProdConsole`, `evaluateLocalhostUrl`, `remediationForGate`), `harness.json` v1\|v2 validator + 6 `.agents/harness-presets/*.json`, doom-loop circuit breaker (`.scratch/hook-state.json`), one cancellable deadline, parallel workspace checks (concurrency 2), bounded regular-file reads | Emits status with remediation hints, enforces strict `staleIndex` when enabled, writes bounded redacted failure tail to `.scratch/last-gate.log`, and stores passing snapshots in the worktree Git directory |
| PostToolUse Filters | `.agents/post-command.cjs`, `.agents/post-edit.cjs` | `processPostCommand` (`run_command` unconditional redaction + lossless JSON `<= 64 KB` + read-only passthrough + compression + `.scratch/last-cmd.log`), `processPostEdit` (polyglot fast syntax checks + warn-mode sensor/drift notices appended to `payload.result`) | Keeps shell output token-lean and secret-free via Antigravity `overwriteResult` without destroying JSON or edit confirmations |
| Repo Recon & CODEMAP Engine | `.agents/skills/index-project/scripts/scan-repo.mjs` | CLI `--root`, `--json`, `--codemap`, `--write-codemap`, `--check-stale`, `--help` | Detects root + sub-workspaces, `layoutMode`, verification commands, and generates bounded zero-LLM `.agents/memory/CODEMAP.md` with drift hashes (`exit 0` fresh / `2` stale / `1` error) |
| Board DAG & Scope Validator | `.agents/skills/to-tickets/scripts/validate-board.mjs` | CLI `<STATE.json\|SPRINT.md> [--sync] [--next \| --resume \| --brief=#<ID> \| --spec=<path> \| --check-scope [--base=<ref>] [--strict]] [--check-locks]` | Validates `STATE.json` v1\|v2 (locked `DEC-###`/EARS, optional `type`/`sliceType`/`contractRefs`/`migrationRef`/`adrRefs`/display-only `initCommand`, `maxTouchpoints` warn) or `SPRINT.md`; checks scope drift and emits bounded queue/brief. |
| Handoff Snapshot | `.agents/skills/handoff/scripts/checkpoint.mjs` | CLI `[snapshot-id]`, `--help` | Resolves repo root from any subdirectory; hashes HEAD, staged/tracked/untracked changes, and Node runtime (`process.version`). Excludes handoff files and ephemeral hook logs. |
| Diff Quality Auditor | `.agents/skills/implement/scripts/audit-diff.mjs` | CLI `--root`, `--help` | Scans scoped, Git-visible changes for secrets, mocks/stubs and test tampering, with bounded input and diagnostics |
| Test Env Isolator | `tests/aac.test.mjs` | `cleanHookEnv` | Strips `AAC_QUALITY_GATE_RUNNING`/`AAC_SKIP_STOP_TEST` for hermetic `Stop` tests |

---

## 6. Module Boundaries, Invariants (`INV-###`) & State Machines (`ST-###`)

| Module / Path | Responsibility | Public Seam | Ownership / Auth Boundary | Forbidden Imports |
| :--- | :--- | :--- | :--- | :--- |
| `bin/cli.mjs` | File installation, manifest lifecycle & health audit | CLI args (`init`, `upgrade`, `uninstall`, `doctor`) | `resolveManagedPath` restricts deletion to `MANAGED_FILES` / `MANAGED_PREFIXES` inside `targetDir`; `doctor` never executes `initCommand` without `--run-init` | External npm packages (must stay zero-dependency) |
| `install.sh` / `install.ps1` | Bootstrapper & Node `>=22` gate | Shell flags | Must delegate all managed writes exclusively to `bin/cli.mjs` | Direct file copying of `.agents/` or JSON manipulation |
| `.agents/hooks.json` | Antigravity hook contract | Stdin/stdout JSON (`decision`, `injectSteps`, `overwriteResult`, `{}`) | Script-level fail-closed (`decision: "force_ask"`, exit `0`) on unparseable/oversize/missing `PreToolUse` input; user/workspace host errors/timeouts fail open per Antigravity docs | Relative cwd assumptions (must resolve from `workspacePaths`) |
| `.agents/agents/*.md` | Subagent definitions | Frontmatter (`tools`, `model`, `commandExecutionPolicy`) | Reviewers omit `write_file`/`edit_file`; `commandExecutionPolicy: sandbox` or `off`, `mainAgent: false` | Unofficial tool names not in Antigravity tool contract |

| ID | Term / Invariant | Canonical Definition & Falsifiable Rule | Source |
| :--- | :--- | :--- | :--- |
| `INV-001` | Single Managed-Write Path | Only `bin/cli.mjs` may write, backup, hash, or remove AAC-managed files; `install.sh` and `install.ps1` must delegate to it. | `SECURITY.md`, `tests/aac.test.mjs` |
| `INV-002` | User-Edit & `CONTEXT.md` Preservation | `upgrade` must never overwrite user-modified managed files (writes `*.aac-new` instead) and `init`/`upgrade`/`uninstall` must never overwrite/delete `CONTEXT.md` without `--force`. | `bin/cli.mjs` |
| `INV-003` | Script Fail-Closed vs Host Fail-Open Guardrails | Malformed stdin or missing/corrupt hook wrappers in `PreToolUse` return exit `0` with `decision: "force_ask"` (never silent `allow`), while malformed `.aac-manifest.json` / `hooks.json` abort. At the platform host layer, user/workspace `PreToolUse` crashes, non-zero exits, or timeouts **fail open** (only org-required hooks fail closed). | `bin/cli.mjs`, `.agents/hooks.json`, `.agents/git-guard.cjs`, `.agents/policy-rules.cjs` |
| `INV-004` | Constitution & Rule Size Ceiling | `AGENTS.md` must stay `< 2,500` UTF-8 bytes (pure router map) and every rule file `< 24,000` bytes. | `tests/aac.test.mjs` |
| `INV-005` | Version Lockstep | `package.json`, `bin/cli.mjs` (`VERSION`), `install.sh` (`AAC_REF`), `install.ps1` (`$ref`), `README.md`, `CHANGELOG.md`, `SECURITY.md`, `CONTEXT.md`, `CONTRIBUTING.md`, and `.github/ISSUE_TEMPLATE/bug_report.yml` must reference `7.2.0`. | `tests/aac.test.mjs` |
| `INV-006` | Reviewer Separation of Duty | `implementation-reviewer`, `adversarial-reviewer`, `security-auditor`, and `architecture-planner` must exclude `write_file` and `edit_file` from frontmatter `tools`. | `.agents/agents/*.md`, `tests/aac.test.mjs` |
| `INV-007` | Secret Non-Echoing Redaction | Secret scanners (`production-no-mock-guard`, `audit-diff.mjs`) report `file:line` + rule category only, never echoing raw secret substrings. | `.agents/hooks.json`, `audit-diff.mjs` |
| `INV-008` | Monorepo Scan Boundedness | Workspace discovery skips `IGNORE_DIRS` and caps depth (`<= 5`) and workspace count (`<= 100`). | `scan-repo.mjs`, `.agents/hooks.json` |
| `INV-009` | Spec-to-Board Completeness | Ready specs cover every declared obligation with a public seam and check. `--spec` verifies board/ticket ownership. Ready, active and done tickets require done blockers. | `validate-board.mjs` |
| `INV-010` | Token Deduplication Budget | Shared review criteria live in `review-rubric.md`. Repo skill descriptions stay `<= 180` chars (with negative triggers on overlapping skills; total `< 6,000` chars across 22 skills); subagent descriptions stay `<= 125` chars. | `AGENTS.md`, `tests/aac.test.mjs` |

| ID | State Machine | State | Allowed Next States | Forbidden Transitions | Trigger / Guard |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `ST-001` | Ticket Lifecycle | `blocked` → `ready` → `in-progress` → `in-review` → `done` | Sequential transitions only | `ready` with unfinished blocker; `done` without review | `validate-board.mjs`, `/code-review` |

---

## 7. Quality Budgets (`NFR-###`) & Error Taxonomy (`ERR-###`)

| ID | Attribute / Condition | Target / Status Code | Measurement / Recovery Behavior | Source |
| :--- | :--- | :--- | :--- | :--- |
| `NFR-001` / `NFR-006` | `AGENTS.md` & rule footprint | `AGENTS.md < 2,500` B, rules `< 24,000` B, skill descriptions `<= 180` chars (total `< 6,000`), subagent descriptions `<= 125` chars | Verified on every `npm test` run | `tests/aac.test.mjs` |
| `NFR-002` / `NFR-005` | `PreToolUse` hook timeout & smoke evals | `PreToolUse timeout <= 10` s; `npm run eval:smoke` zero-network, `$0`, `< 20` s | Configured in `.agents/hooks.json`; measured by `tests/evals/run-evals.mjs` | `.agents/hooks.json`, `tests/evals/run-evals.mjs` |
| `NFR-003` / `NFR-007` | `Stop` quality gate window | One 60-second default deadline, 110-second cap plus cleanup, and 120-second host timeout | Runs configured checks for changed workspaces, dropping raw subprocess output | `.agents/stop-quality.cjs` |
| `NFR-004` | `scan-repo.mjs` latency | `< 2,000` ms | Bounded `maxDepth = 5`, `IGNORE_DIRS` pruned | `scan-repo.mjs`, `tests/aac.test.mjs` |
| `ERR-001` | Corrupt JSON in `.agents/hooks.json` or `.aac-manifest.json` | Exit code `1` | Backup file to `.scratch/backups/<stamp>/` and abort | `bin/cli.mjs` |
| `ERR-002` | Unsafe path entry in `.aac-manifest.json` during `uninstall` | Warning on `stderr`, skip entry | Reject `..`, `.`, `\0`, non-managed prefix, or root-escape | `bin/cli.mjs` |
| `ERR-003` | Node runtime `< 22` during install | Exit code `1` | Abort before any write | `install.sh`, `install.ps1` |
| `ERR-004` | Missing/unreadable `--root` in `scan-repo.mjs` | Exit code `1` | Print `FAIL: Root directory not found` on `stderr` | `scan-repo.mjs` |
| `ERR-005` | Changed workspace gate failure in `Stop` | `{ decision: "continue" }` | Report failed gate and status without echoing command output | `.agents/stop-quality.cjs` |
| `ERR-006` | Spec missing `READY FOR TICKETS` verdict or `REQ-###` rows | Exit code `1` | Report error on `stderr` | `validate-board.mjs` |
| `ERR-007` | Premature `ready`/`in-progress` ticket with unfinished blocker | Exit code `1` | List ticket vs blocker status on `stderr` | `validate-board.mjs` |
