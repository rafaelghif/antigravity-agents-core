# Spec: Enterprise Harness v7.0 (`CODEMAP`, Greenfield Lifecycle, Typed Ticketing & Executable Sensors)

- **Status**: `ready-for-tickets`
- **Feature Slug**: `enterprise-harness-v7`
- **DDR / PRD Source**: `.agents/memory/discovery/enterprise-harness-v7.md`
- **ADR Source**: `.agents/memory/adr/0007-enterprise-v7-codemap-and-lifecycle-architecture.md`
- **Quality Bar**: `production` (zero runtime deps, zero stubs/band-aids, full v1 backward compatibility)
- **Verification Command**: `npm test && npm run eval:smoke && npm run pack:check`
- **Readiness Verdict**: `READY FOR TICKETS`

---

## 1. Problem, Scope & Non-Goals

- **Problem & Goal**: Evolve `@rafaelghif/aac-core` from `6.8.0` to `7.0.0` so enterprise greenfield and mid-project brownfield repositories get: (1) an explicit, non-destructive `docs/` lifecycle (`PRD → Design → ARCHITECTURE → SCHEMA → OpenAPI`), (2) deterministic zero-LLM `CODEMAP.md` + missing/stale drift detection, (3) typed vertical ticketing with contract/schema/ADR refs, scope-drift verification, and optional `initCommand`, (4) warn-first / opt-in strict executable coding-standard sensors + 6 stack presets + remediation hints, (5) `aac doctor` health/doc-gardening CLI, (6) a slim `< 2,500` B `AGENTS.md` pure map, and (7) a zero-network mini eval suite.
- **In Scope**: `REQ-001` through `REQ-010`, `INV-011` through `INV-015`, `NFR-001` through `NFR-005`, `SEC-001` through `SEC-003`, `ERR-001` through `ERR-004`.
- **Out of Scope**:
  - Replacing `bin/cli.mjs` with Antigravity Agent Plugins (deferred per ADR 0006).
  - External AST/vector-DB/LLM indexing daemons (`DEC-005`).
  - Modifying `~/.agents/skills/` or completed archived sprints (`#01`–`#28`).
  - UI layer / frontend work (`N/A — CLI/markdown/hook governance package`).
  - Unrequested git commit/tag/push during sprint execution (`DEC-010`).

### Settled `/discover` Decisions Carried Through (Verbatim)

