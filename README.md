<div align="center">

<img src="assets/banner.png" alt="Antigravity Agent Core Banner" width="100%" />

# Antigravity Agent Core (AAC)

**Research-first engineering constitution, progressive multi-language rules & skills, isolated agent memory, single-pass multi-lens review, and native lifecycle hooks for Google Antigravity.**

<p align="center">
  <a href="CHANGELOG.md"><img src="https://img.shields.io/badge/version-6.5.0-blue.svg?style=flat-square" alt="Version 6.5.0" /></a>
  <a href="https://antigravity.google/docs"><img src="https://img.shields.io/badge/platform-Google_Antigravity-6366f1.svg?style=flat-square" alt="Platform: Google Antigravity" /></a>
  <a href="https://www.npmjs.com/package/@rafaelghif/aac-core"><img src="https://img.shields.io/badge/npm-@rafaelghif%2Faac--core-cb3837.svg?style=flat-square" alt="npm package" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-green.svg?style=flat-square" alt="License: MIT" /></a>
</p>

</div>

---

## Overview

Out-of-the-box coding agents often jump straight into code without researching current library APIs or schema best practices, hallucinate imports, duplicate existing UI components, mix agent scratch files into application `docs/`, waste tokens on 3× cold-start review loops, and stop before running real verification suites.

**Antigravity Agent Core (`@rafaelghif/aac-core`)** installs a lean, token-optimized `.agents/` governance layer and `AGENTS.md` / `CONTEXT.md` contract into any repository:

