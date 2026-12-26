<div align="center">

<img src="assets/banner.png" alt="Antigravity Agent Core — Project-level rules, skills, lifecycle hooks, and sprint state for Google Antigravity" width="100%" />

# Antigravity Agent Core (AAC)

Project-level rules, workflow skills, lifecycle hooks, and sprint tracking for Google Antigravity.

<p>
  <a href="CHANGELOG.md"><img src="https://img.shields.io/badge/version-6.8.0-blue.svg?style=flat-square" alt="Version 6.8.0" /></a>
  <a href="https://www.npmjs.com/package/@rafaelghif/aac-core"><img src="https://img.shields.io/badge/npm-@rafaelghif%2Faac--core-cb3837.svg?style=flat-square" alt="npm package" /></a>
  <a href="https://antigravity.google/docs"><img src="https://img.shields.io/badge/platform-Google_Antigravity-30363d.svg?style=flat-square" alt="Google Antigravity" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-30363d.svg?style=flat-square" alt="MIT License" /></a>
</p>

<p>
  <a href="#quick-start">Quick Start</a> ·
  <a href="#how-it-works">How It Works</a> ·
  <a href="#workflows">Workflows</a> ·
  <a href="#lifecycle-hooks">Hooks</a> ·
  <a href="#configuration">Configuration</a> ·
  <a href="#limitations">Limitations</a> ·
  <a href="SECURITY.md">Security</a>
</p>

</div>

---

AAC installs a structured `.agents/` directory and an `AGENTS.md` baseline into a repository so Google Antigravity works from verified project facts, explicit engineering rules, and local verification checks rather than ad-hoc prompts.

- **Single package, zero runtime dependencies:** Built on Node.js built-ins only (`>= 22`). No daemon or external service required.
- **Polyglot coverage:** Rules and checks apply across TypeScript/JS, Dart/Flutter, Python, Go, Rust, Java/Kotlin, Swift, PHP, Ruby, C#/.NET, C/C++, and Elixir.
- **Non-destructive by default:** Upgrades stage conflicting files as `*.aac-new` with backups in `.scratch/backups/`. Your `CONTEXT.md`, `.agents/memory/`, `.agents/harness.json`, and `docs/` are preserved across upgrades and uninstalls.
- **Separate agent state from project docs:** Planning records, specs, tickets, and lessons live in `.agents/memory/`, leaving `docs/` strictly for application documentation.

---

## Quick Start

**Prerequisites:** Node.js `>= 22` and Git on `PATH`.

Run from the root of the repository you open in Antigravity:

```bash
npx @rafaelghif/aac-core@6.8.0 init
```

Then inside Antigravity:

1. Run `/index-project` to populate `CONTEXT.md` from your manifests, scripts, and shared modules.
2. Run `/implement` for a clear task or bugfix, or `/discover` (paired with built-in `/grill-me`) when requirements still need decisions.

### Manage an Existing Installation

```bash
npx @rafaelghif/aac-core@6.8.0 init --target /path/to/project
npx @rafaelghif/aac-core@6.8.0 upgrade --dry-run
npx @rafaelghif/aac-core@6.8.0 upgrade
npx @rafaelghif/aac-core@6.8.0 uninstall
```

Use `--force` on `upgrade` only after reviewing `--dry-run` output if you want to overwrite locally modified managed files.

<details>
<summary><strong>GitHub Packages, Shell Installers & Optional Sidecar</strong></summary>

#### GitHub Packages

Configure your user `.npmrc` with a classic PAT (`read:packages`) in `GITHUB_TOKEN`:

```ini
@rafaelghif:registry=https://npm.pkg.github.com
//npm.pkg.github.com/:_authToken=${GITHUB_TOKEN}
```

```bash
npx --registry=https://npm.pkg.github.com @rafaelghif/aac-core@6.8.0 init
```

#### Bash / PowerShell (pinned to `v6.8.0`)

Both scripts verify Node `>= 22` and delegate every file write to `bin/cli.mjs`.