| ID | Exact User Decision | Rejected Alternative(s) | Impacts |
| :--- | :--- | :--- | :--- |
| `DEC-001` | Living app artifacts in `docs/` (`docs/PRD.md`, `docs/ARCHITECTURE.md`, `docs/SCHEMA.md`, `docs/openapi.yaml`); agent workspace/index in `.agents/memory/` (`CODEMAP.md`, `discovery/`, `specs/`, `sprint/`, `adr/`). | All in `.agents/memory/project/`; configurable paths | `REQ-004`, `INV-011` |
| `DEC-002` | New v7.0 sensors (`staleIndex`, `scopeDrift`, `sqlGuard`, `prodConsole`, `localhostUrl`) default to **warn / `ask`**; opt into **`strict`** via `.agents/harness.json` + CI. Existing secret, test-tampering, and git-destructive guards remain strict. | Hard-block all immediately; block only SQL & secrets | `REQ-002`, `REQ-005`, `INV-013` |
| `DEC-003` | Full v7.0 scope: P0 (`CODEMAP` + stale-index + Greenfield lifecycle) + P1 (Ticketing v2 + `harness.json` v2 & 6 presets + SQL/code/remediation sensors) + P2 (`aac doctor` + mini eval suite + slim `AGENTS.md` map + `7.0.0` release). | P0+P1 only; P0 only | `REQ-001`–`REQ-010` |
| `DEC-004` | Single lightweight router skill `.agents/skills/project-init/` + slim `AGENTS.md` to `< 2,500` B pure map. | 3 separate skills (`prd`/`architecture`/`schema`); no new skill | `REQ-003`, `REQ-004`, `INV-015` |
| `DEC-005` | Zero-LLM deterministic `CODEMAP.md` & drift hash engine inside `scan-repo.mjs` (`<= 18 KB` default). | External AST binary / tree-sitter / vector DB | `REQ-001`, `INV-012`, `NFR-002` |
| `DEC-006` | Backward-compatible `harness.json` (`version: 1 \| 2`) + 6 presets in `.agents/harness-presets/`. | Breaking `version: 2` only | `REQ-002`, `INV-013`, `INV-014` |
| `DEC-007` | Backward-compatible Ticketing v2 (`type`, `sliceType`, `contractRefs`, `migrationRef`, `adrRefs`, `initCommand`, `--check-scope`, touchpoint ceiling). | Breaking schema rejecting v1 boards | `REQ-006`, `INV-013` |
| `DEC-008` | `aac doctor [--target <dir>] [--strict] [--json] [--run-init]` in `bin/cli.mjs` (never runs `initCommand` implicitly). | Separate CLI binary | `REQ-008`, `INV-014` |
| `DEC-009` | Zero-network mini eval suite under `tests/evals/` (`npm run eval:smoke`), excluded from npm tarball. | Paid LLM-in-the-loop evals | `REQ-009`, `NFR-005` |
| `DEC-010` | Lockstep major bump `6.8.0 → 7.0.0` in `#38` with `CHANGELOG.md` migration guide; zero unrequested commit/tag/push. | Minor bump `6.9.0` | `REQ-010` |

## 2. Reusable Codebase Assets & Touchpoints (`CONTEXT.md`)

- **Shared UI / Widgets & Tokens**: `N/A — no UI layer`.
- **Shared Modules to Reuse/Extend**:
  - `bin/cli.mjs` (`MANAGED_PREFIXES`, `runInstallOrUpgrade`, `runUninstall`, `resolveManagedPath`, `atomicWrite`, `mergeHooks`)
  - `.agents/skills/index-project/scripts/scan-repo.mjs` (`walkTree`, `detectManifests`, `extractCommandsAndStacks`, `IGNORE_DIRS`)
  - `.agents/session-start.cjs` (`buildSessionStart`, `reciteState`, `readHeader`)
  - `.agents/harness-config.cjs` (`validateHarnessConfig`, `loadHarnessConfig`, `validateCommandArray`, `normalizeRelPath`)
  - `.agents/policy-rules.cjs` (`secretRules`, `hardcodedUrlRe`, `disallowedPatternRe`, `tamperingRe`, `evaluateWriteGuard`, `appendAuditLog`, `inspectSprintState`)
  - `.agents/post-edit.cjs` (`processPostEdit`, `sprintStatusNotice`)
  - `.agents/stop-quality.cjs` (`buildPlan`, `workspaceGates`, `checkSprintTransition`, `handleFailureWithBreaker`)
  - `.agents/skills/to-tickets/scripts/validate-board.mjs` (`validateAndHandleStateJson`, `updateSprintBoardMarkdown`, `updateTicketStatusInMarkdown`)
  - `.agents/bounded-file.cjs`
- **Target Callers**: `tests/aac.test.mjs`, `package.json`, `README.md`, `CONTEXT.md`, `docs/agents/skill-directory.md`, `install.sh`, `install.ps1`, `CHANGELOG.md`, `SECURITY.md`.

## 3. Domain Model, Invariants, State Machine & Design Diagrams

