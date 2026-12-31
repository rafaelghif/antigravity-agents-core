<div align="center">

<img src="assets/banner.png" alt="Antigravity Agent Core — Rules, skills, AGENTS.md, and lifecycle guardrails for Google Antigravity" width="100%" />

# Antigravity Agent Core (AAC)

Rules, skills, AGENTS.md, and lifecycle guardrails for Google Antigravity — stop AI hallucinations, prevent destructive Git, and enforce tests.

<p>
  <a href="CHANGELOG.md"><img src="https://img.shields.io/badge/version-7.2.0-blue.svg?style=flat-square" alt="Version 7.2.0" /></a>
  <a href="https://www.npmjs.com/package/@rafaelghif/aac-core"><img src="https://img.shields.io/npm/v/@rafaelghif/aac-core?style=flat-square&amp;color=cb3837" alt="npm version" /></a>
  <a href="https://www.npmjs.com/package/@rafaelghif/aac-core"><img src="https://img.shields.io/npm/dm/@rafaelghif/aac-core?style=flat-square&amp;color=cb3837" alt="npm monthly downloads" /></a>
  <a href="https://github.com/rafaelghif/antigravity-agents-core/stargazers"><img src="https://img.shields.io/github/stars/rafaelghif/antigravity-agents-core?style=flat-square" alt="GitHub stars" /></a>
  <a href="https://github.com/rafaelghif/antigravity-agents-core/actions/workflows/verify.yml"><img src="https://img.shields.io/github/actions/workflow/status/rafaelghif/antigravity-agents-core/verify.yml?branch=main&amp;style=flat-square" alt="CI status" /></a>
  <a href="https://nodejs.org"><img src="https://img.shields.io/node/v/@rafaelghif/aac-core?style=flat-square&amp;color=339933" alt="Supported Node.js version" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-30363d.svg?style=flat-square" alt="MIT License" /></a>
</p>

<p>
  <a href="#quick-start">Quick Start</a> ·
  <a href="#before-vs-after">Before vs After</a> ·
  <a href="#workflows">Workflows</a> ·
  <a href="#cli-reference">CLI</a> ·
  <a href="#lifecycle-hooks">Hooks</a> ·
  <a href="#configuration">Configuration</a> ·
  <a href="docs/agents/skill-directory.md">Skill Directory</a> ·
  <a href="SECURITY.md">Security</a>
</p>

</div>

---

**Google Antigravity agents lose context, guess APIs, and skip verification when a repo has no structure.** AAC installs a zero-dependency `.agents/` engineering harness and a `< 2.5 KB` `AGENTS.md` routing map into any project so the agent indexes real files before editing, follows spec-driven workflows, blocks dangerous Git or secret leaks in real time, and runs your test suite before stopping.

- **One-command setup, zero runtime dependencies:** Node.js built-ins only (`>= 22`). No background daemon, database, or cloud account required.
- **Polyglot support out of the box:** Rules, syntax checks, and `Stop` verification gates cover TypeScript/JS, Dart/Flutter, Python, Go, Rust, Java/Kotlin, Swift, PHP, Ruby, C#/.NET, C/C++, and Elixir.
- **Non-destructive & upgrade-safe:** Keeps your `CONTEXT.md`, `.agents/memory/`, `.agents/harness.json`, and `docs/` intact across upgrades and uninstalls.

---

## What's new in 7.2.0

- Resume from a scoped brief and retrieve past decisions or fixes by source, with short and redacted failure diagnostics.
- Upgrade older AAC installs with preflight checks that preserve customized hooks.
- Verify committed PR diffs and sprint locks, and check CODEMAP drift with bounded work.

