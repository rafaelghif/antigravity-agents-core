# Discovery Decision Record: Enterprise Harness v7.0 (`CODEMAP`, Greenfield Lifecycle, Typed Ticketing & Executable Sensors)

- **Feature Slug**: `enterprise-harness-v7`
- **Date**: `2026-12-26`
- **Status**: `confirmed`
- **Next Artifact**: `.agents/memory/specs/enterprise-harness-v7.md` (plus `.agents/memory/adr/0007-enterprise-v7-codemap-and-lifecycle-architecture.md`)

> Provenance rule: cite `DEC-###`, `file:line`, or a primary-source URL verified on `2026-12-26`. Unknowns stay `OQ-###` (`open`); inapplicable areas use `N/A — <reason>`.

---

## 1. Problem, Goal & Non-Goals

- **Problem & Goal**: `@rafaelghif/aac-core@6.8.0` has strong sprint-board lock validation (`STATE.json` + `validate-board.mjs`), `Stop` gates, and UI/UX workflow coverage, **but** fails enterprise greenfield and mid-project brownfield workflows in 5 verified ways:
  1. No explicit greenfield-to-enterprise pipeline separating living app artifacts (`PRD`, `ARCHITECTURE`, `SCHEMA`, `OpenAPI`) from per-feature specs (`specs/<slug>.md`).
  2. Shallow mid-project indexing (`scan-repo.mjs` detects only manifests, bucket dirs, scripts, and 40 dependency names) and broken stale/missing detection (`session-start.cjs:126-127` silently ignores missing `CONTEXT.md` and has zero commit/manifest hash drift detection) — a direct root cause of agent hallucinations.
  3. One-size-fits-all ticketing (`ticket-template.md`, `state-template.json`, `validate-board.mjs`) lacks ticket types (`feature`/`bug`/`spike`/`migration`/`refactor`/`chore`), vertical-vs-horizontal classification, structured contract/migration/ADR refs, diff-vs-touchpoints scope checking, touchpoint ceilings, and environment `init` checks.
  4. Coding standards (`coding-standards.md`) remain mostly prose guides rather than executable sensors (`policy-rules.cjs` exports `hardcodedUrlRe` at `:81`/`:461` without wiring it in `PreToolUse`; zero SQL migration safety checks; zero stack presets in `harness.example.json`; generic error messages lacking remediation guidance).
  5. `AGENTS.md` is at `3,470 / 3,500` bytes (30 B headroom), and there is no `aac doctor` doc-gardening command or mini evaluation suite measuring real harness compliance.
- **Success Metrics**:
  - `AGENTS.md < 2,500` UTF-8 bytes (pure map/router, preserving all `tests/aac.test.mjs:960-975` invariants).
  - `scan-repo.mjs --codemap` / `--check-stale` runs deterministically (zero LLM) in `< 3,000` ms and flags missing/stale `CONTEXT.md` or `CODEMAP.md`.
  - Default warn-first sensors never break legacy repos out of the box; strict mode via `.agents/harness.json` blocks violations in `Stop` / CI.
  - All 6 enterprise stack presets validate cleanly via `harness-config.cjs`.
  - Mini eval fixture suite (`tests/evals/`) passes deterministically via `npm run eval:smoke` without external API calls.
  - Zero third-party runtime npm dependencies (`package.json`).
- **Non-Goals**:
  - Replacing `bin/cli.mjs` with Agent Plugin packaging (already evaluated and deferred in `.agents/memory/adr/0006-agent-plugin-packaging-evaluation.md`).
  - Adding vector DBs, embeddings, or external LLM/daemon services for indexing (stay zero-dependency, deterministic, local).
  - Modifying user-owned `~/.agents/skills/` or existing completed archived specs/tickets.
  - Changing the OS Terminal Sandbox / `PreToolUse` host fail-open contract documented in `CONTEXT.md` `INV-003`.

## 2. Existing Codebase Reuse & Constraints (`CONTEXT.md`)

