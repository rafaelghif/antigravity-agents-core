<div align="center">

<img src="assets/banner.png" alt="Antigravity Agent Core Banner" width="100%" />

# Antigravity Agent Core (AAC)

**A project-level engineering workflow for Google Antigravity, from the first requirement to a verified handoff.**

<p align="center">
  <a href="CHANGELOG.md"><img src="https://img.shields.io/badge/version-6.6.2-blue.svg?style=flat-square" alt="Version 6.6.2" /></a>
  <a href="https://antigravity.google/docs"><img src="https://img.shields.io/badge/platform-Google_Antigravity-6366f1.svg?style=flat-square" alt="Platform: Google Antigravity" /></a>
  <a href="https://www.npmjs.com/package/@rafaelghif/aac-core"><img src="https://img.shields.io/badge/npm-@rafaelghif%2Faac--core-cb3837.svg?style=flat-square" alt="npm package" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-green.svg?style=flat-square" alt="License: MIT" /></a>
</p>

</div>

---

## Install AAC 6.6.2

From the project you open in Antigravity, run this command with a current patch release of Node.js 22 or later on `PATH`. Git is required for workspace snapshots and diff checks.

```bash
npx @rafaelghif/aac-core@6.6.2 init
```

Open the project in Antigravity and run `/index-project` to record its stack, entry points, and verification commands. Use `/implement` for a clear change, or start with `/discover` when an open decision affects behavior.

## Why use AAC?

- **One ticket at a time.** The main session researches, implements, and reviews each change. Small requests can go straight to implementation. Larger work gets a spec, dependency-ordered tickets, and verifiable acceptance criteria.
- **Resume from evidence.** `/handoff` records decisions, pending checks, and a Git snapshot. The next session can pick up the relevant ticket and check if earlier verification still applies.
- **Run local checks.** Native Antigravity hooks flag suspect edits, check supported JavaScript and JSON syntax, and run applicable workspace checks under one deadline. Your own test and CI suites remain the source of release verification.
- **Keep project knowledge with the project.** AAC initializes a clean `CONTEXT.md` and stores agent memory separately under `.agents/memory/`. The CLI preserves project memory and puts conflicts with locally edited managed files in `*.aac-new`.

