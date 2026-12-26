# Spec: Antigravity v2.43 / CLI 1.6.4 Harness Alignment

- **Status**: `ready-for-tickets`
- **Feature Slug**: `antigravity-v2-alignment`
- **DDR / PRD Source**: `.agents/memory/discovery/antigravity-v2-alignment.md`
- **Quality Bar**: `production` (industrial standard; zero regressions, zero stubs/hardcoded shortcuts, full test parity; inapplicable sections marked `N/A — <reason>`)
- **Verification Command**: `npm test && npm run pack:check`
- **Readiness Verdict**: `READY FOR TICKETS`

---

## 1. Problem, Scope & Non-Goals

- **Problem & Goal**: Align `@rafaelghif/aac-core` (`6.7.4`) with live Antigravity App `v2.43.1` / CLI `1.6.4` contracts (`hooks.md`, `skills.md`, `rules.md`, `subagents.md`, `models.md`, `verification-and-guardrails.md`), fixing real runtime defects (inline `SessionStart`, dead legacy matchers, host fail-open timeout assumptions, `post-command.cjs` JSON mangling, `post-edit.cjs` confirmation loss, CLI-dead `trigger: manual` rule), tightening routing accuracy (negative triggers, hiding deprecated `wave-execute`), reducing bookkeeping friction (single-source-of-truth `STATE.json` sync + Orchestrator alignment), and documenting current platform guardrails (Workspace Trust, Terminal Sandbox, cross-model `@verifier`, Agent Plugin ADR) **without reducing any quality, security, DRY, or verification standard** (`Source: DEC-001..DEC-009`).
- **In Scope**: `REQ-001` through `REQ-009` delivered across Tickets `#15`–`#23`.
- **Out of Scope**:
  - Modifying files in user home directories (`~/.agents/skills/`, `~/.gemini/config/` except existing opt-in `--with-sidecar`) (`Source: DEC-006`, `OQ-001`).
  - Migrating `bin/cli.mjs` installation to Agent Plugins (`plugin.json` / portable `hooks.json` 1.1.0) — evaluated as ADR only (`Source: DEC-008`).
  - Bumping `package.json` version, tagging, committing, or pushing without explicit user authorization (`Source: DEC-009`, `OQ-002`).
  - Removing `wave-execute` directory from managed catalog or disabling single-agent delivery (`Source: DEC-004`, `DEC-005`).

### Settled `/grill-me` / DDR Decisions Carried Through (Verbatim)