```bash
# Linux / macOS — download, inspect, then run
curl -fsSL -o install.sh https://raw.githubusercontent.com/rafaelghif/antigravity-agents-core/v6.8.0/install.sh
less install.sh
bash install.sh
```

```powershell
# Windows PowerShell — download, inspect, then run
Invoke-WebRequest -Uri https://raw.githubusercontent.com/rafaelghif/antigravity-agents-core/v6.8.0/install.ps1 -OutFile install.ps1
notepad install.ps1
powershell -NoProfile -File .\install.ps1
```

#### Optional Scheduled Sidecar (Antigravity App only)

Installs `repo-health` into `~/.gemini/config/sidecars/` and updates `~/.gemini/config/config.json` on schedule `0 9,13,17 * * 1-5`. Scheduled runs consume AI credits.

```bash
npx @rafaelghif/aac-core@6.8.0 init --with-sidecar --project-id "<your-antigravity-project-id>"
```

</details>

---

## How It Works

1. **Small always-on baseline:** `AGENTS.md` stays under `3.5 KB`. Detailed guidance lives in 8 scoped rules (`glob` or `model_decision`) and 20 workflow skills (plus 1 hidden legacy skill) so unrelated instructions stay out of context.
2. **Ground before editing:** `/index-project` records real dependency versions, scripts, config/logging seams, and shared modules in `CONTEXT.md`. Rules require searching existing helpers and UI primitives before creating new ones.
3. **Locked decisions for multi-session work:** When work spans multiple tickets, settled decisions and EARS acceptance criteria are stored with `locked: true` in `.agents/memory/sprint/STATE.json`. `validate-board.mjs --sync --check-locks` checks for silent changes against Git `HEAD`, mirrors `SPRINT.md` and ticket headers, and unblocks dependents once blockers finish.
4. **Local hooks enforce basic checks:** `SessionStart`, `PreToolUse`, `PostToolUse`, and `Stop` hooks run locally to guard destructive Git commands, redact secrets in tool output, check edited file syntax, warn on stale sprint status, and run changed-workspace verification gates before stopping.

---

## Workflows

Full skill catalog and routing guide: [docs/agents/skill-directory.md](docs/agents/skill-directory.md).

| Task | Command / Sequence |
| :--- | :--- |
| Index a new or updated repository | `/index-project` |
| Clarify ambiguous requirements | `/grill-me` → `/discover` → `/to-spec` → `/to-tickets` |
| Deliver a single ticket or focused fix | `/implement` (with `/tdd` and in-session `/code-review`) |
| Build or redesign Web / Flutter UI | `/ui-ux-design` (Design Brief, UX flow, WCAG 2.2 AA, visual critique) |
| Investigate a bug or regression | `/diagnosing-bugs` → `/tdd` → `/self-learn` |
| Verify a live web app / E2E flow | `/browsing` (or built-in `/browser`) |
| Plan a schema or structural refactor | `/database-migration` or `/safe-refactor` |
| Audit performance or diff before PR | `/perf-audit`, `/code-review`, `/pr` |
| Resume multi-session sprint work | `validate-board.mjs --brief=#<ID>` → `/implement` → `/handoff` |
| Process `.docx`, `.xlsx`, `.pptx`, `.pdf` | `/office` |

```mermaid
flowchart LR
    Idx["/index-project"] --> Disc["/grill-me + /discover"]
    Disc --> Spec["/to-spec"]
    Spec --> Tickets["/to-tickets"]
    Tickets --> Impl["/implement + /tdd"]
    Impl --> Review["/code-review"]
    Review --> Handoff["/handoff + /pr"]
```

### Alignment With Built-in Antigravity Commands