- **Research-First Grounding & Auto-Index**: Initializes a clean `CONTEXT.md` template (never leaking AAC's own index) that automatically triggers `/index-project` (`scan-repo.mjs`) to capture exact installed library versions, commands, config/logging seams, and shared UI/utilities. Before designing or coding new features, schemas, library integrations, security flows, or scaling/perf changes, the agent runs live primary-docs research (`/research`) to validate current best practices, schema/index optimization, maintainability, upgradability, and simplest idiomatic code (KISS).
- **100% Docs Isolation (`.agents/memory/` vs `docs/`)**: Keeps your repository's `docs/` folder **100% exclusive to application/system documentation** (API docs, guides, runbooks). All project-owned agent artifacts (`LESSONS.md`, `discovery/`, `specs/`, `sprint/`, `domains/`, `adr/`) live cleanly under `.agents/memory/` and are never overwritten or deleted by CLI upgrades or uninstalls.
- **Closed-Loop Self-Learning**: Distills repeatable lessons from user corrections, `🔴`/`🟡` reviews, research pitfalls, and bug root causes into `.agents/memory/LESSONS.md` (`/self-learn`, `<= 50` active cap) or promotes them directly into deterministic tests/hooks. `SessionStart` surfaces the active count so the agent filters only matching rows (`rg -i`) with zero context bloat.
- **Token-Efficient Single-Subagent Multi-Lens Review**: Replaces 3× parallel cold-start reviewers with a risk-tiered gate (`Tier 0`: deterministic checks only; `Tier 1`: 1 `flash` reviewer; `Tier 2`: 1 `inherit` reviewer running Core + Security + Architecture lenses in one pass), cutting always-on workspace instruction overhead by **53%** while preserving full high-severity recall.
- **Compact Cross-Session Continuity**: Beads-inspired DAG resume query (`validate-board.mjs --next` emitting compact JSON) paired with a `<= 450`-token `HANDOFF.md` (`Read ONLY` scope + `Active Contract Delta`) and worktree-local `Stop` diff-fingerprint caching.
- **Multi-Language Coverage & Native Hooks**: Supports **TypeScript/JavaScript**, **Dart/Flutter**, **Go**, **Python**, **Rust**, **JVM**, and **Swift** with cross-platform Node lifecycle hooks (`SessionStart`, `PreToolUse`, `PostToolUse`, `Stop`) and non-destructive SHA-256 CLI management.

---

## Quick Start

**Prerequisite**: Node.js **>= 22** on `PATH` (required by the CLI and lifecycle hooks).

### Option 1: NPX via npm Registry (Recommended)

```bash
# Install into the current repository
npx @rafaelghif/aac-core init

# Install into a specific path
npx @rafaelghif/aac-core init --target /path/to/project

# Preview planned changes without writing files
npx @rafaelghif/aac-core upgrade --dry-run

# Non-destructive upgrade (preserves CONTEXT.md, .agents/memory/, custom hooks, and local edits; stages conflicts as *.aac-new)
npx @rafaelghif/aac-core upgrade

# Force overwrite modified managed files (creates backups under .scratch/backups/)
npx @rafaelghif/aac-core upgrade --force

# Remove unmodified managed files (preserves CONTEXT.md, .agents/memory/, and user modifications)
npx @rafaelghif/aac-core uninstall
```

### Option 2: GitHub Packages (`npm.pkg.github.com`)

Configure the `@rafaelghif` scope in `~/.npmrc` (with a GitHub token having `read:packages`):

```ini
@rafaelghif:registry=https://npm.pkg.github.com
//npm.pkg.github.com/:_authToken=${GITHUB_TOKEN}
```

Then run via `npx`:

```bash
npx --registry=https://npm.pkg.github.com @rafaelghif/aac-core@6.5.0 init
```

### Option 3: Shell / PowerShell Installers (Pinned Tag `v6.5.0`)

Both installers resolve `bin/cli.mjs` and delegate all file writes to it:

```bash
# Linux / macOS (download, inspect, then run)
curl -fsSL -o install.sh https://raw.githubusercontent.com/rafaelghif/antigravity-agents-core/v6.5.0/install.sh
less install.sh
bash install.sh [target_dir] [--upgrade] [--dry-run]
```

```powershell
# Windows PowerShell (download, inspect, then run)
Invoke-WebRequest -Uri https://raw.githubusercontent.com/rafaelghif/antigravity-agents-core/v6.5.0/install.ps1 -OutFile install.ps1
notepad install.ps1
powershell -NoProfile -File .\install.ps1 [-TargetDir "C:\path\to\project"] [-Upgrade] [-DryRun]
```

### Optional: Antigravity App Scheduled Sidecar (`--with-sidecar`)

> Supported on **Antigravity App only**. Requires `--project-id <id>`, writes `~/.gemini/config/config.json`, and consumes AI credits when scheduled runs execute.

```bash
npx @rafaelghif/aac-core init --with-sidecar --project-id "<your-antigravity-project-id>"
```

---

## Clean Repository Separation (`docs/` vs `.agents/`)

```text
your-project/
├── AGENTS.md                 # Managed: < 4.5 KB always-on engineering constitution
├── CONTEXT.md                # Project-owned: grounded stack, versions, seams, invariants
├── docs/                     # 100% YOURS: application/system docs (API, architecture, runbooks)
├── .scratch/                 # Gitignored: ephemeral WIP pauses & upgrade backups
└── .agents/
    ├── rules/                # Managed by AAC CLI (8 scoped rules)
    ├── skills/               # Managed by AAC CLI (20 on-demand workflow skills)
    ├── agents/               # Managed by AAC CLI (5 sandboxed subagents)
    ├── hooks.json            # Merged by AAC CLI (preserves custom hooks & toggles)
    ├── git-guard.cjs         # Managed by AAC CLI (branch & destructive command guard)
    └── memory/               # Project-owned, Git-committed, NEVER touched by CLI upgrade/uninstall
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

- **`AGENTS.md`** (`< 4.5 KB`, safely below Antigravity's 24 KB cap): Always-on execution contract covering premise pushback, behavior-changing ambiguity gating, auto-index + manifest grounding, mandatory pre-work `search_web` research gate, DRY reuse, simplicity/scalability/upgradability/security invariants, single-subagent multi-lens review (Tier 0/1/2), closed-loop self-learning, docs isolation, and explicit stop conditions.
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
    Res --> Spec["/to-spec\n(.agents/memory/specs/)"]
    Spec --> Tickets["/to-tickets\n(SPRINT.md + Wave DAG)"]
    Tickets --> Impl["/implement or /wave-execute\n(Research -> Reuse -> TDD)"]
    Impl --> Review["/code-review & /perf-audit\n(Single Multi-Lens Reviewer)"]
    Review --> Learn["/self-learn & /handoff\n(LESSONS.md + HANDOFF.md)"]
    Learn --> PR["/pr"]
```

| Category | Skills | Helper Scripts (`--help`) |
| :--- | :--- | :--- |
| **Indexing, Research & Design** | `/index-project`, `/research`, `/discover` (pairs with built-in `/grill-me`), `/domain-modeling`, `/codebase-design` | [`scan-repo.mjs`](.agents/skills/index-project/scripts/scan-repo.mjs) |
| **Planning & Execution** | `/to-spec`, `/to-tickets`, `/implement`, `/wave-execute`, `/tdd`, `/safe-refactor`, `/database-migration`, `/diagnosing-bugs` | [`validate-spec.mjs`](.agents/skills/to-spec/scripts/validate-spec.mjs), [`validate-board.mjs`](.agents/skills/to-tickets/scripts/validate-board.mjs) (`--next`), [`audit-diff.mjs`](.agents/skills/implement/scripts/audit-diff.mjs) |
| **Review, Learning & Automation** | `/code-review`, `/perf-audit`, `/self-learn`, `/handoff`, `/pr`, `/browsing`, `/office` | [`run-browser.mjs`](.agents/skills/browsing/scripts/run-browser.mjs), [`extract-office.py`](.agents/skills/office/scripts/extract-office.py) |

### 4. Subagents (`.agents/agents/`) & Lifecycle Hooks (`.agents/hooks.json`)

- **Subagents** (`commandExecutionPolicy: sandbox`):
  - `codebase-investigator` (`flash`): Maps tech stacks, shared UI/utilities, execution flows, and callers.
  - `verification-runner` (`flash`): Executes build, typecheck, lint, and test suites and returns compact failure traces.
  - `adversarial-reviewer` (`flash` on Tier 1 / `inherit` on Tier 2, read-only): Unified multi-lens staff reviewer covering spec fidelity, DRY/UI reuse, production/test integrity, and Tier 2 Security + Architecture lenses in one pass.
  - `security-auditor` (`inherit`, read-only, opt-in / `> 10`-file PRs): Deep AppSec specialist for explicit audits or massive security-critical PRs.
  - `architecture-planner` (`inherit`, read-only, opt-in / RFC / `> 10`-file PRs): Deep systems architect for explicit RFC/spec design reviews or massive structural PRs.
- **Lifecycle Hooks** (cross-platform Node commands; documented threat model in [SECURITY.md](SECURITY.md)):
  - `SessionStart`: Resolves `.agents/memory/sprint/*` & `.agents/memory/LESSONS.md` (with automatic fallback to legacy `docs/sprint/*` & `docs/learnings/LESSONS.md`), suppresses resume noise on `DONE` sprints, reports active lesson counts for grep-filtered lookup, prompts `/index-project` when `CONTEXT.md` is unindexed, and supports `AAC_PERSONA=neutral`.
  - `PreToolUse` (`run_command`): Intercepts protected-branch pushes (`main`/`master`/`release/*`/`production`/`staging`), `reset --hard`, `clean -fd`/`-fdx`, and raw `--force` pushes via `.agents/git-guard.cjs` (`AAC_GIT_GUARD_MODE=legacy` fallback; `--force-with-lease` on feature branches allowed).
  - `PreToolUse` (file writes, including `edit_file` `Edits` arrays): Intercepts mock/dummy/TODO placeholders, expanded OWASP/Gitleaks secret patterns (non-echoing `<REDACTED>`), and test tampering (`decision: "ask"`).
  - `PostToolUse` (file writes): Runs immediate syntax/JSON back-pressure checks (`JSON.parse` / `node --check`), returning Antigravity's native `{ overwriteResult }` feedback on syntax errors and `{}` fast-path on valid/non-JS/JSON files.
  - `Stop` (`NO_TOOL_CALL` / `MAX_INVOCATIONS`, guarded by `continuationActive` + worktree-local diff-fingerprint cache): Audits changed test files for tampering, maps uncommitted files to their nearest monorepo workspace manifest, runs `typecheck`, `lint`, and `test` gates sequentially (`AAC_STOP_TEST_TIMEOUT_MS` default `60000`ms), and skips redundant re-runs when the `(HEAD + dirty-tree)` fingerprint is unchanged (`AAC_STOP_NO_CACHE=1` to bypass).

---

## Verification & CI Contract

All package contracts, CLI install/upgrade/uninstall safety, clean template isolation, `.agents/memory/` preservation, hook bypass/tamper cases, frontmatter limits, skill scripts, and markdown links are verified on `ubuntu-latest`, `macos-latest`, and `windows-latest` (Node 22+):

```bash
npm test            # CLI, hooks, frontmatter, AGENTS.md size cap, skill scripts, link integrity
npm run pack:check  # Verify npm tarball contents (excludes .agents/memory/)
```

---

## Acknowledgements

- **[Matt Pocock](https://github.com/mattpocock)** ([`mattpocock/skills`](https://github.com/mattpocock/skills)): Inspiration for interview-first discovery and vertical slice workflows.
- **John Ousterhout** (*A Philosophy of Software Design*): Deep modules and narrow interface design.
- **Michael Feathers** (*Working Effectively with Legacy Code*): Public boundary seams and characterization testing.

## License

MIT — see [LICENSE](LICENSE).