| ID | Exact User / DDR Decision | Rejected Alternative(s) | Impacts (`REQ`/`SEC`/UI) |
| :--- | :--- | :--- | :--- |
| `DEC-001` | Extract `SessionStart` inline logic into `.agents/session-start.cjs` (`MANAGED_FILES`), remove retired legacy matchers from `.agents/hooks.json`, raise `PreToolUse` timeout `5s → 10s`, keep script-level fail-closed exit-`0` JSON responses (`force_ask`), and document host fail-open accurately. | Keeping 4.5 KB inline `node -e`; keeping retired matchers; falsely claiming host fail-closed for user hooks. | `REQ-001`, `INV-001`, `SEC-001`, `ERR-001`, `ERR-003` |
| `DEC-002` | Use `decision: "force_ask"` for high-severity `PreToolUse` blocks (`git-destructive-guard` destructive/protected git ops + `production-no-mock-guard` secret leaks + harness config errors); keep `"ask"` for non-secret synthetic-data and anti-test-tampering warnings. | Unconditional `"deny"` everywhere; keeping cacheable `"ask"` for secret/destructive ops. | `REQ-002`, `SEC-002` |
| `DEC-003` | Update `.agents/post-command.cjs` to skip compression for valid JSON/structured outputs `<= 64 KB` (`AAC_CMD_JSON_PASSTHROUGH_MAX_BYTES`, default `65536`) and add read-only JSON/inspection commands (`curl`, `jq`, `agy`, `rg`, `cat`, `head`, `tail`) to safe passthrough while ALWAYS running `<REDACTED:...>` redaction. Update `.agents/post-edit.cjs` to append diagnostics/notices to `payload.result` when present instead of discarding tool confirmation. | Disabling `post-command.cjs` entirely; mangling JSON > 4 KB; wiping edit confirmation output. | `REQ-003`, `INV-002`, `NFR-001`, `SEC-003`, `ERR-002` |
| `DEC-004` | Switch `.agents/rules/release-audit.md` from `trigger: manual` to `trigger: model_decision` for CLI/App/IDE parity. Add `disable-slash-command: true` to deprecated `.agents/skills/wave-execute/SKILL.md`. | Deleting `wave-execute`; leaving `release-audit.md` unusable in `agy` CLI. | `REQ-004`, `INV-003` |
| `DEC-005` | Set `excludeDefaultComponents: true` + explicit `send_message` in `tools` for narrow worker subagents (`codebase-investigator.md`, `verification-runner.md`); document optional cross-model `@verifier` via `/swarm` for Tier 2 reviews in `code-review/SKILL.md` and `adversarial-reviewer.md` while keeping single-agent review default. | Removing single-agent default or forcing `/swarm` on routine tickets. | `REQ-005`, `INV-004`, `SEC-004` |
| `DEC-006` | Add crisp negative triggers (`"Don't use for..."`) to 14 overlapping repo skills; adjust `INV-010` skill description cap `125 → 180` chars (keeping subagent descriptions `<= 125` chars, total repo skill desc `< 6,000` chars / `< 1,500` est. tokens); keep `~/.agents/skills/` untouched and document manual hygiene. | Keeping 125-char cap with zero negative triggers; mutating `~/.agents/skills/` automatically. | `REQ-006`, `NFR-002` |
| `DEC-007` | Align `AGENTS.md` (`< 3,500 B`, zero dropped rules, positive-first phrasing), `implement/SKILL.md`, `to-tickets/SKILL.md`, and `git-and-context.md` with Orchestrator (Neon/Carbon + Helium), native Terminal Sandbox + `Deny > Ask > Allow`, and single-source-of-truth sprint sync (`STATE.json` → `validate-board.mjs --sync`). | Removing `SPRINT.md`; weakening `AGENTS.md` rules. | `REQ-007`, `NFR-003` |
| `DEC-008` | Refresh `CONTEXT.md`, `README.md`, `docs/agents/` for CLI `1.6.4` / App `v2.43.1` (Workspace Trust Restricted Mode, `statusLine ctx %`, Sandbox/`Deny`, `~/.agents/skills/` hygiene checklist, eval rubric) and write `.agents/memory/adr/0006-agent-plugin-packaging-evaluation.md` evaluating Agent Plugin packaging without migrating `bin/cli.mjs`. | Prematurely migrating installer to `plugin.json`; leaving stale `1.6.1` docs. | `REQ-008`, `NFR-004` |
| `DEC-009` | Zero unrequested quality reduction, version bump, commit, or push. Run full cross-ticket verification gate in terminal ticket `#23`. | Auto-bumping or auto-committing. | `REQ-009`, `INV-005`, `ERR-004` |

---

## 2. Reusable Codebase Assets & Touchpoints (`CONTEXT.md`)

- **Shared UI / Widgets & Tokens to Reuse/Extend**: `N/A — Node.js CLI and markdown/hook governance package with no UI layer`.
- **Shared Utils / Hooks / Schemas**:
  - `bin/cli.mjs`: `MANAGED_FILES`, `MANAGED_PREFIXES`, `resolveManagedPath`, `atomicWrite`, `mergeHooks`, `runInstallOrUpgrade`, `runUninstall`.
  - `.agents/policy-rules.cjs`: `redactText`, `appendAuditLog`, `evaluateWriteGuard`, `inspectSprintState`.
  - `.agents/bounded-file.cjs`: bounded regular-file reader (reuse inside `session-start.cjs` if available, with safe standalone fallback matching `policy-rules.cjs` / `post-edit.cjs`).
  - `.agents/harness-config.cjs`: optional `.agents/harness.json` validator.
  - `.agents/git-guard.cjs`: `checkGitGuard`, `inspectCommand`.
  - `.agents/post-command.cjs`: `processPostCommand`, `compressOutput`, `spillRedactedLog`, `stripAnsiAndCr`.
  - `.agents/post-edit.cjs`: `processPostEdit`.
  - `.agents/skills/to-tickets/scripts/validate-board.mjs`: `updateSprintBoardMarkdown`, `updateTicketStatusInMarkdown`, `--sync`, `--check-locks`, `--brief`, `--resume`, `--spec`.
  - `.agents/skills/implement/scripts/audit-diff.mjs`: diff secret/mock/tampering audit.