| Built-in Command | AAC Counterpart | Difference |
| :--- | :--- | :--- |
| `/grill-me` | `/discover` | `/grill-me` runs interactive questioning; `/discover` adds primary-doc research and writes `.agents/memory/discovery/<slug>.md`. |
| `/plan` | `/to-spec` | `/plan` is for one-task plans; `/to-spec` produces traceable multi-session specs (`REQ/NFR/SEC/INV/ERR`). |
| `/browser` | `/browsing` | `/browser` runs interactive visual inspection; `/browsing` runs repeatable Playwright E2E scripts. |
| `/compact` | `/handoff` | `/compact` summarizes active chat history; `/handoff` writes disk state and a Git snapshot hash. |
| `/learn` | `/self-learn` | `/learn` stores durable rules/skills; `/self-learn` maintains a bounded `<= 50`-entry tactical log in `.agents/memory/LESSONS.md`. |
| `/goal` | `/implement` + `Stop` | `/goal` keeps iterating toward completion; the `Stop` hook runs workspace verification checks and caps repeated failures. |

---

## What Gets Installed

```text
your-project/
├── AGENTS.md                   # Managed (< 3.5 KB always-on instructions)
├── CONTEXT.md                  # Project-owned (created from template, kept on upgrade/uninstall)
├── docs/                       # Project-owned (application documentation only)
├── .scratch/                   # Gitignored (hook logs, backups, retry state, local handoff)
└── .agents/
    ├── rules/                  # Managed: 8 scoped rules (glob / model_decision)
    ├── skills/                 # Managed: 20 workflow skills + 1 hidden legacy skill (/wave-execute)
    ├── agents/                 # Managed: 6 sandboxed subagents (mainAgent: false)
    ├── hooks.json              # Merged with custom user hooks; cleaned on uninstall
    ├── session-start.cjs       # SessionStart context helper
    ├── git-guard.cjs           # PreToolUse Git safety guard
    ├── policy-rules.cjs        # PreToolUse secret, mock/stub, test-tamper, and sprint rules
    ├── post-command.cjs        # PostToolUse secret redaction and output truncation
    ├── post-edit.cjs           # PostToolUse syntax check and sprint status notice
    ├── stop-quality.cjs        # Stop verification runner and retry limiter
    ├── harness-config.cjs      # Validator for optional .agents/harness.json
    ├── harness.example.json    # Example override file
    ├── bounded-file.cjs        # Symlink-safe bounded file reader
    ├── mcp_config.example.json # Optional read-only GitHub MCP template
    ├── mcp.env.example         # Placeholder env file for local integrations
    └── memory/                 # Project-owned (excluded from npm tarball & uninstall)
        ├── LESSONS.md          # Bounded tactical lessons (<= 50 entries)
        ├── adr/                # Architecture Decision Records
        ├── discovery/          # Discovery Decision Records (DEC/OQ/ASM)
        ├── domains/            # Monorepo domain indexes (hub-and-spoke mode)
        ├── specs/              # Technical specs and Mermaid diagrams
        └── sprint/             # STATE.json, SPRINT.md, PROGRESS.md, HANDOFF.md, tickets/
```

---

## Reference

### Rules (`.agents/rules/`)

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

### Bundled Skill Scripts (4 Total)

| Script | Purpose |
| :--- | :--- |
| [`scan-repo.mjs`](.agents/skills/index-project/scripts/scan-repo.mjs) | Detects root/sub-workspace manifests, layout mode, and available verification commands |
| [`validate-board.mjs`](.agents/skills/to-tickets/scripts/validate-board.mjs) | Validates `STATE.json` and `SPRINT.md`, checks locked decisions against `HEAD`, syncs status headers, and emits `--resume` / `--next` / `--brief=#<ID>` |
| [`checkpoint.mjs`](.agents/skills/handoff/scripts/checkpoint.mjs) | Computes a SHA-256 snapshot of the Git worktree (excluding ephemeral hook logs and handoff files) |
| [`audit-diff.mjs`](.agents/skills/implement/scripts/audit-diff.mjs) | Scans scoped Git-visible diffs for secrets, mocks/stubs, hardcoded localhost URLs, and test tampering |

### Optional Sandboxed Subagents (`.agents/agents/`)

All 6 subagents set `commandExecutionPolicy: sandbox` and `mainAgent: false`. Reviewer subagents exclude `write_file` and `edit_file`.