```mermaid
C4Container
    title AAC v7.0 Guides, Sensors & Lifecycle Architecture
    Person(dev, "Engineer", "Greenfield or brownfield repo")
    System_Boundary(aac, "AAC v7.0 Harness (@rafaelghif/aac-core)") {
        Container(router, "AGENTS.md Map + project-init", "Markdown", "Routes Greenfield/Brownfield/Bugfix -> docs/ & .agents/memory/")
        Container(index, "scan-repo.mjs + CODEMAP.md", "Node >=22", "Zero-LLM symbols/routes/DB/env + drift hash")
        Container(hooks, "Lifecycle Hooks", "SessionStart/Pre/Post/Stop", "Warn-first or strict sensors + remediation hints")
        Container(board, "validate-board.mjs + STATE.json", "Node >=22", "Typed vertical tickets, locks, --check-scope")
        Container(doctor, "bin/cli.mjs doctor", "Node >=22", "Doc-gardening, manifest, drift & init readiness")
    }
    System_Ext(appdocs, "docs/", "PRD, ARCHITECTURE, SCHEMA, openapi.yaml")
    System_Ext(mem, ".agents/memory/", "CODEMAP, discovery, specs, sprint, adr, LESSONS")
    System_Ext(evals, "tests/evals/", "Hermetic zero-network eval fixtures")
    Rel(dev, router, "Invokes")
    Rel(router, appdocs, "Scaffolds non-destructively")
    Rel(index, mem, "Writes bounded CODEMAP.md")
    Rel(hooks, mem, "Checks drift & state")
    Rel(board, mem, "Validates & syncs")
    Rel(doctor, appdocs, "Checks links")
    Rel(doctor, mem, "Audits drift")
    Rel(evals, hooks, "Tests warn/strict accuracy")
```

```mermaid
stateDiagram-v2
    [*] --> blocked : has blocker or externalBlocker
    [*] --> ready : no blockers
    blocked --> ready : --sync (all blockers done, externalBlocker null)
    ready --> in_progress : before first edit (+ optional init check)
    in_progress --> in_review : checks pass + --check-scope checked
    in_review --> done : review APPROVE + locked AC evidence
    done --> [*]
```

```mermaid
sequenceDiagram
    participant U as Engineer / Session
    participant S as SessionStart Hook
    participant I as scan-repo.mjs
    participant E as post-edit / stop-quality
    participant C as harness.json
    U->>S: Open repo
    S->>C: Read enforcement.staleIndex (warn|strict|off)
    S-->>U: Warn if CONTEXT.md missing OR CODEMAP hash != manifestHash
    U->>I: Run --codemap --write-codemap
    I-->>U: Atomic .agents/memory/CODEMAP.md (<= 18 KB)
    U->>E: Edit source/SQL file
    E->>C: Check sqlGuard / prodConsole / localhostUrl / staleIndex
    E-->>U: Warn/ask OR strict continue with remediation hint
```

`erDiagram`: `N/A — file-based governance harness with no relational database.`

| ID | Invariant | Forbidden State / Transition | Enforced By | Source |
| :--- | :--- | :--- | :--- | :--- |
| `INV-011` | `docs/` holds app docs (`PRD`, `ARCHITECTURE`, `SCHEMA`, `openapi.yaml`); `.agents/memory/` holds agent artifacts (`CODEMAP`, `discovery`, `specs`, `sprint`, `adr`, `LESSONS`). Non-destructive scaffold. | Writing `STATE.json`/`CODEMAP.md` in `docs/` or overwriting existing `docs/PRD.md` without `--force`. | `project-init`, `tests/aac.test.mjs` | `DEC-001` |
| `INV-012` | `CODEMAP.md` includes `indexedAtCommit`, `manifestHash`, `schemaHash`, `fileCount` and stays `<= codemap.maxBytes` (default `18,000` B). `--check-stale` exits `0` fresh / `2` stale or missing / `1` invalid input. | Unbounded dump, symlink escape, or silent pass on missing/stale index. | `scan-repo.mjs`, `session-start.cjs` | `DEC-005` |
| `INV-013` | New v7.0 sensors default to `warn`/`ask`; `harness-config.cjs` & `validate-board.mjs` accept both `v1` and `v2`. Existing secret/tampering/git-destructive guards stay strict. | Hard-blocking new sensors by default or breaking valid v1 configs/boards. | `harness-config.cjs`, `policy-rules.cjs`, `validate-board.mjs` | `DEC-002`, `DEC-006`, `DEC-007` |
| `INV-014` | `initCommand` & presets use argv arrays only (no shell strings, reject Windows metacharacters & prototype keys). `aac doctor` never runs `initCommand` without `--run-init`. | Implicit command execution or shell injection. | `harness-config.cjs`, `bin/cli.mjs` | `DEC-006`, `DEC-008` |
| `INV-015` | `AGENTS.md` stays strictly `< 2,500` UTF-8 bytes as a pure router map while retaining every tested core invariant & rule index entry. | Exceeding `2,500` B or dropping rule pointers. | `tests/aac.test.mjs` | `DEC-004` |
| `INV-005` | Preserved existing invariant: all active version anchors stay in lockstep (`7.0.0` after `#38`). | Stale `6.8.0` reference in release manifests/installers/docs. | `tests/aac.test.mjs` | `DEC-010` |
| `INV-010` | Preserved existing invariant: skill descriptions stay `<= 180` chars each and `< 6,000` chars total across `22` skills. | Exceeding description budget on `project-init` or updated skills. | `tests/aac.test.mjs` | `DEC-004` |