- **Target Modules & Sibling Callers**:
  - `.agents/hooks.json`, `.agents/session-start.cjs` (NEW), `bin/cli.mjs`
  - `.agents/git-guard.cjs`, `.agents/policy-rules.cjs`, `.agents/post-command.cjs`, `.agents/post-edit.cjs`
  - `.agents/rules/release-audit.md`, `.agents/rules/git-and-context.md`
  - `.agents/agents/codebase-investigator.md`, `.agents/agents/verification-runner.md`, `.agents/agents/adversarial-reviewer.md`
  - `.agents/skills/*/SKILL.md` (negative triggers, `wave-execute` `disable-slash-command`, `code-review`, `implement`, `to-tickets`)
  - `.agents/memory/adr/0006-agent-plugin-packaging-evaluation.md` (NEW)
  - `AGENTS.md`, `CONTEXT.md`, `README.md`, `docs/agents/*.md`, `tests/aac.test.mjs`

---

## 3. Domain Model, Invariants, State Machine & Design Diagrams

```mermaid
C4Container
    title AAC v2.43 / CLI 1.6.4 Governance & Hook Boundaries
    System_Boundary(host, "Antigravity Host (App v2.43.1 / CLI 1.6.4)") {
        Container(sandbox, "Terminal Sandbox & Permissions", "OS namespaces / Deny>Ask>Allow", "Primary execution boundary")
        Container(runtime, "Agent Loop & Orchestrator", "Neon/Carbon + Helium", "Dispatches tools, skills, subagents, hooks")
    }
    System_Boundary(aac, "AAC Workspace Layer (.agents/)") {
        Container(hooks, "Lifecycle Hooks", "hooks.json -> *.cjs", "session-start, git-guard, policy-rules, post-command, post-edit, stop-quality")
        Container(meta, "Skills / Rules / Subagents", "Markdown + YAML", "Progressive disclosure, negative triggers, lean workers")
        Container(state, "Sprint State", "STATE.json (canonical)", "Synced deterministically to SPRINT.md & tickets via validate-board.mjs")
    }
    Rel(runtime, hooks, "stdin/stdout JSON (camelCase)")
    Rel(runtime, sandbox, "Enforces OS boundary")
    Rel(hooks, state, "Reads status / enforces transitions")
    Rel(runtime, meta, "Loads on-demand metadata/body")
```

```mermaid
stateDiagram-v2
    [*] --> blocked: has unfinished blockedBy
    [*] --> ready: no blockers
    blocked --> ready: validate-board --sync (all blockers done & no externalBlocker)
    ready --> in_progress: before first source edit (STATE.json)
    in_progress --> in_review: before final verification & /code-review
    in_review --> done: checks exit 0 + review APPROVE + evidence
    done --> [*]
```

```mermaid
sequenceDiagram
    participant Host as Antigravity Host
    participant Hook as PreToolUse / PostToolUse (.cjs)
    participant Policy as policy-rules.cjs
    Host->>Hook: stdin JSON (toolCall, result, workspacePaths)
    alt PreToolUse high-severity (secret / destructive git)
        Hook->>Policy: evaluateWriteGuard / inspectCommand
        Policy-->>Hook: violation detected
        Hook-->>Host: exit 0 {"decision":"force_ask","reason":"...<REDACTED>..."}
    else PostToolUse run_command
        Hook->>Policy: redactText(rawResult)
        Hook->>Hook: skip compress if valid JSON <= 64KB or safe cmd
        Hook-->>Host: exit 0 {"overwriteResult":"...redacted/compressed..."}
    else PostToolUse edit_file / write_file
        Hook->>Hook: syntax check + sprint notice
        Hook-->>Host: exit 0 {"overwriteResult":"<orig result>\n\n<notice>"}
    end
```