- **Reusable Shared Modules & Scripts (`path:symbol`)**:
  - `bin/cli.mjs` (`runInstallOrUpgrade`, `runUninstall`, `resolveManagedPath`, `atomicWrite`, `mergeHooks`) — single canonical write path (`INV-001`).
  - `.agents/skills/index-project/scripts/scan-repo.mjs` — bounded tree walker (`MAX_DEPTH = 5`, `MAX_WORKSPACES = 100`, `MAX_DIRS_VISITED = 5000`, `IGNORE_DIRS`) and polyglot manifest detector (`INV-008`).
  - `.agents/session-start.cjs` (`buildSessionStart`, `reciteState`, `readHeader`) — OS-portable session bootstrap.
  - `.agents/harness-config.cjs` (`validateHarnessConfig`, `loadHarnessConfig`, `normalizeRelPath`, `ALLOWED_TOP_KEYS`) — fail-closed `harness.json` validator (`<= 64 KB`, prototype-key rejection).
  - `.agents/policy-rules.cjs` (`secretRules`, `hardcodedUrlRe`, `disallowedPatternRe`, `tamperingRe`, `evaluateWriteGuard`, `appendAuditLog`, `inspectSprintState`) — shared polyglot policy engine.
  - `.agents/post-edit.cjs` (`processPostEdit`, `sprintStatusNotice`) — fast syntax & state notice hook.
  - `.agents/stop-quality.cjs` (`buildPlan`, `workspaceGates`, `checkSprintTransition`, `handleFailureWithBreaker`) — cancellable monorepo `Stop` sensor with doom-loop circuit breaker.
  - `.agents/skills/to-tickets/scripts/validate-board.mjs` (`validateAndHandleStateJson`, `updateSprintBoardMarkdown`, `updateTicketStatusInMarkdown`) — DAG, lock, and sync engine.
  - `.agents/bounded-file.cjs` — bounded regular-file reader (prevents symlink/oversize reads).
- **Existing Constraints / Conflicts**:
  - `AGENTS.md` currently `3,470` bytes (`INV-004` `< 3,500` B; `tests/aac.test.mjs:963,2406,2798`).
  - `.agents/session-start.cjs:126-127` silently returns `''` when `CONTEXT.md` is missing and skips staleness checking when present.
  - `.agents/policy-rules.cjs:81,461` defines/exports `hardcodedUrlRe` without calling it inside `evaluateWriteGuard`.
  - `.agents/skills/*/SKILL.md` descriptions must stay `<= 180` chars each and `< 6,000` chars total (`INV-010`, `tests/aac.test.mjs` `P1-6`).
  - `package.json` `files[]` includes `.agents/` (excluding `.agents/memory/`, `.agents/harness.json`, `.agents/mcp_config.json`, `.agents/mcp.env`); eval fixtures must NOT bloat the published npm tarball.
  - `bin/cli.mjs:60` `MANAGED_PREFIXES` covers `.agents/rules/`, `.agents/skills/`, `.agents/agents/`, `.agents/sidecars/` (must also consider `.agents/harness-presets/` on install/upgrade/uninstall!).

## 3. Architecture, Config & Live-Researched Decisions