- **UI / UX Flow**: `N/A — no UI layer`.

## 4. Functional Requirements & Acceptance Criteria

| ID | Requirement | Given / When / Then | Priority | Source |
| :--- | :--- | :--- | :---: | :--- |
| `REQ-001` | Zero-LLM `CODEMAP.md` + Missing/Stale Index Detection | **Given** a repo with missing or outdated `CONTEXT.md`/`CODEMAP.md`, **when** `SessionStart` fires or `scan-repo.mjs --check-stale` runs, **then** `SessionStart` warns within `50` ms and `--check-stale` exits `2`; `--write-codemap` atomically writes bounded `.agents/memory/CODEMAP.md` extracting exported symbols, routes, DB models/tables, env keys, and `legacyPaths`. | `must` | `DEC-005` |
| `REQ-002` | `harness.json` v2 Schema + 6 Enterprise Stack Presets | **Given** a `v1` or `v2` `.agents/harness.json`, **when** `loadHarnessConfig` runs, **then** both normalize cleanly with default `warn` enforcement; all 6 presets in `.agents/harness-presets/` (`node-ts`, `flutter`, `go`, `python-fastapi`, `rust`, `jvm`) pass validation and are managed by `bin/cli.mjs`. | `must` | `DEC-006` |
| `REQ-003` | Slim `AGENTS.md` Pure Map (`< 2,500` B) | **Given** the updated `AGENTS.md`, **when** measured in UTF-8 bytes, **then** size is `< 2,500` B, routes Greenfield/Brownfield/Bugfix cleanly, lists all 8 rules, and passes all `tests/aac.test.mjs` invariant assertions. | `must` | `DEC-004` |
| `REQ-004` | `project-init` Router Skill & Non-Destructive `docs/` Templates | **Given** a greenfield or unindexed brownfield repo, **when** `/project-init` scaffolds `docs/PRD.md`, `docs/ARCHITECTURE.md`, `docs/SCHEMA.md`, `docs/openapi.yaml`, **then** existing files are never overwritten without `--force`, and all skill frontmatter/links pass `P1-6`/`P1-7`. | `must` | `DEC-001`, `DEC-004` |
| `REQ-005` | Warn-First / Strict Enterprise Sensors & Remediation Hints | **Given** edits containing destructive SQL (`DROP TABLE`, `DROP COLUMN`, `ALTER ... TYPE`, missing `CONCURRENTLY`/`lock_timeout`), prod `console.log`/`print()`, hardcoded `localhost` URLs, or stale manifests, **when** `post-edit.cjs`/`policy-rules.cjs`/`stop-quality.cjs` evaluate, **then** default mode emits `warn`/`ask` with a concrete remediation hint, while `strict` mode blocks (`continue`/`force_ask`); tests/config/examples stay exempt. | `must` | `DEC-002` |
| `REQ-006` | Ticketing v2 (`type`, `sliceType`, Contract/ADR Refs, `--check-scope`, `initCommand`) | **Given** a `v1` or `v2` `STATE.json`, **when** `validate-board.mjs` runs, **then** `v1` passes unchanged; `v2` validates `type`, `sliceType`, `contractRefs`, `migrationRef`, `adrRefs`, warns above `maxTouchpoints` (default `8`), and `--check-scope` flags edited files outside active ticket `touchpoints[]` (warn or strict exit `1`). | `must` | `DEC-007` |
| `REQ-007` | Workflow Skills Alignment (`discover`, `to-spec`, `implement`, `code-review`, `review-rubric.md`, `database-migration`) | **Given** the updated skills and rubric, **when** inspected, **then** all align to `docs/` app artifacts, `CODEMAP.md` grounding, `initCommand` readiness, typed ticketing, warn/strict sensors, and `AGENTS.md` routing with zero broken links. | `must` | `DEC-001`–`DEC-007` |
| `REQ-008` | `aac doctor` Health & Doc-Gardening CLI | **Given** any target repo, **when** `bin/cli.mjs doctor [--target <dir>] [--strict] [--json] [--run-init]` runs, **then** it reports manifest SHA-256 status, `CONTEXT.md`/`CODEMAP.md` freshness, `harness.json` validity, broken relative markdown links, and `initCommand` presence (executing `initCommand` ONLY with `--run-init`). | `must` | `DEC-008` |
| `REQ-009` | Zero-Network Mini Eval Suite & Full Docs/Test Parity | **Given** `tests/evals/` golden fixtures, **when** `npm run eval:smoke && npm test && npm run pack:check` runs, **then** all eval scenarios, `22`-skill `P1-6` checks, `CONTEXT.md`, `README.md`, and `skill-directory.md` pass cleanly, and `tests/evals/` is excluded from npm tarball. | `must` | `DEC-009` |
| `REQ-010` | Atomic Lockstep Bump `6.8.0 → 7.0.0` & Tier 2 Audit | **Given** completed `#29`–`#37`, **when** `#38` bumps all version references to `7.0.0` and writes `CHANGELOG.md` migration notes, **then** `npm test && npm run eval:smoke && npm run pack:check`, `audit-diff.mjs`, and `validate-board.mjs --sync --check-locks` all pass (`exit 0`). | `must` | `DEC-010` |