| Subagent | Tier | Role |
| :--- | :---: | :--- |
| `codebase-investigator` | `flash` | Broad stack, token, and caller mapping on large repos |
| `verification-runner` | `flash` | Condensing multi-package build/lint/test logs |
| `implementation-reviewer` | `inherit` | Tier 1 review when explicitly requested |
| `adversarial-reviewer` | `pro` | Tier 2 review (core + security/concurrency/architecture) when explicitly requested |
| `security-auditor` | `pro` | Focused AppSec audit when explicitly requested |
| `architecture-planner` | `pro` | RFC, ADR, and structural design review when explicitly requested |

---

## Lifecycle Hooks

Full threat model and trust boundaries are documented in [SECURITY.md](SECURITY.md). Hooks resolve `.agents/*.cjs` from `workspacePaths` first and run on Linux, macOS, and Windows.

| Hook (`hooks.json`) | Event | Behavior |
| :--- | :--- | :--- |
| `lifecycle-session-bootstrap` | `SessionStart` | Surfaces fresh `.scratch/handoff.md`, active sprint ticket, or unindexed `CONTEXT.md`. Quiet on clean indexed repos and subagent sessions. |
| `git-destructive-guard` | `PreToolUse` (`run_command`, `timeout: 10`) | Returns `force_ask` on protected-branch pushes, remote tag deletes, `--all`/`--mirror`, raw `--force`/`-f`, `reset --hard`/`--merge`, `clean -fd`, `branch -D`/`-df`, `restore .`, `checkout -f`/`.`, `switch --discard-changes`, `stash clear`, and wrapped shell invocations. Allows `--force-with-lease` on feature branches. |
| `production-no-mock-guard` | `PreToolUse` (`write_file\|edit_file`, `timeout: 10`) | Scans written content (including active config files) for secrets and harness config errors (`force_ask`), plus synthetic/mock stubs and test tampering (`ask`). Never echoes raw secrets. |
| `post-command-output-filter` | `PostToolUse` (`run_command`) | Redacts secrets before output reaches context or `.scratch/last-cmd.log` (`<= 512 KB`, `0600`). Passes valid JSON (`<= 64 KB`), small outputs, and read-only commands (`ls`, `dir`, `find`, `tree`, `wc`, `stat`, `curl`, `jq`, `agy`, `rg`, `cat`, `head`, `tail`, and read-only `git` subcommands `<= 16 KB`) through without inflating size. |
| `post-edit-backpressure` | `PostToolUse` (`write_file\|edit_file`) | Keeps the edit confirmation and appends fast syntax checks (`<= 3s`) for `.json`, `.js/.mjs/.cjs`, `.py`, `.go`, `.sh` (plus custom `.agents/harness.json` rules) as well as sprint-status reminders when code changes without an active ticket. |
| `quality-gate-stop-sensor` | `Stop` | Runs changed-workspace verification gates under one shared deadline (concurrency 2) plus optional `arch` gates. Limits repeated identical failures via `AAC_STOP_MAX_RETRIES` (default `3`). |

---

## Configuration

AAC works without a config file. To override syntax checks, gates, exemptions, or stop behavior, copy [`.agents/harness.example.json`](.agents/harness.example.json) to `.agents/harness.json` (project-owned, excluded from npm tarballs and upgrades):

```json
{
  "version": 1,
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
  "stop": {
    "maxRetries": 3,
    "verifyMarkdown": false
  }
}
```

### Environment Variables