The default workflow runs in a single Antigravity session and can be used with Gemini Helium on Free, Plus, or Pro, subject to your plan limits. [Platform guide](docs/agents/antigravity-platform.md) · [What changed in 6.6.2](CHANGELOG.md#662---2026-12-25)

## Upgrade or install elsewhere

```bash
npx @rafaelghif/aac-core@6.6.2 init --target /path/to/project
npx @rafaelghif/aac-core@6.6.2 upgrade --dry-run
npx @rafaelghif/aac-core@6.6.2 upgrade
npx @rafaelghif/aac-core@6.6.2 uninstall
```

Use `upgrade --force` to replace modified managed files after reviewing the dry run. Upgrade backups are under `.scratch/backups/`. Existing Wave boards can still be opened with the deprecated `/wave-execute` command, which runs their tickets sequentially.

### GitHub Packages

Configure the scope in your user `.npmrc` and set `GITHUB_TOKEN` to a classic GitHub PAT with `read:packages` and access to the package. [GitHub Packages authentication](https://docs.github.com/en/packages/working-with-a-github-packages-registry/working-with-the-npm-registry)

```ini
@rafaelghif:registry=https://npm.pkg.github.com
//npm.pkg.github.com/:_authToken=${GITHUB_TOKEN}
```

```bash
npx --registry=https://npm.pkg.github.com @rafaelghif/aac-core@6.6.2 init
```

### Bash and PowerShell from the release tag

Download and inspect the installer before running it. Both scripts delegate workspace changes to the same CLI as the npm package and default to the `v6.6.2` archive outside a checkout.

```bash
# Linux / macOS (download, inspect, then run)
curl -fsSL -o install.sh https://raw.githubusercontent.com/rafaelghif/antigravity-agents-core/v6.6.2/install.sh
less install.sh
bash install.sh
```

```powershell
# Windows PowerShell (download, inspect, then run)
Invoke-WebRequest -Uri https://raw.githubusercontent.com/rafaelghif/antigravity-agents-core/v6.6.2/install.ps1 -OutFile install.ps1
notepad install.ps1
powershell -NoProfile -File .\install.ps1
```

### Optional scheduled monitoring

> Supported on **Antigravity App only**. Requires `--project-id <id>`, writes `~/.gemini/config/config.json`, and consumes AI credits when scheduled runs execute.

```bash
npx @rafaelghif/aac-core@6.6.2 init --with-sidecar --project-id "<your-antigravity-project-id>"
```

---

## Clean Repository Separation (`docs/` vs `.agents/`)

```text
your-project/
├── AGENTS.md                 # Managed: < 3.5 KB always-on engineering constitution
├── CONTEXT.md                # Project-owned: grounded stack, versions, seams, invariants
├── docs/                     # 100% YOURS: application/system docs (API, architecture, runbooks)
├── .scratch/                 # Gitignored: ephemeral WIP pauses & upgrade backups
└── .agents/
    ├── rules/                # Managed by AAC CLI (8 scoped rules)
    ├── skills/               # 19 workflow skills and one legacy compatibility skill
    ├── agents/               # Managed by AAC CLI (6 sandboxed subagents)
    ├── hooks.json            # Merged by AAC CLI (preserves custom hooks & toggles)
    ├── git-guard.cjs         # Managed by AAC CLI (branch & destructive command guard)
    └── memory/               # Project-owned memory, preserved on upgrade and uninstall
        ├── LESSONS.md        # Closed-loop procedural memory (<= 50 active rules)
        ├── discovery/        # Discovery Decision Records (DEC/OQ/ASM)
        ├── specs/            # Technical specifications
        ├── sprint/           # SPRINT.md DAG, tickets/, and <= 450-token HANDOFF.md
        ├── domains/          # Monorepo Hub+Spoke domain indexes
        └── adr/              # Architecture Decision Records
```

---

## What Gets Installed

### 1. Constitution & Project Index

- **`AGENTS.md`** (`< 3.5 KB`): Always-on contract for ambiguity, grounding, DRY, production safeguards, verification, risk-tiered review and resume. Detailed rules and workflows load as needed.
- **`CONTEXT.md`**: Initialized from a clean template (`.agents/skills/index-project/resources/context-template.md`) so `SessionStart` immediately prompts `/index-project`. Preserved on upgrade and uninstall.

### 2. Modular Rules (`.agents/rules/`)

| Rule | Trigger | Scope & Purpose |
| :--- | :--- | :--- |
| [`ui-and-dry.md`](.agents/rules/ui-and-dry.md) | `glob` | Web & mobile UI (`*.tsx`, `*.jsx`, `*.vue`, `*.svelte`, `*.css`, `*.dart`, `**/widgets/**`, `**/components/**`): primitive discovery, `Reuse → Extend → Compose → Create`, tokens, UI state matrix, disposal, rebuild optimization. |
| [`coding-standards.md`](.agents/rules/coding-standards.md) | `glob` | Multi-language source files (`TS/JS`, `Dart`, `Go`, `Python`, `Rust`, `Java/Kotlin`, `Swift`): startup-validated config, structured logging (`<REDACTED>`), N+1/memory/CPU optimization, boundary parsing, sum types, UTC/minor-unit currency. |
| [`database-migrations.md`](.agents/rules/database-migrations.md) | `glob` | SQL & migration files: lock/statement timeouts, `CREATE INDEX CONCURRENTLY` outside transactions, `NOT VALID` FKs, Expand-Migrate-Contract, parameterized tenant-scoped queries. |
| [`testing.md`](.agents/rules/testing.md) | `glob` | Test files (`*.test.*`, `*.spec.*`, `*_test.dart`, `*_test.go`, `*_test.py`, `integration_test/`): public-seam assertions, hermetic isolation, boundary matrix, anti-test-tampering. |
| [`security-and-auth.md`](.agents/rules/security-and-auth.md) | `model_decision` | BOLA/IDOR tenant scoping, fail-closed auth, constant-time secret comparison, prototype-pollution defense, TOCTOU locks, fencing tokens, SSRF + DNS pinning, path canonicalization. |
| [`architecture-and-flow.md`](.agents/rules/architecture-and-flow.md) | `model_decision` | User-defined topology (no unrequested monorepos/aliases), deep modules, external I/O seams, timeouts/retries, blast-radius caller tracing. |
| [`git-and-context.md`](.agents/rules/git-and-context.md) | `model_decision` | Conventional Commits, commit/push consent, `CONTEXT.md`, `docs/` vs `.agents/memory/` isolation, ADRs, DDRs, cross-machine `.agents/memory/sprint/HANDOFF.md`. |
| [`release-audit.md`](.agents/rules/release-audit.md) | `manual` | Pre-release checklist (`@`-mention in Antigravity App/IDE). |

### 3. Workflow Skills (`.agents/skills/`)

```mermaid
flowchart LR
    Idx["/index-project\n(CONTEXT.md)"] --> Res["/research & /discover\n(Primary Docs + DDR)"]
    Res --> DM["/domain-modeling\n(Invariants + ADR)"]
    Res --> CD["/codebase-design\n(KISS + Seams)"]
    Res -->|Multi-session| Spec["/to-spec\n(.agents/memory/specs/)"]
    Res -->|One clear slice| Impl
    Spec --> Tickets["/to-tickets\n(SPRINT.md + dependencies)"]
    Tickets --> Impl["/implement\n(One ticket at a time)"]
    Impl --> Review["/code-review & /perf-audit\n(Risk-tiered review)"]
    Review --> Learn["/self-learn & /handoff\n(LESSONS.md + HANDOFF.md)"]
    Learn --> PR["/pr"]
```

| Category | Skills | Helper Scripts (`--help`) |
| :--- | :--- | :--- |
| **Indexing, Research & Design** | `/index-project`, `/research`, `/discover` (pairs with built-in `/grill-me`), `/domain-modeling`, `/codebase-design` | [`scan-repo.mjs`](.agents/skills/index-project/scripts/scan-repo.mjs), [`repo-map.mjs`](.agents/skills/index-project/scripts/repo-map.mjs) |
| **Planning & Execution** | `/to-spec`, `/to-tickets`, `/implement`, `/tdd`, `/safe-refactor`, `/database-migration`, `/diagnosing-bugs` | [`validate-spec.mjs`](.agents/skills/to-spec/scripts/validate-spec.mjs), [`validate-board.mjs`](.agents/skills/to-tickets/scripts/validate-board.mjs) (`--resume`, `--next`, `--spec=<path>`), [`audit-diff.mjs`](.agents/skills/implement/scripts/audit-diff.mjs) |
| **Review, Learning & Automation** | `/code-review`, `/perf-audit`, `/self-learn`, `/handoff`, `/pr`, `/browsing`, `/office` | [`checkpoint.mjs`](.agents/skills/handoff/scripts/checkpoint.mjs), [`run-browser.mjs`](.agents/skills/browsing/scripts/run-browser.mjs), [`extract-office.py`](.agents/skills/office/scripts/extract-office.py) |

### 4. Subagents (`.agents/agents/`) & Lifecycle Hooks (`.agents/hooks.json`)

- **Optional subagents** (`commandExecutionPolicy: sandbox`):
  - `codebase-investigator` (`flash`): Maps tech stacks, shared UI/utilities, execution flows, and callers.
  - `verification-runner` (`flash`): Executes build, typecheck, lint, and test suites and returns compact failure traces.
  - `implementation-reviewer` (`inherit`, read-only): Tier 1 review of spec fidelity, reuse, production behavior and test integrity.
  - `adversarial-reviewer` (`pro`, read-only): Tier 2 review of the core rubric plus security, concurrency and architecture.
  - `security-auditor` (`pro`, read-only): Dedicated application security review.
  - `architecture-planner` (`pro`, read-only): Dedicated architecture and design review.
- **Lifecycle Hooks** (cross-platform Node commands; documented threat model in [SECURITY.md](SECURITY.md)):
  - `SessionStart`: Points to unfinished handoffs or boards and flags an unindexed `CONTEXT.md`. Omits routine reminders for indexed workspaces with no unfinished work and for subagent sessions with conversation metadata. Supports legacy resume paths and `AAC_PERSONA=neutral`.
  - `PreToolUse` (`run_command`): Intercepts protected-branch pushes (`main`/`master`/`release/*`/`production`/`staging`), `reset --hard`, `clean -fd`/`-fdx`, and raw `--force` pushes via `.agents/git-guard.cjs` (`AAC_GIT_GUARD_MODE=legacy` fallback; `--force-with-lease` on feature branches allowed).
  - `PreToolUse` (file writes, including `edit_file` `Edits` arrays): Intercepts mock/dummy/TODO placeholders, expanded polyglot OWASP/Gitleaks secret patterns (non-echoing `<REDACTED>`), and test tampering (`decision: "ask"`). Supports optional project-owned `.agents/harness.json`.
  - `PostToolUse` (`run_command`): Redacts secrets before output reaches context and deterministically compresses oversized outputs (`> 4 KB` or `> 80` lines), spilling the bounded redacted log to `.scratch/last-cmd.log`.
  - `PostToolUse` (file writes): Checks edited JSON, JS/MJS/CJS, Python, Go, and shell syntax (plus optional `.agents/harness.json` `syntax` rules) for regular files up to 1 MiB, skipping absent binaries gracefully.
  - `Stop` audits changed tests and runs configured checks (including Gradle, Maven, Composer, Gemfile, `.csproj`/`.sln`, `go.work`, Python `uv`/`poetry`/`ruff`/`mypy`, and optional `.agents/harness.json` `gates`/`arch`) under one deadline (`AAC_STOP_TEST_TIMEOUT_MS`, 60 seconds by default, capped at 110 seconds). Includes a deterministic doom-loop circuit breaker (`AAC_STOP_MAX_RETRIES`, default `3`: `PIVOT REQUIRED` on attempt 2, halt auto-continue on attempt 3). The worktree-local cache reuses evidence only for matching Git-visible inputs and conversation metadata.

---

## Verification & CI Contract

CI runs the verification suite on Node.js 22 across Linux, macOS, and Windows, plus Node.js 24 on Linux.

```bash
npm test            # CLI, hooks, frontmatter, AGENTS.md size cap, skill scripts, link integrity
npm run pack:check  # Verify npm tarball contents (excludes .agents/memory/)
```

### Publishing a release

Publish the GitHub Release for tag `v6.6.2` on the commit where `package.json` declares `6.6.2`. The workflow verifies the code before publishing `@rafaelghif/aac-core@6.6.2` to npm and GitHub Packages. To retry, dispatch [Verify & Publish Packages](.github/workflows/publish-package.yml) on the same tag.

npm requires a Trusted Publisher tied to `publish-package.yml` with direct publishing enabled, or the repository's configured `NPM_TOKEN` with publishing access. GitHub Packages requires the repository token to have write access to the package, or the configured `GH_PAT`. The version-pinned install commands resolve after their respective registry jobs succeed. [npm Trusted Publishing](https://docs.npmjs.com/trusted-publishers/) · [GitHub Packages publishing](https://docs.github.com/en/packages/working-with-a-github-packages-registry/working-with-the-npm-registry)

---

## Acknowledgements

- **[Matt Pocock](https://github.com/mattpocock)** ([`mattpocock/skills`](https://github.com/mattpocock/skills)): Inspiration for interview-first discovery and vertical slice workflows.
- **John Ousterhout** (*A Philosophy of Software Design*): Deep modules and narrow interface design.
- **Michael Feathers** (*Working Effectively with Legacy Code*): Public boundary seams and characterization testing.

## License

MIT — see [LICENSE](LICENSE).