## 5. Non-Functional & Performance Budgets

| ID | Attribute | Budget / Target | Optimization Strategy | Measurement | Exceeded Behavior | Source |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `NFR-001` | `AGENTS.md` & skill budget | `AGENTS.md < 2,500 B`; skill desc `<= 180`, total `< 6,000` | Pure map table + concise descriptions | `tests/aac.test.mjs` | Fail `npm test` | `DEC-004` |
| `NFR-002` | `CODEMAP` size & latency | `<= 18,000 B` default; `< 3,000 ms` on bounded repos | `MAX_DEPTH=5`, `MAX_DIRS_VISITED=5000`, `IGNORE_DIRS`, prioritized truncation | `tests/aac.test.mjs` + `eval:smoke` | Truncate with marker `<!-- truncated -->` | `DEC-005` |
| `NFR-003` | `SessionStart` drift probe latency | `< 50 ms` | Header + manifest file hash only (no full tree walk) | Unit test timing | Skip silently on unreadable files | `DEC-005` |
| `NFR-004` | `post-edit.cjs` sensor overhead | `< 10 ms` regex check (single file) | Bounded file size, no subprocess for JS regex sensors | Unit test | Skip oversized files | `DEC-002` |
| `NFR-005` | `eval:smoke` runtime & cost | `< 20 s`, `$0`, zero network, 0 runtime deps | Deterministic local fixture repos in temp dirs | `npm run eval:smoke` | Fail CI on regression | `DEC-009` |