| ID | Decision | Alternatives Considered | Rationale (6 Pillars) | Trade-Off / Ceiling | Primary Source / Citation | Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `DEC-001` | Store living **application** artifacts in **`docs/`** (`docs/PRD.md`, `docs/ARCHITECTURE.md`, `docs/SCHEMA.md`, `docs/openapi.yaml`) and keep **agent** workspace/index artifacts in **`.agents/memory/`** (`CODEMAP.md`, `discovery/`, `specs/`, `sprint/`, `adr/`, `LESSONS.md`). | All in `.agents/memory/project/`; configurable paths in `harness.json` | Preserves existing `docs/` vs `.agents/memory/` isolation (`git-and-context.md` §5, `CONTEXT.md` §3) so human engineers and CI/OpenAPI tools find app docs where expected while agent internals stay isolated. | Consumer repos must avoid overwriting their own `docs/`; `project-init` templates must be non-destructive (never overwrite existing files). | User Q1 (`ask_question`, `2026-12-26`); OpenAI Harness Engineering (`ARCHITECTURE.md` in-repo) | `settled` |
| `DEC-002` | New v7.0 sensors (`stale-index`, `scope-drift`, `sql-migration-safety`, `prod-console-log`, `localhost-url`) default to **warn / `ask` mode** so legacy repos do not break on upgrade; opt into **`strict` (blocking `continue` / `force_ask` / CI exit 1)** via `.agents/harness.json` (`enforcement` / `modes`). Existing secret, test-tampering, and git-destructive guards stay strict. | Hard-block all new sensors immediately; block only SQL & secrets | Minimizes false-positive noise during brownfield rollout while giving enterprise teams deterministic CI/hook blocking on demand. | Warn-only can be ignored unless CI or teams enable `strict`; mitigated by clear remediation text and `aac doctor --strict`. | User Q2 (`ask_question`, `2026-12-26`); Martin Fowler *Guides & Sensors* | `settled` |
| `DEC-003` | Execute **full v7.0 scope** in one wave-ordered sprint (`#29`–`#38`): **P0** (`CODEMAP.md` + stale-index gate + greenfield lifecycle), **P1** (Ticketing v2 typed/contract/scope/init + `harness.json` v2 & 6 stack presets + SQL/code/remediation sensors), **P2** (`aac doctor` + mini eval fixture suite + slim `AGENTS.md` map + `7.0.0` release). | P0+P1 only; P0 only | Delivers a cohesive, internally consistent `7.0.0` enterprise major release across 10 right-sized single-session tickets (5 waves). | Larger sprint; mitigated by strictly monotonic DAG, small `S`/`M` vertical slices, and fresh-context-per-ticket. | User Q3 (`ask_question`, `2026-12-26`) | `settled` |
| `DEC-004` | Add **one lightweight router skill `.agents/skills/project-init/`** (routing Greenfield vs Brownfield vs Bugfix/Single Slice + non-destructive templates for `docs/PRD.md`, `docs/ARCHITECTURE.md`, `docs/SCHEMA.md`, `docs/openapi.yaml` + optional `init` readiness check) and **slim `AGENTS.md` to `< 2,500` B** pure map. | Split into 3 skills (`prd`, `architecture`, `schema`); no new skill | Keeps skill catalog compact (`22` skills, well under `6,000` char budget) and gives users one obvious entry point without skill-trigger collisions. | Less granular slash commands than 3 separate skills; mitigated by phase flags/decision tree inside `project-init/SKILL.md`. | User Q4 (`ask_question`, `2026-12-26`); OpenAI `AGENTS.md` ~100-line map | `settled` |
| `DEC-005` | Build a **zero-LLM, deterministic `CODEMAP.md` & drift hash engine** directly inside `scan-repo.mjs` (`--codemap`, `--check-stale`, `--write-codemap`) storing `indexedAtCommit`, `manifestHash`, `schemaHash`, exported symbols (regex/light parser across JS/TS/Dart/Go/Py/Rust), routes, DB models/tables, env keys, and `legacyPaths`. | External AST binary / tree-sitter / vector DB | Preserves zero third-party runtime deps (`package.json`), cross-platform portability (Linux/macOS/Windows), and `< 3,000` ms execution. | Regex extraction can miss complex dynamic re-exports or macro-generated routes; documented clearly as bounded static summary (verify with `rg -n`/`read_file`). | `package.json`; Brownfield Repo Map pattern (`<= 18 KB` bounded output) | `settled` |
| `DEC-006` | Add `harness.json` v2 **backward-compatible extensions** (accept `version: 1` OR `version: 2`, keeping existing v1 configs valid) with optional `enforcement`, `codemap`, `sqlGuard`, `ticketScope`, and `initCommand` sections — plus **6 enterprise stack presets** under `.agents/harness-presets/` (`node-ts.json`, `flutter.json`, `go.json`, `python-fastapi.json`, `rust.json`, `jvm.json`). | Breaking `version: 2` only | Zero upgrade breakage for existing v6.x consumers while enabling enterprise presets immediately. | Dual-version validation adds a small branch in `harness-config.cjs`; clean single normalized output shape. | `.agents/harness-config.cjs`; `INV-002` non-destructive upgrade | `settled` |
| `DEC-007` | Upgrade Ticketing v2 (`state-template.json`, `ticket-template.md`, `validate-board.mjs`) with **optional backward-compatible fields**: `type` (`feature`\|`bug`\|`spike`\|`migration`\|`refactor`\|`chore`), `sliceType` (`vertical`\|`enabler`), `contractRefs[]`, `migrationRef`, `adrRefs[]`, top-level `initCommand`, `--check-scope` (diff vs `touchpoints[]`), and soft touchpoint ceiling warning (`> 8` files). Legacy v1 `STATE.json` boards stay valid. | Mandatory breaking schema change | Keeps archived/in-flight v1 boards valid while preventing horizontal-layer abuse, missing contract links, and silent scope creep on new enterprise sprints. | Optional fields allow legacy boards to skip them; enforced strictly when `enforcement.ticketScope === "strict"` or on typed `v2` boards. | `validate-board.mjs`; Anthropic `init.sh` + SDD contract-first | `settled` |
| `DEC-008` | Add **`aac doctor [--target <dir>] [--strict] [--json]`** to `bin/cli.mjs` as a zero-LLM **doc-gardening & readiness audit** checking: manifest SHA-256 integrity, `CONTEXT.md` missing/stale, `CODEMAP.md` drift, `harness.json` validity, broken relative markdown links in `docs/` & `.agents/memory/`, and optional `initCommand` readiness (dry status only, never executes arbitrary commands unless `--run-init` is explicitly passed). | Separate standalone CLI binary | Reuses `bin/cli.mjs` canonical path (`INV-001`) and gives teams/CI a single health command. | Must enforce strict path containment and never run `initCommand` implicitly. | OpenAI doc-gardening pattern; `INV-001` | `settled` |
| `DEC-009` | Add a **deterministic, zero-network mini eval suite** under `tests/evals/` (`npm run eval:smoke`) testing golden greenfield & brownfield fixture repos against real AAC scripts (`session-start.cjs`, `scan-repo.mjs --codemap --check-stale`, `policy-rules.cjs`, `stop-quality.cjs`, `validate-board.mjs --check-scope`, `bin/cli.mjs doctor`). Exclude `tests/evals/` from npm tarball (`files[]`). | Paid LLM-in-the-loop evals | Measurable, repeatable regression signal for anti-hallucination indexing, sensor accuracy, and false-positive rate in CI (`< 15s`, `$0`). | Does not measure live LLM phrasing quality; complements (does not replace) real-session dogfooding. | `package.json` `files[]`; Martin Fowler computational sensors | `settled` |
| `DEC-010` | Target **atomic major release lockstep bump `6.8.0 → 7.0.0`** in final ticket `#38` with explicit `CHANGELOG.md` migration guide; zero unrequested commit, tag, or push during sprint execution. | Minor bump `6.9.0` | User explicitly chose `v7`, and new `project-init` lifecycle + `CODEMAP` + `harness.json` v2 + `aac doctor` + slimmed `AGENTS.md` warrant a clean major milestone. | Major version signals review of `CHANGELOG.md`; backward compatibility preserved for v1 `harness.json` and v1 `STATE.json`. | User request (`"v7 ajadeh"`, `2026-12-26`); `INV-005` | `settled` |