```mermaid
erDiagram
    %% N/A — File-based CLI and Markdown/JSON governance package with no relational DB schema.
```

| ID | Invariant | Forbidden State / Transition | Enforced By | Source |
| :--- | :--- | :--- | :--- | :--- |
| `INV-001` | Single Managed-Write Path | `.agents/session-start.cjs` omitted from `MANAGED_FILES` or copied outside `bin/cli.mjs` | `bin/cli.mjs`, `tests/aac.test.mjs` | `DEC-001`, repo `INV-001` |
| `INV-002` | Unconditional Secret Redaction | Any `post-command.cjs` path (passthrough, JSON skip, disabled compression, spill log) returning unredacted secret matches | `.agents/post-command.cjs`, `tests/aac.test.mjs` | `DEC-003`, repo `INV-007` |
| `INV-003` | Cross-Surface Rule & Skill Validity | Rule files in `.agents/rules/*.md` using CLI-unsupported `trigger: manual` for active rubrics; broken relative links | `tests/aac.test.mjs` | `DEC-004` |
| `INV-004` | Read-Only Reviewer & Worker Isolation | `codebase-investigator`, `verification-runner`, `implementation-reviewer`, `adversarial-reviewer`, `security-auditor`, `architecture-planner` declaring `write_file`/`edit_file` or omitting `send_message` when `excludeDefaultComponents: true` | `.agents/agents/*.md`, `tests/aac.test.mjs` | `DEC-005`, repo `INV-006` |
| `INV-005` | Version Lockstep & Non-Regression | Unrequested `package.json` version bump, skipped/weakened test assertions, or unverified `AGENTS.md >= 3,500 B` | `tests/aac.test.mjs`, `audit-diff.mjs` | `DEC-009`, repo `INV-004/005` |

| State | Allowed Transitions | Forbidden Transitions | Trigger / Guard |
| :--- | :--- | :--- | :--- |
| `blocked` | `ready` | `in-progress`, `in-review`, `done` | `validate-board.mjs --sync` when all `blockedBy` are `done` and `externalBlocker` is null (`ST-001`) |
| `ready` | `in-progress` | `done` | Flip before first source edit (`ST-001`) |
| `in-progress` | `in-review` | `done` without verification/review | Flip before final checks & `/code-review` (`ST-001`) |
| `in-review` | `done`, `in-progress` (fix round) | `done` without `passes: true` + `reviewVerdict` | `validate-board.mjs --sync --check-locks` (`ST-001`) |

- **UI States**: `N/A — no UI layer`.

---

## 4. Functional Requirements & Acceptance Criteria