## 6. Security, Credential Hygiene & Abuse Cases

| ID | Threat / Control Area | Rule | Verification | Source |
| :--- | :--- | :--- | :--- | :--- |
| `SEC-001` | Path traversal / symlink escape | `CODEMAP`, `project-init`, `aac doctor`, and `--check-scope` confine reads/writes inside target root and reject symlinks/null bytes/`..`. | Traversal & symlink tests | `INV-012` |
| `SEC-002` | Command injection / prototype pollution | `harness.json` v2 rejects `__proto__`/`constructor`/`prototype`, enforces argv arrays, rejects Windows shell metacharacters, and `doctor` never executes `initCommand` without `--run-init`. | `harness-config` + `doctor` tests | `INV-014` |
| `SEC-003` | Secret non-echoing & fail-safe guards | New sensors never echo raw secret values (`INV-007`), and existing `force_ask` secret / git-destructive guards remain strict. | `audit-diff.mjs` + `policy-rules` tests | `INV-013` |

## 7. Configurability, Logging, API Contract & Persistence

- **Config Contract**: `.agents/harness.json` (`version: 1 | 2`, `<= 64 KB`): existing keys (`exemptFiles`, `syntax`, `gates`, `arch`, `stop`) + optional v2 keys (`enforcement`, `codemap`, `sqlGuard`, `ticketScope`, `initCommand`).
- **Logging & Audit Trail**: Hooks emit strict single-line JSON on `stdout` (`decision`, `reason`, `injectSteps`, `overwriteResult`, `{}`), writing sanitized opt-in audit events to `.scratch/hook-audit.jsonl`.
- **API Contract**: `N/A — local CLI/script contracts documented in §5 of DDR and ticket §5 tables.`
- **Persistence & Migrations**: File-based SHA-256 manifest + atomic temp+rename writes. `bin/cli.mjs` preserves user-modified files (`*.aac-new`).

| ID | Condition | Status / Code | Recovery Behavior | Source |
| :--- | :--- | :--- | :--- | :--- |
| `ERR-001` | Missing or stale `CONTEXT.md` / `CODEMAP.md` | `scan-repo --check-stale` exit `2`; `doctor` warn (or exit `1` `--strict`) | Print exact command: `node .agents/skills/index-project/scripts/scan-repo.mjs --write-codemap` | `DEC-005` |
| `ERR-002` | Malformed `harness.json` v1/v2 or forbidden key | Throw / fail-closed `force_ask` (hook) or exit `1` (`doctor`) | Report exact key + valid schema hint | `DEC-006` |
| `ERR-003` | Scope drift (`--check-scope`) or invalid `v2` ticket field | Warn (exit `0`) in `warn`, exit `1` in `strict` | List out-of-scope paths and ticket `touchpoints[]` | `DEC-007` |
| `ERR-004` | `doctor` detects broken link / manifest mismatch / failing `--run-init` | Exit `1` (or `0` if warn-only without `--strict`) | Emit actionable JSON or checklist with file:line | `DEC-008` |

## 8. Resilience, Rollout, Observability & Test Strategy

- **Failure Modes**: Bounded timeouts/buffers on all subprocesses (`initCommand` timeout `1000..60000 ms`, default `15000 ms`); atomic writes for `CODEMAP.md` and `STATE.json`/`SPRINT.md`.
- **Rollout & Rollback SOP**: Major release `7.0.0` via `bin/cli.mjs upgrade` (non-destructive). Default `warn` mode prevents sudden consumer breakage; rollback via `npm install @rafaelghif/aac-core@6.8.0` or `AAC_REF=v6.8.0`.
- **Observability**: `aac doctor --json` + optional `.scratch/hook-audit.jsonl` (sanitized metadata).
- **Public Seams & Test Matrix**: Happy path, boundary (`N-1`/`N`/`N+1` on `maxBytes`, `maxTouchpoints`, `AGENTS.md` `2500` B), symlink/traversal/prototype-pollution, `v1`/`v2` backward compatibility, `warn` vs `strict`, and eval smoke regression suite.