| Variable | Default | Purpose |
| :--- | :---: | :--- |
| `AAC_GIT_GUARD_MODE` | `strict` | Set `legacy` to guard protected-branch pushes only |
| `AAC_STOP_TEST_TIMEOUT_MS` | `60000` | Shared `Stop` deadline in ms (`5000..110000`) |
| `AAC_STOP_MAX_RETRIES` | `3` | Retry limit for repeated `Stop` failures (`1..10`) |
| `AAC_STOP_RUN_TYPECHECK` / `AAC_STOP_RUN_LINT` | `1` | Set `0` to skip `typecheck` or `lint` in `Stop` |
| `AAC_STOP_RUN_BUILD` | `0` | Set `1` to include `scripts.build` in `Stop` |
| `AAC_STOP_NO_CACHE` / `AAC_STOP_CACHE_CROSS_SESSION` | `0` | Bypass or share `Stop` fingerprint cache |
| `AAC_CMD_COMPRESS_MIN_BYTES` / `MIN_LINES` | `4096` / `80` | `post-command.cjs` compression thresholds |
| `AAC_CMD_JSON_PASSTHROUGH_MAX_BYTES` | `65536` | Max valid JSON size passed through uncompressed (`1024..262144`) |
| `AAC_CMD_COMPRESS_DISABLE` | `0` | Set `1` to disable compression (redaction remains active) |
| `AAC_SCRATCH_HANDOFF_MAX_AGE_DAYS` | `14` | Ignore stale `.scratch/handoff.md` (`0` disables) |
| `AAC_HOOK_AUDIT_LOG` | `0` | Set `1` to append sanitized hook metadata to `.scratch/hook-audit.jsonl` |
| `AAC_PERSONA` | default | Set `neutral` for concise, clinical prose guidance |

---

## Limitations

- **Node.js `>= 22` required:** All CLI operations and lifecycle hooks execute via Node.js.
- **Guardrails, not a security boundary:** Hooks complement Antigravity's native Terminal Sandbox (`Deny > Ask > Allow`) and CI; they do not replace OS isolation, branch protection, or code review.
- **Host-level fail-open behavior:** On malformed/missing inputs, AAC's `PreToolUse` scripts emit `force_ask` JSON with exit `0`. However, if the Antigravity host itself crashes or times out a user/workspace hook, the host fails open (only org-required hooks fail closed).
- **Manifest-based auto-checks:** The `Stop` gate only runs checks it can discover from project manifests or explicit `.agents/harness.json` rules. Repositories with non-standard build tooling need explicit `gates` configured.
- **No global skill management:** AAC never writes to or cleans up `~/.agents/skills/`. If unrelated global skills consume context budget, manage them manually.

### Troubleshooting

- **Workspace hooks, MCP servers, or agents are skipped:** Check **Workspace Trust** in Antigravity (`v2.43.0+`). Untrusted repositories open in Restricted Mode and skip workspace customizations until trusted.

---

## Verification & Releasing

CI runs on **Node.js 22** (Linux, macOS, Windows) and **Node.js 24** (Linux):

```bash
npm test            # CLI, hooks, frontmatter, budget, scripts, links, regressions
npm run pack:check  # Dry-run tarball check (excludes .agents/memory/ and .agents/harness.json)
```

To publish a release, create a GitHub Release tagged `v6.8.0` matching `package.json` `6.8.0`. The [publish workflow](.github/workflows/publish-package.yml) publishes `@rafaelghif/aac-core@6.8.0` to npm (Trusted Publishing or `NPM_TOKEN`) and GitHub Packages (`GH_PAT` or `github.token`).

---

## Contributing

Bug reports, hook edge-case tests, doc fixes, and focused rule or skill improvements are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md) for local checks (`npm test`, `npm run pack:check`) and repository constraints — external PRs do not need to update internal sprint files in `.agents/memory/sprint/`.

---

## Acknowledgements & License

- **[Matt Pocock](https://github.com/mattpocock)** (`mattpocock/skills`) — interview-first discovery and vertical-slice planning.
- **John Ousterhout** (*A Philosophy of Software Design*) — deep modules and narrow I/O seams.
- **Michael Feathers** (*Working Effectively with Legacy Code*) — public boundary seams and characterization testing.

MIT License — see [LICENSE](LICENSE). Further reading: [Platform Guide](docs/agents/antigravity-platform.md) · [Skill Directory](docs/agents/skill-directory.md) · [Changelog](CHANGELOG.md) · [Security Policy](SECURITY.md).