- **Configurability & Env Contract**:
  - `.agents/harness.json` (`version: 1 | 2`, `<= 64 KB`, prototype-key rejected, validated fail-closed by `.agents/harness-config.cjs`).
  - Optional new keys:
    - `enforcement`: `{ staleIndex: "warn"|"strict"|"off", scopeDrift: "warn"|"strict"|"off", sqlGuard: "warn"|"strict"|"off", prodConsole: "warn"|"strict"|"off", localhostUrl: "warn"|"strict"|"off" }` (default all `"warn"`).
    - `codemap`: `{ maxBytes: 4096..65536 (default 18000), legacyPaths: string[], excludeGlobs: string[] }`.
    - `sqlGuard`: `{ allowDestructive: boolean (default false) }`.
    - `ticketScope`: `{ maxTouchpoints: 1..32 (default 8) }`.
    - `initCommand`: `{ command: string[], timeoutMs: 1000..60000 (default 15000) }` (array form, zero shell string interpolation).
  - Existing env vars (`AAC_STOP_*`, `AAC_GIT_GUARD_MODE`, `AAC_HOOK_AUDIT_LOG`, etc.) remain unchanged and backward-compatible.
- **Structured Logging & Audit Trail**: Hooks continue emitting strict single-line JSON on `stdout` (`decision`, `reason`, `injectSteps`, `overwriteResult`, `{}`), appending opt-in sanitized telemetry to `.scratch/hook-audit.jsonl`, and redacting secrets/PII with `<REDACTED>` (`INV-007`).