| ID | Requirement | Given / When / Then | Priority | Source |
| :--- | :--- | :--- | :---: | :--- |
| `REQ-001` | Extract `SessionStart` to `.agents/session-start.cjs` & modernize `.agents/hooks.json` | **Given** a fresh or upgraded target project, **when** `bin/cli.mjs` runs `init`/`upgrade`/`uninstall`, **then** `.agents/session-start.cjs` is managed via SHA-256 manifest, `.agents/hooks.json` invokes it cleanly with zero retired legacy matchers (`write_to_file`, `replace_file_content`, `multi_replace_file_content`), and `PreToolUse` timeouts are `10` seconds. | `must` | `DEC-001` |
| `REQ-002` | High-severity `PreToolUse` `force_ask` hardening | **Given** a destructive git command, secret leak write, or harness config error, **when** `git-guard.cjs` or `policy-rules.cjs` evaluates it, **then** stdout returns exit `0` with `decision: "force_ask"` (and non-echoing `<REDACTED>` reason); non-secret synthetic-data and anti-test-tampering hits remain `decision: "ask"`. | `must` | `DEC-002` |
| `REQ-003` | Lossless structured JSON in `post-command.cjs` & append-preserving `post-edit.cjs` | **Given** a valid JSON stdout `<= 64 KB` (or safe read-only JSON/inspection command) with no secrets, **when** `processPostCommand` runs, **then** it passes through uncompressed (secrets always redacted if present); **given** a `PostToolUse` edit payload with non-empty `result` and a syntax/sprint notice, **when** `processPostEdit` runs, **then** `overwriteResult` preserves `payload.result` and appends the notice. | `must` | `DEC-003` |
| `REQ-004` | CLI-portable `release-audit.md` & hidden deprecated `wave-execute` | **Given** `.agents/rules/release-audit.md` and `.agents/skills/wave-execute/SKILL.md`, **when** validated by `tests/aac.test.mjs`, **then** `release-audit.md` uses `trigger: model_decision` (usable in CLI + App + IDE) and `wave-execute` sets `disable-slash-command: true` while keeping its directory & backward-compat docs intact. | `must` | `DEC-004` |
| `REQ-005` | Lean worker subagents & optional cross-model Tier 2 review guidance | **Given** `codebase-investigator.md` and `verification-runner.md`, **when** inspected, **then** both set `excludeDefaultComponents: true` and list `send_message` in `tools` with zero write tools; `code-review/SKILL.md` and `adversarial-reviewer.md` document optional cross-model `@verifier` via `/swarm` for Tier 2 while preserving single-agent default. | `must` | `DEC-005` |
| `REQ-006` | Skill negative triggers & `INV-010` disambiguation budget | **Given** the 14 overlapping repo skills, **when** frontmatter is validated, **then** each includes a concise `"Don't use for..."` clause naming the sibling skill, every repo skill description is `<= 180` chars (total `< 6,000` chars), and `~/.agents/skills/` hygiene is documented without mutating user home directories. | `must` | `DEC-006` |
| `REQ-007` | Orchestrator alignment, positive-first `AGENTS.md`, and single-source-of-truth sprint sync | **Given** `AGENTS.md`, `implement/SKILL.md`, `to-tickets/SKILL.md`, and `git-and-context.md`, **when** inspected and tested, **then** `AGENTS.md` stays `< 3,500 B` with zero dropped invariants, guidance aligns with Orchestrator + Terminal Sandbox, and status updates target `STATE.json` first with `validate-board.mjs --sync` syncing `SPRINT.md` and ticket headers. | `must` | `DEC-007` |
| `REQ-008` | Docs refresh (CLI `1.6.4` / App `v2.43.1`), eval rubric & Agent Plugin ADR | **Given** `CONTEXT.md`, `README.md`, `docs/agents/*.md`, eval docs, and `.agents/memory/adr/0006-agent-plugin-packaging-evaluation.md`, **when** link-checked, **then** all relative links resolve, Workspace Trust / `statusLine ctx %` / Sandbox/`Deny` / `force_ask` / host fail-open nuance are documented, and Agent Plugin compatibility has a concrete ADR gap matrix. | `must` | `DEC-008` |
| `REQ-009` | Final cross-ticket regression audit & clean handover | **Given** Tickets `#15`–`#22` completed, **when** `#23` runs `npm test && npm run pack:check`, `audit-diff.mjs`, and `validate-board.mjs --sync --check-locks`, **then** every check exits `0`, zero secrets/mocks/test-tampering exist, version remains `6.7.4`, and no unrequested commit/push occurs. | `must` | `DEC-009` |

---

## 5. Non-Functional & Performance Optimization Budgets