## 9. Traceability Matrix

| Source ID | Related IDs covered by the same check | Ticket(s) | Public Seam | Test(s) |
| :--- | :--- | :--- | :--- | :--- |
| `REQ-001` | `INV-012`, `NFR-002`, `NFR-003`, `SEC-001`, `ERR-001` | `#29` | `scan-repo.mjs`, `session-start.cjs` | `tests/aac.test.mjs` (`v7 codemap/drift`) |
| `REQ-002` | `INV-013`, `INV-014`, `SEC-002`, `ERR-002` | `#30` | `harness-config.cjs`, `.agents/harness-presets/*`, `bin/cli.mjs` | `tests/aac.test.mjs` (`v7 harness v2 & presets`) |
| `REQ-003` | `INV-015`, `NFR-001` | `#31` | `AGENTS.md` | `tests/aac.test.mjs` (`P1-6`, `v7 agents map`) |
| `REQ-004` | `INV-011`, `SEC-001` | `#32` | `.agents/skills/project-init/*` | `tests/aac.test.mjs` (`P1-6`, `P1-7`, `v7 project-init`) |
| `REQ-005` | `INV-013`, `NFR-004`, `SEC-003` | `#33` | `policy-rules.cjs`, `post-edit.cjs`, `stop-quality.cjs` | `tests/aac.test.mjs` (`v7 warn/strict sensors`) |
| `REQ-006` | `INV-013`, `ERR-003` | `#34` | `validate-board.mjs`, `state-template.json`, `ticket-template.md` | `tests/aac.test.mjs` (`v7 ticketing v2 & scope`) |
| `REQ-007` | `INV-011`, `INV-013` | `#35` | `discover`, `to-spec`, `implement`, `code-review`, `review-rubric.md`, `database-migration` | `tests/aac.test.mjs` (`P1-6`, `P1-7`, `P1-8`) |
| `REQ-008` | `INV-014`, `SEC-001`, `SEC-002`, `ERR-004` | `#36` | `bin/cli.mjs doctor` | `tests/aac.test.mjs` (`v7 aac doctor`) |
| `REQ-009` | `NFR-001`, `NFR-005`, `INV-010`, `INV-011` | `#37` | `tests/evals/*`, `package.json`, `CONTEXT.md`, `README.md`, `skill-directory.md` | `npm test && npm run eval:smoke && npm run pack:check` |
| `REQ-010` | `ERR-002`, `INV-005` | `#38` | Release manifests, `CHANGELOG.md`, `SECURITY.md`, `STATE.json` | `npm test && npm run eval:smoke && npm run pack:check`, `audit-diff.mjs`, `validate-board.mjs` |

## 10. Production Readiness Definition & Open Questions

- [x] Every `REQ`, `INV`, `NFR`, `SEC`, and `ERR` maps to a source, public seam, and verification in §9.
- [x] Existing shared modules, scripts, and exact `file:line` callers are mapped.
- [x] Zero blocking `OQ-###` remain.

| ID | Type | Statement | Impact | Owner | Resolution | Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `OQ-001` | `question` | Live LLM dogfooding on a real greenfield app after `v7.0.0` ships. | Post-sprint validation only | `AAC Maintainer` | Deferred to `v7.0.1` | `open` |
| `ASM-001` | `assumption` | Primary docs verified `2026-12-26`. | External references | `Agent` | Refresh only if platform docs change before `#38` | `assumed` |
| `ASM-002` | `assumption` | `.agents/harness-presets/` added to `bin/cli.mjs` `MANAGED_PREFIXES`. | CLI install/upgrade/uninstall | `Agent` | Implemented & tested in `#30` | `assumed` |