## 4. Domain Language, Invariants & UI/State Behavior

| ID | Term / Invariant | Exact Definition | Forbidden State / Transition | Source |
| :--- | :--- | :--- | :--- | :--- |
| `INV-011` | Canonical App vs Agent Docs Split | Living app docs (`PRD.md`, `ARCHITECTURE.md`, `SCHEMA.md`, `openapi.yaml`) live in `docs/`; agent index/workflow artifacts (`CODEMAP.md`, `discovery/`, `specs/`, `sprint/`, `adr/`, `LESSONS.md`) live in `.agents/memory/`. `project-init` never overwrites existing user files without `--force`. | Placing `STATE.json`/`SPRINT.md`/`CODEMAP.md` under `docs/` or overwriting an existing `docs/PRD.md`. | `DEC-001` |
| `INV-012` | Deterministic Bounded `CODEMAP` & Drift Hash | `.agents/memory/CODEMAP.md` carries a machine-readable header (`indexedAtCommit`, `manifestHash`, `schemaHash`, `fileCount`) and never exceeds `codemap.maxBytes` (default `18,000` B). `--check-stale` returns exit `0` when fresh, exit `2` when missing/stale, exit `1` on invalid args/root. | Unbounded repo dump, symlink escape, or silent fresh status when `CONTEXT.md`/`CODEMAP.md` is missing or hash-mismatched. | `DEC-005` |
| `INV-013` | Warn-First Backward Compatibility | New v7.0 sensors default to `warn` / `ask` (never blocking legacy repos unexpectedly), and `harness-config.cjs` + `validate-board.mjs` accept both v1 and v2 schemas. Existing strict guards (secrets, test-tampering, git-destructive) never weaken. | Hard-blocking `console.log`/stale-index by default when `harness.json` omits `enforcement`, or rejecting valid v1 `harness.json`/`STATE.json`. | `DEC-002`, `DEC-006`, `DEC-007` |
| `INV-014` | Safe Execution of `initCommand` & Presets | `initCommand` and preset commands use argv arrays (no shell string concatenation, reject unsafe Windows shell metacharacters, reject `__proto__`/`constructor`/`prototype`). `aac doctor` never executes `initCommand` without explicit `--run-init`. | Implicit shell execution during `SessionStart`, `doctor`, or `validate-board.mjs`. | `DEC-006`, `DEC-008` |
| `INV-015` | Pure-Map `AGENTS.md` Budget | `AGENTS.md` stays strictly `< 2,500` UTF-8 bytes in v7.0 while preserving all core invariant anchors verified by `tests/aac.test.mjs` and routing Greenfield/Brownfield/Bugfix cleanly. | Bloating `AGENTS.md` back toward `3,500` B or dropping required rule index entries/invariants. | `DEC-004` |

- **State Machine (`ST-001` preserved)**: Ticket lifecycle `blocked → ready → in-progress → in-review → done` unchanged; adds orthogonal metadata `type` and `sliceType`.
- **Authorization / Tenancy (`SEC-001`–`SEC-003`)**: Path containment on all reads/writes (`CODEMAP`, `project-init`, `doctor`, `--check-scope`), zero shell injection on `initCommand` / presets, zero secret echoing (`INV-007`).
- **UI States**: `N/A — CLI, markdown, JSON schema, and Node hook governance package with no UI layer.`

## 5. Data Contracts, Performance & Verification