| ID | Attribute | Budget / Target | Optimization Strategy | Measurement Method | Behavior When Exceeded | Source |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `NFR-001` | `post-command.cjs` latency & JSON safety | `< 100 ms` on `200 KB` output; `0` corruption on valid JSON `<= 64 KB` | Short-circuit `JSON.parse` only when trimmed output starts with `{`/`[` and `<= 65536 B`; keep ANSI/repeat compression for noisy logs `> 4 KB` | `tests/aac.test.mjs` benchmark assertion | Fall back to standard safe compression/passthrough (never crash) | `DEC-003` |
| `NFR-002` | Repo skill discovery budget | Every skill `description <= 180` chars; total repo skill desc `< 6,000` chars (`< 1,500` est. tokens) | Brief 1-clause negative triggers only on overlapping skills; keep `disable-slash-command: true` on `wave-execute` | `tests/aac.test.mjs` (`P1-6`) | Fail `npm test` | `DEC-006` |
| `NFR-003` | Always-on constitution size | `AGENTS.md < 3,500` bytes; every rule `< 24,000` bytes | Positive-first concise wording; push procedures to skills/rules | `tests/aac.test.mjs` (`P1-6`, `v6.7.2`) | Fail `npm test` | `DEC-007` |
| `NFR-004` | Zero runtime dependencies & CLI install/pack hygiene | `0` third-party runtime npm deps; `session-start.cjs` included in `npm pack` | Reuse Node built-ins (`node:*`) and existing `bounded-file.cjs` | `npm run pack:check` + `bin/cli.mjs` tests | Fail `npm test` / `pack:check` | `DEC-008` |

---

## 6. Security, Credential Hygiene & Abuse Cases

| ID | Threat / Control Area | Rule | Verification | Source |
| :--- | :--- | :--- | :--- | :--- |
| `SEC-001` | Host fail-open vs script fail-closed transparency | Hook wrapper catches malformed/oversize payloads and exits `0` emitting safe `decision: "force_ask"`. Never claim Antigravity host enforces fail-closed on timeout/crash for user hooks; use `timeout: 10` on `PreToolUse` to prevent spurious timeouts. | `tests/aac.test.mjs` malformed + missing-script tests | `DEC-001` |
| `SEC-002` | Cached "Always Allow" bypass on critical gates | High-severity `git-destructive-guard` rules and `production-no-mock-guard` secret leaks (and harness config errors) MUST emit `decision: "force_ask"` (never `"ask"`). | `tests/aac.test.mjs` corpus assertions | `DEC-002` |
| `SEC-003` | Secret leak via JSON passthrough / spill log / edit echo | `post-command.cjs` MUST run `redactText()` before JSON passthrough, exploration passthrough, spill write, or `overwriteResult`. `post-edit.cjs` MUST redact any diagnostic stderr snippet. | `tests/aac.test.mjs` secret-in-JSON & spill tests | `DEC-003` |
| `SEC-004` | Subagent privilege creep & tool-name hang risk | Read-only subagents (`codebase-investigator`, `verification-runner`, `implementation-reviewer`, `adversarial-reviewer`, `security-auditor`, `architecture-planner`) must omit `write_file`/`edit_file` and use only documented Antigravity tool names (`read_file`, `run_command`, `send_message`). | `tests/aac.test.mjs` frontmatter verification | `DEC-005` |

---

## 7. Configurability, Logging, API Contract & Persistence

- **Config Contract**: Existing env vars preserved unchanged (`AAC_SCRATCH_HANDOFF_MAX_AGE_DAYS`, `AAC_GIT_GUARD_MODE`, `AAC_CMD_COMPRESS_MIN_BYTES`, `AAC_CMD_COMPRESS_MIN_LINES`, `AAC_CMD_COMPRESS_DISABLE`, `AAC_STOP_*`, `AAC_HOOK_AUDIT_LOG`, `AAC_PERSONA`). Optional new env var `AAC_CMD_JSON_PASSTHROUGH_MAX_BYTES` (integer `1024..262144`, default `65536`) in `.agents/post-command.cjs`.
- **Logging & Audit Contract**: Hooks emit strict single-line camelCase JSON on `stdout` (`{ decision, reason }`, `{ injectSteps }`, `{ overwriteResult }`, `{}`); opt-in `.scratch/hook-audit.jsonl` keeps metadata-only entries with zero secrets/raw payloads.
- **API Contract & Schema Compatibility**: `N/A — internal CLI/hook protocol only; no HTTP/OpenAPI/AsyncAPI service`.
- **Entry Signatures**:
  - `.agents/session-start.cjs`: exports `buildSessionStart(payload)` returning `{ injectSteps }` and runs as CLI entrypoint reading `stdin` JSON when executed directly.
  - `.agents/post-command.cjs`: existing `processPostCommand(payload)` signature unchanged.
  - `.agents/post-edit.cjs`: existing `processPostEdit(payload)` signature unchanged (reads optional `payload.result`).