See the [changelog](CHANGELOG.md#720---2026-12-31) for details.

### Recover a past decision

Start with the current ticket's brief, its recent progress, and the matching repository decision or lesson. If the repository has no answer and your team already uses [TokenTelemetry Recall](https://tokentelemetry.com/docs/features/recall/), filter to the current project and relevant agents, then search for the quoted decision ID or failing check. Open the cited source and verify it against the current files and Git base. Use an already-authorized read-only Recall tool only with non-sensitive identifiers. TokenTelemetry's optional Ask, embeddings, and indexing are configured separately and follow your team's data policy.

## Quick Start

**Prerequisites:** Node.js `>= 22` and Git on `PATH`. Run from the root of any repository you open in Antigravity:

```bash
npx @rafaelghif/aac-core@7.2.0 init
```

Then run one of these slash commands inside Antigravity:

1. **`/index-project`** — Indexes real dependencies, scripts, and shared modules into `CONTEXT.md` and generates `.agents/memory/CODEMAP.md` with deterministic drift hashes.
2. **`/project-init`** *(greenfield apps)* — Scaffolds non-destructive `docs/` starters (`PRD.md`, `ARCHITECTURE.md`, `SCHEMA.md`, `openapi.yaml`).
3. **`/implement`** *(focused task/bugfix)* or **`/discover`** *(new feature)* — Drives grounded implementation with `/tdd`, `/code-review`, and automatic local verification.

### What Happens in Practice

```text
# 1. PreToolUse guard intercepts destructive Git commands before execution
$ git push origin main --force
→ { "decision": "force_ask", "reason": "Protected branch force-push blocked by git-destructive-guard." }

# 2. Pre-flight repo & sprint health check in 1 command
$ npx @rafaelghif/aac-core@7.2.0 doctor --target . --strict
PASS [manifest-integrity] All managed files match .agents/.aac-manifest.json
PASS [codemap-freshness]  FRESH: .agents/memory/CODEMAP.md
PASS [harness-config]     .agents/harness.json v2 is valid.
PASS [markdown-links]     Scanned 74 markdown file(s) with zero broken links.
```

### Manage an Existing Installation

```bash
npx @rafaelghif/aac-core@7.2.0 init --target /path/to/project
npx @rafaelghif/aac-core@7.2.0 upgrade --dry-run
npx @rafaelghif/aac-core@7.2.0 upgrade
npx @rafaelghif/aac-core@7.2.0 doctor --target /path/to/project --strict
npx @rafaelghif/aac-core@7.2.0 uninstall
```

`init` and `upgrade` validate the install plan before changing managed files. If preflight rejects malformed hooks or a conflicting destination, correct the reported input and retry. A diagnostic backup may be saved for malformed configuration.

Upgrade migrates recognized AAC hooks and keeps their enabled flags and timeouts. It stages conflicting hook edits in `.agents/hooks.json.aac-new` for review. Uninstall checks the hook configuration before removing managed runtime files. If a process is interrupted and leaves a lock, the next install reports the lock path. Confirm the interrupted process has ended before removing it.

`doctor` is read-only and checks the installed hook groups and entry point, manifest integrity, `CONTEXT.md`, `CODEMAP.md` freshness, `.agents/harness.json`, markdown links under `docs/` and `.agents/memory/`, and `initCommand` readiness. Add `--json` for machine-readable output. Use `--force` on `upgrade` after reviewing `--dry-run` output if you want to overwrite locally modified managed files.

<details>
<summary><strong>Alternative Installs: GitHub Packages, Shell Scripts (Bash / PowerShell), &amp; Optional Sidecar</strong></summary>

#### GitHub Packages

Configure your user `.npmrc` with a classic PAT (`read:packages`) in `GITHUB_TOKEN`:

```ini
@rafaelghif:registry=https://npm.pkg.github.com
//npm.pkg.github.com/:_authToken=${GITHUB_TOKEN}
```

```bash
npx --registry=https://npm.pkg.github.com @rafaelghif/aac-core@7.2.0 init
```

#### Bash / PowerShell (pinned to `v7.2.0`)

Both scripts verify Node `>= 22` and delegate every file write to `bin/cli.mjs`.

```bash
# Linux / macOS — download, inspect, then run
curl -fsSL -o install.sh https://raw.githubusercontent.com/rafaelghif/antigravity-agents-core/v7.2.0/install.sh
less install.sh
bash install.sh
```

```powershell
# Windows PowerShell — download, inspect, then run
Invoke-WebRequest -Uri https://raw.githubusercontent.com/rafaelghif/antigravity-agents-core/v7.2.0/install.ps1 -OutFile install.ps1
notepad install.ps1
powershell -NoProfile -File .\install.ps1
```

#### Optional Scheduled Sidecar (Antigravity App only)

Installs `repo-health` into `~/.gemini/config/sidecars/` and updates `~/.gemini/config/config.json` on schedule `0 9,13,17 * * 1-5`. Scheduled runs consume AI credits.

```bash
npx @rafaelghif/aac-core@7.2.0 init --with-sidecar --project-id "<your-antigravity-project-id>"
```

</details>

---

## Before vs After

| Problem in Raw AI Coding | With AAC Installed |
| :--- | :--- |
| Agent invents dependencies, routes, or test commands | **`/index-project` + `CODEMAP.md`** grounds edits in verified manifests and flags stale indexes automatically |
| Giant system prompts waste context every turn | **Slim `< 2.5 KB` `AGENTS.md`** + 8 progressive `glob`/`model_decision` rules + 21 workflow skills load only when needed |
| Agent runs `git reset --hard` or leaks secrets to logs | **`PreToolUse` & `PostToolUse` hooks** block destructive Git (`force_ask`), detect mock/secret stubs, and redact command output |
| Decisions drift across long multi-session sprints | **Locked `STATE.json` + `--check-scope`** tracks EARS criteria, dependencies, and ticket touchpoints across sessions |
| Agent stops while tests, lint, or typecheck are broken | **`Stop` quality gate** runs changed-workspace checks under a shared deadline and caps doom-loop retries (`maxRetries: 3`) |

---

## Workflows

Full skill catalog and routing guide: [docs/agents/skill-directory.md](docs/agents/skill-directory.md).

```mermaid
flowchart LR
    Idx["/index-project"] --> Disc["/grill-me + /discover"]
    Disc --> Spec["/to-spec"]
    Spec --> Tickets["/to-tickets"]
    Tickets --> Impl["/implement + /tdd"]
    Impl --> Review["/code-review"]
    Review --> Handoff["/handoff + /pr"]
```

| Task | Command / Sequence |
| :--- | :--- |
| Scaffold a new greenfield app (`docs/`) | `/project-init` → `/discover` → `/to-spec` → `/to-tickets` |
| Index a new or updated repository | `/index-project` (`scan-repo.mjs --write-codemap`) |
| Clarify ambiguous requirements | `/grill-me` → `/discover` → `/to-spec` → `/to-tickets` |
| Deliver a single ticket or focused fix | `/implement` (with `/tdd` and in-session `/code-review`) |
| Build or redesign Web / Flutter UI | `/ui-ux-design` (Design Brief, UX flow, WCAG 2.2 AA, visual critique) |
| Investigate a bug or regression | `/diagnosing-bugs` → `/tdd` → `/self-learn` |
| Verify a live web app / E2E flow | `/browsing` (or built-in `/browser`) |
| Plan a schema or structural refactor | `/database-migration` or `/safe-refactor` |
| Audit performance or diff before PR | `/perf-audit`, `/code-review`, `/pr` |
| Resume multi-session sprint work | `validate-board.mjs --brief=#<ID>` → `/implement` → `/handoff` |
| Process `.docx`, `.xlsx`, `.pptx`, `.pdf` | `/office` |

<details>
<summary><strong>How AAC Extends Built-in Antigravity Commands</strong></summary>

| Built-in Command | AAC Counterpart | Difference |
| :--- | :--- | :--- |
| `/grill-me` | `/discover` | `/grill-me` runs interactive questioning; `/discover` adds primary-doc research and writes `.agents/memory/discovery/<slug>.md`. |
| `/plan` | `/to-spec` | `/plan` is for one-task plans; `/to-spec` produces traceable multi-session specs (`REQ/NFR/SEC/INV/ERR`). |
| `/browser` | `/browsing` | `/browser` runs interactive visual inspection; `/browsing` runs repeatable Playwright E2E scripts. |
| `/compact` | `/handoff` | `/compact` summarizes active chat history; `/handoff` writes disk state and a Git snapshot hash. |
| `/learn` | `/self-learn` | `/learn` stores durable rules/skills; `/self-learn` maintains a bounded `<= 50`-entry tactical log in `.agents/memory/LESSONS.md`. |
| `/goal` | `/implement` + `Stop` | `/goal` keeps iterating toward completion; the `Stop` hook runs workspace verification checks and caps repeated failures. |

</details>

---

## What Gets Installed

```text
your-project/
├── AGENTS.md                   # Managed (< 2.5 KB always-on routing map)
├── CONTEXT.md                  # Project-owned (created from template, kept on upgrade/uninstall)
├── docs/                       # Project-owned (application documentation only)
├── .scratch/                   # Gitignored (hook logs, backups, retry state, local handoff)
└── .agents/
    ├── rules/                  # Managed: 8 scoped rules (glob / model_decision)
    ├── skills/                 # Managed: 21 workflow skills + 1 hidden legacy skill (/wave-execute)
    ├── agents/                 # Managed: 6 sandboxed subagents (mainAgent: false)
    ├── harness-presets/        # Managed: 6 v2 stack presets (node-ts, flutter, go, python-fastapi, rust, jvm)
    ├── hooks.json              # Native groups, merged with workspace customizations
    ├── run-hook.cjs            # Bounded dispatcher launched relative to hooks.json
    ├── session-start.cjs       # SessionStart context & CODEMAP drift helper
    ├── git-guard.cjs           # PreToolUse Git safety guard
    ├── policy-rules.cjs        # PreToolUse secret, mock/stub, SQL, console/URL, test-tamper, and sprint rules
    ├── post-command.cjs        # PostToolUse secret redaction and output truncation
    ├── post-edit.cjs           # PostToolUse syntax check, sensor hints, and drift/sprint notices
    ├── stop-quality.cjs        # Stop verification runner, remediation hints, and retry limiter
    ├── harness-config.cjs      # Validator for optional .agents/harness.json (version 1 or 2)
    ├── harness.example.json    # Example v2 override file
    ├── bounded-file.cjs        # Symlink-safe bounded file reader
    ├── hook-context.cjs        # Workspace selection for tool events
    ├── sprint-state.cjs        # Board format and lock comparison
    ├── codemap-hash.cjs        # Manifest and schema fingerprints
    ├── mcp_config.example.json # Optional read-only GitHub MCP template
    ├── mcp.env.example         # Placeholder env file for local integrations
    └── memory/                 # Project-owned (excluded from npm tarball & uninstall)
        ├── CODEMAP.md          # Generated zero-LLM codebase index & drift hashes
        ├── LESSONS.md          # Bounded tactical lessons (<= 50 entries)
        ├── adr/                # Architecture Decision Records
        ├── discovery/          # Discovery Decision Records (DEC/OQ/ASM)
        ├── domains/            # Monorepo domain indexes (hub-and-spoke mode)
        ├── specs/              # Technical specs and Mermaid diagrams
        └── sprint/             # STATE.json, SPRINT.md, PROGRESS.md, HANDOFF.md, tickets/
```

---

## Reference & Configuration

### Lifecycle Hooks

Antigravity launches `node ./run-hook.cjs` from the directory containing its `hooks.json`. The runner loads handlers from that installation and uses event workspace paths for project checks. [Threat model and trust boundaries](SECURITY.md)

| Hook (`hooks.json`) | Event | Behavior |
| :--- | :--- | :--- |
| `lifecycle-session-bootstrap` | `SessionStart` | Prioritizes active sprint state, then checks for a fresh scratch handoff or an unindexed `CONTEXT.md`. Quiet on clean indexed repos and subagent sessions. |
| `git-destructive-guard` | `PreToolUse` (`run_command`, `timeout: 10`) | Returns `force_ask` on protected-branch pushes, remote tag deletes, `--all`/`--mirror`, raw `--force`/`-f`, `reset --hard`/`--merge`, `clean -fd`, `branch -D`/`-df`, `restore .`, `checkout -f`/`.`, `switch --discard-changes`, `stash clear`, and wrapped shell invocations. Allows `--force-with-lease` on feature branches. |
| `production-no-mock-guard` | `PreToolUse` (`write_file\|edit_file`, `timeout: 10`) | Scans written content (including active config files) for secrets and harness config errors (`force_ask`), plus synthetic/mock stubs and test tampering (`ask`). Never echoes raw secrets. |
| `post-command-output-filter` | `PostToolUse` (`run_command`) | Redacts secrets before output reaches context or `.scratch/last-cmd.log` (`<= 512 KB`, `0600`). Passes valid JSON (`<= 64 KB`), small outputs, and read-only commands (`ls`, `dir`, `find`, `tree`, `wc`, `stat`, `curl`, `jq`, `agy`, `rg`, `cat`, `head`, `tail`, and read-only `git` subcommands `<= 16 KB`) through without inflating size. |
| `post-edit-backpressure` | `PostToolUse` (`write_file\|edit_file`) | Keeps the edit confirmation and appends fast syntax checks (`<= 3s`) for `.json`, `.js/.mjs/.cjs`, `.py`, `.go`, `.sh` (plus custom `.agents/harness.json` rules) as well as sprint-status reminders when code changes without an active ticket. |
| `quality-gate-stop-sensor` | `Stop` | Runs changed-workspace verification gates under one shared deadline (concurrency 2) plus optional `arch` gates. Limits repeated identical failures via `AAC_STOP_MAX_RETRIES` (default `3`). |

AAC detects `.csproj`, `.sln`, and `.slnx` workspaces. When formats coexist, Stop keeps existing manifest-specific gate overrides. If .NET SDK discovery is ambiguous, configure an explicit test command in `.agents/harness.json`.

### CLI Reference

Both `aac` and `aac-core` binaries point to `bin/cli.mjs` (Node.js `>= 22`):

| Command | Flags | Behavior |
| :--- | :--- | :--- |
| `init` | `[--target <dir>] [--force] [--dry-run] [--with-sidecar --project-id <id>]` | Installs managed `.agents/` files, `AGENTS.md`, `.scratch/.gitkeep`, `.gitignore` block, and clean `CONTEXT.md` template. |
| `upgrade` | `[--target <dir>] [--force] [--dry-run] [--with-sidecar --project-id <id>]` | Updates unmodified managed files, prunes removed upstream files, and stages local conflicts as `*.aac-new` with `.scratch/backups/`. |
| `doctor` | `[--target <dir>] [--strict] [--json] [--run-init]` | Read-only check for manifest integrity (`warn` on local edits, `fail` on missing/corrupt/escapes), `CONTEXT.md`, `CODEMAP.md` freshness, `.agents/harness.json`, markdown links, and `initCommand` (skipped unless `--run-init`). |
| `uninstall` | `[--target <dir>] [--force] [--dry-run]` | Removes verified AAC-managed files and AAC hook entries while preserving `CONTEXT.md`, `.agents/memory/`, and user edits. |
| `--version` | `-v` | Prints the installed AAC version (`7.2.0`). |

| Script | Purpose |
| :--- | :--- |
| [`scan-repo.mjs`](.agents/skills/index-project/scripts/scan-repo.mjs) | Detects root/sub-workspace manifests, layout mode, and commands; generates bounded `.agents/memory/CODEMAP.md` (`--codemap`, `--write-codemap`, `--check-stale`) |
| [`validate-board.mjs`](.agents/skills/to-tickets/scripts/validate-board.mjs) | Validates `STATE.json` (v1 or v2) and `SPRINT.md`, checks locked decisions against `HEAD`, syncs status headers, checks scope drift (`--check-scope`), and emits `--resume` / `--next` / `--brief=#<ID>` |
| [`checkpoint.mjs`](.agents/skills/handoff/scripts/checkpoint.mjs) | Computes a SHA-256 snapshot of the Git worktree (excluding ephemeral hook logs and handoff files) |
| [`audit-diff.mjs`](.agents/skills/implement/scripts/audit-diff.mjs) | Scans scoped Git-visible diffs for secrets, mocks/stubs, hardcoded localhost URLs, and test tampering |

Use `audit-diff.mjs --base <ref> --head <ref>` to audit committed changes and locked sprint decisions against the merge base. Use `validate-board.mjs <STATE.json> --check-locks --base=<ref>` for local board validation against a chosen commit.

<details>
<summary><strong>Scoped Rules (8) &amp; Optional Sandboxed Subagents (6)</strong></summary>

#### Rules (`.agents/rules/`)

| Rule | Trigger | Scope |
| :--- | :--- | :--- |
| [`ui-and-dry.md`](.agents/rules/ui-and-dry.md) | `glob` | `*.tsx`, `*.jsx`, `*.vue`, `*.svelte`, `*.astro`, `*.html`, `*.css`, `*.scss`, `*.dart`, `**/components/**`, `**/widgets/**`, `**/screens/**`, `**/pages/**`, `**/ui/**`, `app/**`, `**/app/**`, `tailwind.config.*`, `**/tailwind.config.*`, `theme.*`, `**/theme.*` |
| [`coding-standards.md`](.agents/rules/coding-standards.md) | `glob` | `*.ts`, `*.tsx`, `*.js`, `*.jsx`, `*.mjs`, `*.cjs`, `*.dart`, `*.py`, `*.go`, `*.rs`, `*.java`, `*.kt`, `*.kts`, `*.swift`, `*.rb`, `*.php`, `*.cs`, `*.c`, `*.cpp`, `*.ex`, `*.exs` |
| [`database-migrations.md`](.agents/rules/database-migrations.md) | `glob` | `*.sql`, `**/migrations/**`, `**/migrate/**`, `**/prisma/**`, `**/drizzle/**`, `**/alembic/**`, `**/db/migrations/**` |
| [`testing.md`](.agents/rules/testing.md) | `glob` | `*.test.*`, `*.spec.*`, `*_test.{dart,go,py}`, `test_*.py`, `*Test.{kt,java}`, `*Tests.swift`, `**/test(s)/**`, `**/__tests__/**`, `**/integration_test/**`, `**/fixtures/**`, `**/mocks/**` |
| [`security-and-auth.md`](.agents/rules/security-and-auth.md) | `model_decision` | Auth/RBAC, tenancy, secrets, boundary parsing, concurrency, SSRF, path traversal |
| [`architecture-and-flow.md`](.agents/rules/architecture-and-flow.md) | `model_decision` | Module boundaries, external I/O seams, timeouts/retries, caller blast radius |
| [`git-and-context.md`](.agents/rules/git-and-context.md) | `model_decision` | Commits, branches, `CONTEXT.md`, `docs/` vs `.agents/memory/`, specs, handoffs |
| [`release-audit.md`](.agents/rules/release-audit.md) | `model_decision` | Pre-release, supply-chain, and CVE/SBOM checks (works in CLI, IDE, and App) |

#### Optional Sandboxed Subagents (`.agents/agents/`)

All 6 subagents set `commandExecutionPolicy: sandbox` and `mainAgent: false`. Reviewer subagents exclude `write_file` and `edit_file`.

| Subagent | Tier | Role |
| :--- | :---: | :--- |
| `codebase-investigator` | `flash` | Broad stack, token, and caller mapping on large repos |
| `verification-runner` | `flash` | Condensing multi-package build/lint/test logs |
| `implementation-reviewer` | `inherit` | Tier 1 review when explicitly requested |
| `adversarial-reviewer` | `pro` | Tier 2 review (core + security/concurrency/architecture) when explicitly requested |
| `security-auditor` | `pro` | Focused AppSec audit when explicitly requested |
| `architecture-planner` | `pro` | RFC, ADR, and structural design review when explicitly requested |

</details>

### Configuration

AAC works without a config file and accepts both `version: 1` (backward-compatible) and `version: 2`. Copy [`.agents/harness.example.json`](.agents/harness.example.json) or one of the 6 stack presets under `.agents/harness-presets/` (`node-ts`, `flutter`, `go`, `python-fastapi`, `rust`, `jvm`) to `.agents/harness.json` (project-owned, excluded from npm tarballs and upgrades):

```json
{
  "version": 2,
  "exemptFiles": ["fixtures/synthetic-secrets.js"],
  "syntax": {
    ".proto": ["buf", "format", "--exit-code", "{file}"]
  },
  "gates": {
    "package.json": [
      { "gate": "typecheck", "command": ["npm", "run", "typecheck"] },
      { "gate": "test", "command": ["npm", "test"] }
    ]
  },
  "arch": [],
  "stop": { "maxRetries": 3, "verifyMarkdown": false },
  "enforcement": {
    "staleIndex": "warn",
    "scopeDrift": "warn",
    "sqlGuard": "warn",
    "prodConsole": "warn",
    "localhostUrl": "warn"
  },
  "codemap": { "maxBytes": 18000, "legacyPaths": [], "excludeGlobs": [] },
  "sqlGuard": { "allowDestructive": false },
  "ticketScope": { "maxTouchpoints": 8 },
  "initCommand": null
}
```

<details>
<summary><strong>Environment Variables &amp; Troubleshooting</strong></summary>

#### Environment Variables

| Variable | Default | Purpose |
| :--- | :---: | :--- |
| `AAC_GIT_GUARD_MODE` | `strict` | Set `legacy` to guard protected-branch pushes only |
| `AAC_STOP_TEST_TIMEOUT_MS` | `60000` | Shared `Stop` deadline in ms (`5000..110000`) |
| `AAC_STOP_MAX_RETRIES` | `3` | Retry limit for repeated `Stop` failures (`1..10`) |
| `AAC_STOP_RUN_TYPECHECK` / `AAC_STOP_RUN_LINT` | `1` | Set `0` to skip `typecheck` or `lint` in `Stop` |
| `AAC_STOP_RUN_BUILD` | `0` | Set `1` to include `scripts.build` in `Stop` |
| `AAC_STOP_CACHE` / `AAC_STOP_CACHE_CROSS_SESSION` | `0` | Opt in to Git fingerprint reuse in one conversation or across conversations. Use only with gates whose external and ignored inputs stay stable. |
| `AAC_STOP_NO_CACHE` | `0` | Force a fresh check even when a cache option is enabled. |
| `AAC_CMD_COMPRESS_MIN_BYTES` / `MIN_LINES` | `4096` / `80` | `post-command.cjs` compression thresholds |
| `AAC_CMD_JSON_PASSTHROUGH_MAX_BYTES` | `65536` | Max valid JSON size passed through uncompressed (`1024..262144`) |
| `AAC_CMD_COMPRESS_DISABLE` | `0` | Set `1` to disable compression (redaction remains active) |
| `AAC_SCRATCH_HANDOFF_MAX_AGE_DAYS` | `14` | Ignore stale `.scratch/handoff.md` (`0` disables) |
| `AAC_HOOK_AUDIT_LOG` | `0` | Set `1` to append sanitized hook metadata to `.scratch/hook-audit.jsonl` |
| `AAC_PERSONA` | default | Set `neutral` for concise, clinical prose guidance |

#### Limitations & Troubleshooting

- **Node.js `>= 22` required:** All CLI operations and lifecycle hooks execute via Node.js.
- **Guardrails, not a security boundary:** Hooks complement Antigravity's native Terminal Sandbox (`Deny > Ask > Allow`) and CI; they do not replace OS isolation, branch protection, or code review.
- **Host-level fail-open behavior:** For malformed or oversized JSON and unavailable guard modules, AAC's `PreToolUse` wrappers emit one `deny` decision with exit `0`. Valid policy decisions pass through unchanged. However, if the Antigravity host itself crashes or times out a user/workspace hook, the host fails open (only org-required hooks fail closed).
- **Manifest-based auto-checks:** The `Stop` gate only runs checks it can discover from project manifests or explicit `.agents/harness.json` rules. Repositories with non-standard build tooling need explicit `gates` configured.
- **No global skill management:** AAC never writes to or cleans up `~/.agents/skills/`. If unrelated global skills consume context budget, manage them manually.
- **Workspace hooks, MCP servers, or agents are skipped:** Check **Workspace Trust** in Antigravity (`v2.43.0+`). Untrusted repositories open in Restricted Mode and skip workspace customizations until trusted.
- **`doctor` reports `warn` on a customized managed file:** Expected behavior — `upgrade` preserves your edits and stages upstream updates as `*.aac-new`. Review and merge the `.aac-new` file, or run `upgrade --force` to reset it.
- **`initCommand` fails or prints credentials:** `doctor` never runs `initCommand` without `--run-init`, scrubs sensitive credential env vars before execution, and redacts known token/URI patterns in diagnostics.

</details>

---

## Verification & Releasing

CI checks Node.js 26 on Linux, Intel macOS and Windows, Node.js 24 on Linux, and Node.js 22 on Linux and Windows. Run these commands from an AAC source checkout with Git and `tar` on `PATH`.

```bash
npm run check:syntax  # Check tracked CJS and MJS files
npm test              # Discover tests/**/*.test.mjs and reject skips, TODOs and empty runs
npm run eval:smoke    # Run five offline harness scenarios
npm run pack:check    # Verify the offline tarball and exercise its install, hooks, upgrade and uninstall
```

To evaluate agent output, use the [paired review protocol](docs/agents/output-evaluation.md). Smoke tests alone cannot establish improvements in coding, UI quality or session recovery.

Follow [Semantic Versioning](https://semver.org/spec/v2.0.0.html) for the public interface. Increment MAJOR for incompatible changes, MINOR for compatible features and PATCH for compatible fixes. Keep the package version, CLI, installer references and documentation in sync. Move release notes from `Unreleased` to a dated entry before tagging the matching commit.

To publish a release, tag `v7.2.0` matching `package.json` `7.2.0`, create the GitHub Release, and publish the verified packed tarball (`npm pack`) to npm (`https://registry.npmjs.org`) and GitHub Packages (`https://npm.pkg.github.com`) with short-lived scoped tokens (revoked after publish). CI ([`verify.yml`](.github/workflows/verify.yml)) runs verification checks only and requires zero repository secrets.

---

## Contributing

Bug reports, hook edge-case tests, doc fixes, and focused rule or skill improvements are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md) for local checks (`npm run check:syntax`, `npm test`, `npm run eval:smoke`, `npm run pack:check`) and repository constraints — external PRs do not need to update internal sprint files in `.agents/memory/sprint/`. Please follow our [Code of Conduct](CODE_OF_CONDUCT.md).

---

## Acknowledgements, License & Disclaimer

- **[Matt Pocock](https://github.com/mattpocock)** (`mattpocock/skills`) — interview-first discovery and vertical-slice planning.
- **John Ousterhout** (*A Philosophy of Software Design*) — deep modules and narrow I/O seams.
- **Michael Feathers** (*Working Effectively with Legacy Code*) — public boundary seams and characterization testing.

Licensed under the [MIT License](LICENSE) (Copyright (c) 2026 Muhammad Rafael Ghifari).

> **Disclaimer:** This software is provided **"AS IS"**, without warranty of any kind, express or implied, including but not limited to the warranties of merchantability, fitness for a particular purpose, and noninfringement. In no event shall the authors or copyright holders be liable for any claim, damages, or other liability arising from the use of this software.

Further reading: [Platform Guide](docs/agents/antigravity-platform.md) · [Skill Directory](docs/agents/skill-directory.md) · [Changelog](CHANGELOG.md) · [Security Policy](SECURITY.md) · [Code of Conduct](CODE_OF_CONDUCT.md).