| Contract / Seam | Schema & Bounds | Idempotency & Concurrency | Error Contract (`ERR-###`) | Source |
| :--- | :--- | :--- | :--- | :--- |
| `scan-repo.mjs --codemap [--write-codemap] [--check-stale] [--json]` | Output `<= codemap.maxBytes` (default `18,000` B), `MAX_DEPTH=5`, `MAX_DIRS_VISITED=5000` | Atomic temp+rename write for `--write-codemap` | Exit `1` invalid root/args; exit `2` stale/missing (`--check-stale`); exit `0` fresh/ok | `DEC-005` |
| `.agents/harness-config.cjs` (`loadHarnessConfig`, `validateHarnessConfig`) | `version: 1 \| 2`, `<= 64 KB`, strict allowlist, argv arrays | Pure deterministic load | Fail-closed error with remediation hint | `DEC-006` |
| `validate-board.mjs --check-scope [--base=<ref>]` | Compares git changed files vs active ticket `touchpoints[]` | Read-only check | Warn (exit `0` + warning) in `warn`, exit `1` in `strict` | `DEC-007` |
| `bin/cli.mjs doctor [--target <dir>] [--strict] [--json] [--run-init]` | Checks manifest, `CONTEXT.md`, `CODEMAP.md`, `harness.json`, links, optional `initCommand` | Read-only unless `--run-init` | Exit `0` healthy/warn-only, exit `1` error or `--strict` warning | `DEC-008` |
| `npm run eval:smoke` (`tests/evals/`) | Fixture repos (`greenfield`, `brownfield-stale`, `sql-unsafe`, `scope-drift`, `preset-node-ts`) | Hermetic temp dirs, cleaned up in `finally` | Exit `0` all pass, exit `1` regression | `DEC-009` |

- **Performance & Scaling Budgets**: `scan-repo.mjs --codemap` `< 3,000` ms on medium repos (`<= 5,000` dirs); `session-start.cjs` drift probe `< 50` ms (header + manifest hash only, never full repo walk on startup!); `post-edit.cjs` SQL/console/URL regex check `< 10` ms per edit; `npm run eval:smoke` `< 20` s.
- **Failure, Resilience & Migration**: Backward-compatible `v1`→`v2` upgrade via `bin/cli.mjs upgrade` (preserves user edits via `*.aac-new`, never touches `docs/` or `.agents/memory/`). `CHANGELOG.md` documents opt-in migration to `harness.json` v2 and `CODEMAP.md`.
- **Verification Command**: `npm test && npm run eval:smoke && npm run pack:check`
- **Required Test Cases**: happy path, missing/stale `CONTEXT.md` & `CODEMAP.md`, symlink/traversal rejection, `harness.json` v1 & v2 + invalid keys + prototype pollution, all 6 presets valid, SQL destructive vs Expand-Migrate-Contract safe SQL, warn vs strict mode behavior, `console.log`/`localhost` exempt in tests/config, typed ticket v2 + legacy v1 board compat, `--check-scope` drift detection, `aac doctor` clean/warn/strict/`--json` + no implicit `initCommand` execution, version lockstep `7.0.0`.

## 6. Open Questions (`OQ-###`) & Approved Assumptions (`ASM-###`)

| ID | Type | Statement | Owner | Resolution / Validation | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `OQ-001` | `question` | Live LLM dogfooding on a real greenfield app (e.g., Next.js/Flutter enterprise CRUD) using `project-init` + `CODEMAP` + `v2` ticketing after `v7.0.0` ships. | `AAC Maintainer` | Deferred post-sprint (non-blocking); tracked for `v7.0.1` feedback. | `open` |
| `ASM-001` | `assumption` | Primary docs verified on `2026-12-26`: Martin Fowler (*Guides & Sensors*), OpenAI (*Harness Engineering*, Feb 2026), Anthropic (*Effective Harnesses for Long-Running Agents*), Google Antigravity Docs (`hooks`, `sandbox`, `plugins`), BMAD/Spec Kit/Kiro SDD. | `Agent` | URLs cited directly; re-verify only if platform docs change before `#38`. | `assumed` |
| `ASM-002` | `assumption` | `bin/cli.mjs` `MANAGED_PREFIXES` will include `.agents/harness-presets/` so presets install/upgrade/uninstall cleanly under SHA-256 manifest control. | `Agent` | Covered explicitly in `#30` and tested in `tests/aac.test.mjs`. | `assumed` |

## 7. Completeness Gate

- [x] Live research (`search_web`) was executed for primary docs & industry best practices (`2026-12-26`).
- [x] Every blocking `OQ-###` is resolved (`OQ-001` is explicitly post-sprint non-blocking).
- [x] Existing codebase reusable scripts, modules, and exact `file:line` gaps are verified against real files.
- [x] Zero numbers, endpoints, schemas, or commands are invented.
- [x] User confirmed all 4 core design decisions (`DEC-001`–`DEC-004`) via `ask_question` and requested `v7` tickets (`DEC-010`).