- **Persistence & Migrations**: `N/A — no relational schema change`; `.agents/.aac-manifest.json` tracks `.agents/session-start.cjs` automatically on `init`/`upgrade`/`uninstall`.

| ID | Condition | Status / Code | Recovery Behavior | Source |
| :--- | :--- | :--- | :--- | :--- |
| `ERR-001` | Malformed/oversize stdin or missing `.cjs` module in `PreToolUse` | Exit `0`, `{"decision":"force_ask","reason":"Guard fail-closed: ..."}` | Prompt user explicitly (cannot be bypassed by cached Always Allow) | `DEC-001`, `DEC-002` |
| `ERR-002` | Unparseable/corrupt JSON stdout in `post-command.cjs` | Exit `0` | Fall through safely to redacted compression (never throw) | `DEC-003` |
| `ERR-003` | Missing/malformed `STATE.json` in `session-start.cjs` | Exit `0`, `{ injectSteps }` | Fail quiet without crashing session bootstrap; fall back to `SPRINT.md` when valid | `DEC-001` |
| `ERR-004` | Invalid frontmatter/tool name or broken markdown link | `npm test` exit `1` | Fix offending file before completing `#23` | `DEC-005`, `DEC-009` |

---

## 8. Resilience, Rollout, Observability & Test Strategy

- **Failure Modes**: Hook handlers wrap execution in `try/catch` and bound stdin sizes (`262 KB` / `2 MB` / `4 MB`). `session-start.cjs` guards file reads by size (`<= 64 KB` `STATE.json`, `<= 128 KB` `SPRINT.md`, `4 KB` header probe). `post-command.cjs` bounds `JSON.parse` input to `<= 65536 B`.
- **Rollout, Feature-Flag, Canary & Rollback SOP**: `N/A — local npm CLI package; users opt into upgrades via aac upgrade with SHA-256 conflict preservation and automatic .scratch/backups/ rollback`.
- **Observability (SLI/SLO & Runbook)**: `N/A — no runtime daemon/service`; opt-in `AAC_HOOK_AUDIT_LOG=1` records sanitized hook duration/rule/decision JSONL in `.scratch/hook-audit.jsonl`, plus CLI `statusLine` `ctx %` guidance documented in `#22`.
- **Public Seams & Test Matrix**: Extend `tests/aac.test.mjs` across `session-start.cjs` (multi-root, subagent silence, stale scratch, malformed `STATE.json`, `AAC_PERSONA=neutral`), `hooks.json` (no legacy matchers, `timeout: 10`, `force_ask`), `git-guard.cjs` & `policy-rules.cjs` (`force_ask` vs `ask`), `post-command.cjs` (valid JSON `<= 64 KB` passthrough, secret-in-JSON redacted, `> 64 KB` JSON compressed, `curl`/`jq` passthrough), `post-edit.cjs` (appends to `payload.result`, empty `result` fallback, syntax error + sprint notice), `release-audit.md` (`model_decision`), `wave-execute` (`disable-slash-command: true`), subagent frontmatter (`excludeDefaultComponents: true`, `send_message`, zero write tools), skill descriptions (`<= 180` chars + negative triggers), `AGENTS.md < 3,500 B`, and full `bin/cli.mjs` `init`/`upgrade`/`uninstall` lifecycle including `.agents/session-start.cjs`.

---

## 9. Traceability Matrix

| Source ID | Related IDs covered by the same check | Ticket(s) | Public Seam | Test(s) |
| :--- | :--- | :--- | :--- | :--- |
| `REQ-001` | `INV-001`, `SEC-001`, `ERR-001`, `ERR-003` | Assigned on the board | `.agents/session-start.cjs`, `.agents/hooks.json`, `bin/cli.mjs` | `tests/aac.test.mjs` (`P0-1`, `P0-4`, `P1-1`, `antigravity-v2-alignment`) |
| `REQ-002` | `SEC-002` | Assigned on the board | `.agents/git-guard.cjs`, `.agents/policy-rules.cjs` | `tests/aac.test.mjs` (`P0-4`, `v6.6.2`, `antigravity-v2-alignment`) |
| `REQ-003` | `INV-002`, `NFR-001`, `SEC-003`, `ERR-002` | Assigned on the board | `.agents/post-command.cjs`, `.agents/post-edit.cjs` | `tests/aac.test.mjs` (`polyglot-token-harness`, `v6.7.0`, `antigravity-v2-alignment`) |
| `REQ-004` | `INV-003` | Assigned on the board | `.agents/rules/release-audit.md`, `.agents/skills/wave-execute/SKILL.md` | `tests/aac.test.mjs` (`P1-6`, `P1-7`, `antigravity-v2-alignment`) |
| `REQ-005` | `INV-004`, `SEC-004` | Assigned on the board | `.agents/agents/*.md`, `.agents/skills/code-review/SKILL.md` | `tests/aac.test.mjs` (`P1-6`, `antigravity-v2-alignment`) |
| `REQ-006` | `NFR-002` | Assigned on the board | `.agents/skills/*/SKILL.md` | `tests/aac.test.mjs` (`P1-6`, `antigravity-v2-alignment`) |
| `REQ-007` | `NFR-003` | Assigned on the board | `AGENTS.md`, `implement/SKILL.md`, `to-tickets/SKILL.md`, `git-and-context.md` | `tests/aac.test.mjs` (`P1-6`, `P1-8`, `v6.7.2`, `v6.7.3`) |
| `REQ-008` | `NFR-004` | Assigned on the board | `CONTEXT.md`, `README.md`, `docs/agents/*.md`, `adr/0006-*.md` | `tests/aac.test.mjs` (`P1-7`) + `npm run pack:check` |
| `REQ-009` | `INV-005`, `ERR-004` | Assigned on the board | Full repo verification gate | `npm test && npm run pack:check`, `audit-diff.mjs`, `validate-board.mjs` |

---

## 10. Production Readiness Definition & Open Questions

- [x] Every requirement (`REQ-001`..`REQ-009`), invariant (`INV-001`..`INV-005`), NFR (`NFR-001`..`NFR-004`), security (`SEC-001`..`SEC-004`), and error (`ERR-001`..`ERR-004`) maps to a public seam and concrete test in §9.
- [x] Existing shared scripts, hooks, templates, and `bin/cli.mjs` `MANAGED_FILES` callers are mapped.
- [x] Zero blocking `OQ-###` remain.

| ID | Type | Statement | Impact | Owner | Resolution | Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `OQ-001` | `question` | Workstation `~/.agents/skills/` pruning (`git-guardrails-claude-code`, `setup-pre-commit`, `grilling`, verbose security skills) | User token budget only; zero repo code impact | User | Documented manual hygiene checklist in `#22` | `deferred` |
| `OQ-002` | `question` | Package version bump after `#23` | Release metadata only | User | Ask after `#23` passes | `deferred` |
| `ASM-001` | `assumption` | `excludeDefaultComponents: true` + `send_message` behaves cleanly on CLI `1.6.4` / App `v2.43.1` | `#19` subagents | `#19` owner | Validate against `docs/subagents.md` + runtime check if available | `assumed` |
| `ASM-002` | `assumption` | `disable-slash-command: true` is tolerated by older clients | `#18` `wave-execute` | `#18` owner | Verify frontmatter parser passes cleanly | `assumed` |
