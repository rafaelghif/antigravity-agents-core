<div align="center">

<img src="assets/banner.png" alt="Antigravity Agent Core — AI Engineering Harness for Google Antigravity" width="100%" />

# Antigravity Agent Core (AAC)

**A zero-dependency, polyglot engineering harness for Google Antigravity — strict guardrails, anti-drift ticketing, token-lean hooks, and verified session handoffs.**

<p align="center">
  <a href="CHANGELOG.md"><img src="https://img.shields.io/badge/version-6.7.4-blue.svg?style=flat-square" alt="Version 6.7.4" /></a>
  <a href="https://www.npmjs.com/package/@rafaelghif/aac-core"><img src="https://img.shields.io/badge/npm-@rafaelghif%2Faac--core-cb3837.svg?style=flat-square" alt="npm package" /></a>
  <a href="https://antigravity.google/docs"><img src="https://img.shields.io/badge/platform-Google_Antigravity-6366f1.svg?style=flat-square" alt="Platform: Google Antigravity" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-green.svg?style=flat-square" alt="License: MIT" /></a>
</p>

<p align="center">
  <a href="#quick-start">Quick Start</a> ·
  <a href="#daily-workflows">Workflows</a> ·
  <a href="#built-in-antigravity-alignment">Built-in Commands</a> ·
  <a href="#configuration-optional">Configuration</a> ·
  <a href="#lifecycle-hooks--guardrails">Hooks</a> ·
  <a href="SECURITY.md">Security</a>
</p>

</div>

---

AAC drops a structured, project-level `.agents/` engineering harness into any repository — TypeScript/JS, Python, Go, Rust, Dart/Flutter, Java/Kotlin, Swift, PHP, Ruby, C#/.NET, or Elixir — with **zero runtime npm dependencies**. It runs natively in a single Google Antigravity session (Free, Plus, or Pro with Gemini Helium) without adding a background daemon or blowing up your context window.

- **Stop context drift & hallucinations:** Settled `/grill-me` / DDR decisions and **EARS** acceptance criteria live locked (`locked: true`) inside `.agents/memory/sprint/STATE.json`. `validate-board.mjs --check-locks` blocks silent softening/deletion against Git `HEAD`; `--brief=#<ID>` returns one ticket's exact brief; `PROGRESS.md` appends short cross-session logs; `SessionStart` recites only the active ticket (`<= 320` chars); and `/implement` defaults to **one fresh session per ticket**.
- **Cut shell & rule token waste:** `AGENTS.md` stays under **3.5 KB**; rules load progressively by glob or intent; `PostToolUse` deterministically compresses verbose command output (spilling redacted logs to `.scratch/last-cmd.log`) and never alters small clean output.
- **Catch mistakes before they compound:** Cross-platform hooks block destructive Git commands, catch polyglot secrets/mocks/test-tampering before writes, check edited file syntax (`.json`, `.js/.mjs/.cjs`, `.py`, `.go`, `.sh`), and stop infinite retry loops with a deterministic `Stop` circuit breaker.
- **Safe to adopt, upgrade, and remove:** User edits are never overwritten (`*.aac-new` conflict staging + `.scratch/backups/`). `.agents/memory/` stays separate from your `docs/`. `uninstall` cleanly removes AAC-owned hook entries while preserving custom hooks.

---

## Quick Start

Requires **Node.js 22+** and **Git** on `PATH`. Run from the root of the project you open in Antigravity:

```bash
npx @rafaelghif/aac-core@6.7.4 init
```

Then open the project in Antigravity and run:

1. `/index-project` — populates `CONTEXT.md` from real manifests, scripts, and exports.
2. `/implement` — for a clear bugfix or single slice, or `/discover` (paired with built-in `/grill-me`) when requirements are ambiguous.

### Other Actions & Install Methods

```bash
npx @rafaelghif/aac-core@6.7.4 init --target /path/to/project
npx @rafaelghif/aac-core@6.7.4 upgrade --dry-run
npx @rafaelghif/aac-core@6.7.4 upgrade
npx @rafaelghif/aac-core@6.7.4 uninstall
```

Pass `--force` on `upgrade` only after reviewing the dry run if you want to replace locally modified managed files.

<details>
<summary><strong>GitHub Packages, Bash/PowerShell Installers & Optional Sidecar</strong></summary>

#### GitHub Packages

Configure your user `.npmrc` with a classic PAT (`read:packages`) in `GITHUB_TOKEN`:

```ini
@rafaelghif:registry=https://npm.pkg.github.com
//npm.pkg.github.com/:_authToken=${GITHUB_TOKEN}
```

```bash
npx --registry=https://npm.pkg.github.com @rafaelghif/aac-core@6.7.4 init
```

#### Bash / PowerShell (pinned to release tag `v6.7.4`)

Both scripts verify Node `>= 22` and delegate every write to `bin/cli.mjs`.

```bash
# Linux / macOS — download, inspect, then run
curl -fsSL -o install.sh https://raw.githubusercontent.com/rafaelghif/antigravity-agents-core/v6.7.4/install.sh
less install.sh
bash install.sh
```

```powershell
# Windows PowerShell — download, inspect, then run
Invoke-WebRequest -Uri https://raw.githubusercontent.com/rafaelghif/antigravity-agents-core/v6.7.4/install.ps1 -OutFile install.ps1
notepad install.ps1
powershell -NoProfile -File .\install.ps1
```

#### Optional Scheduled Sidecar (Antigravity App only)

Requires `--project-id <id>`, writes `~/.gemini/config/config.json`, and consumes AI credits on scheduled runs (`0 9,13,17 * * 1-5`):

```bash
npx @rafaelghif/aac-core@6.7.4 init --with-sidecar --project-id "<your-antigravity-project-id>"
```

</details>

---

## Daily Workflows

| Scenario | Recommended Flow |
| :--- | :--- |
| **New / unindexed repository** | `/index-project` (uses `scan-repo.mjs`, then native `rg`/`read_file` for symbols) |
| **Ambiguous feature or architecture** | Built-in `/grill-me` (1-by-1 interview) → `/discover` (research + DDR) → `/to-spec` → `/to-tickets` |
| **Single clear ticket or small feature** | `/implement` (research → TDD → risk-tiered review → verification) |
| **Multi-session sprint / resuming Gemini Helium** | `validate-board.mjs --check-locks` → `--brief=#<ID>` → 1 ticket per fresh session → `PROGRESS.md` + `/handoff` |
| **Bug, regression, or flake** | `/diagnosing-bugs` → `/tdd` → `/self-learn` (or promoted regression test) |
| **Risky schema or structural refactor** | `/database-migration` (Expand-Migrate-Contract) or `/safe-refactor` |
| **Code review & PR** | `/code-review` (Tier 0/1/2) → `/perf-audit` (when budgets exist) → `/pr` |

```mermaid
flowchart LR
    Idx["/index-project\nCONTEXT.md"] --> Disc["/grill-me + /discover\nPrimary Docs + DDR"]
    Disc --> Spec["/to-spec\nSpecs + Mermaid"]
    Spec --> Tickets["/to-tickets\nSPRINT.md + Tickets"]
    Tickets --> Brief["validate-board --brief\nZero-Drift Resume"]
    Brief --> Impl["/implement + /tdd\nOne Ticket at a Time"]
    Impl --> Review["/code-review\nTier 0 / 1 / 2"]
    Review --> Handoff["/handoff + /self-learn\nSnapshot + LESSONS.md"]
    Handoff --> PR["/pr"]
```

---

## Built-in Antigravity Alignment

AAC complements — instead of duplicating — Google Antigravity's native slash commands:

| Built-in Command | AAC Counterpart | Clean Division of Responsibility |
| :--- | :--- | :--- |
| `/grill-me` | `/discover` | `/grill-me` runs the 1-by-1 interactive interview; `/discover` adds primary-docs research, premise pushback, and writes `.agents/memory/discovery/<slug>.md` (`DEC/OQ/ASM`). |
| `/learn` | `/self-learn` | `/learn` saves permanent workspace/global rules & skills; `/self-learn` keeps a bounded `<= 50` tactical ledger (`.agents/memory/LESSONS.md`) or promotes rules to tests/hooks. |
| `/browser` | `/browsing` | `/browser` handles interactive visual inspection & WebM recording; `/browsing` provides repeatable Playwright E2E scripts for CI/proof. |
| `/plan` | `/to-spec` | `/plan` is for single-task implementation plans; `/to-spec` creates traceable multi-session specs (`REQ/NFR/SEC/INV/ERR`). |
| `/compact` | `/handoff` | `/compact` compresses active chat history; `/handoff` writes the disk state bridge + Git SHA-256 snapshot. |
| `/goal` | `/implement` + `Stop` | `/goal` runs autonomous loops while AAC's `Stop` gate and doom-loop circuit breaker keep verification honest. |

---

## What Gets Installed

```text
your-project/
├── AGENTS.md                   # Managed: < 3.5 KB always-on engineering constitution
├── CONTEXT.md                  # Project-owned: created from clean template, preserved on upgrade/uninstall
├── docs/                       # 100% YOURS: application/system documentation (never mixed with agent state)
├── .scratch/                   # Gitignored: ephemeral logs, backups, hook-state.json, local handoff
└── .agents/
    ├── rules/                  # Managed: 8 scoped rules (glob / model_decision)
    ├── skills/                 # Managed: 19 workflow skills + 1 hidden legacy skill (/wave-execute)
    ├── agents/                 # Managed: 6 sandboxed subagents (reviewers strictly read-only; flash workers lean)
    ├── hooks.json              # Merged: preserves custom hooks & enabled toggles; cleaned on uninstall
    ├── session-start.cjs       # Managed: OS-portable SessionStart bootstrap module
    ├── harness.example.json    # Managed: reference template for optional project overrides
    ├── harness-config.cjs      # Managed: fail-closed validator for optional .agents/harness.json
    ├── git-guard.cjs           # Managed: quote-aware branch & destructive Git guard
    ├── policy-rules.cjs        # Managed: polyglot secret, mock/stub, and test-tamper rules
    ├── post-command.cjs        # Managed: run_command secret redactor + deterministic compressor
    ├── post-edit.cjs           # Managed: polyglot fast syntax checker
    ├── stop-quality.cjs        # Managed: multi-language Stop gate + doom-loop circuit breaker
    ├── bounded-file.cjs        # Managed: symlink-safe bounded file reader
    ├── mcp_config.example.json # Managed: read-only hosted GitHub Streamable HTTP MCP template
    ├── mcp.env.example         # Managed: env placeholder for local integrations
    └── memory/                 # Project-owned: preserved across upgrades/uninstall, excluded from npm tarball
        ├── LESSONS.md          # Bounded procedural memory (<= 50 active rules)
        ├── discovery/          # Discovery Decision Records (DEC/OQ/ASM)
        ├── specs/              # Traceable technical specs + Mermaid diagrams
        └── sprint/             # STATE.json (locked DEC/EARS), SPRINT.md, PROGRESS.md, tickets/, HANDOFF.md
        ├── domains/            # Hub-and-Spoke monorepo domain indexes
        └── adr/                # Architecture Decision Records
```

### Rules (`.agents/rules/`)

| Rule | Trigger | Coverage |
| :--- | :--- | :--- |
| [`ui-and-dry.md`](.agents/rules/ui-and-dry.md) | `glob` | `*.tsx`, `*.jsx`, `*.vue`, `*.svelte`, `*.astro`, `*.html`, `*.css`, `*.scss`, `*.dart`, `**/components/**`, `**/widgets/**`, `**/screens/**`, `**/pages/**`, `**/ui/**` |
| [`coding-standards.md`](.agents/rules/coding-standards.md) | `glob` | TS/JS, Dart, Python, Go, Rust, Java/Kotlin, Swift, Ruby, PHP, C#, C/C++, Elixir |
| [`database-migrations.md`](.agents/rules/database-migrations.md) | `glob` | `*.sql`, `**/migrations/**`, `**/migrate/**`, `**/prisma/**`, `**/drizzle/**`, `**/alembic/**`, `**/db/migrations/**` |
| [`testing.md`](.agents/rules/testing.md) | `glob` | `*.test.*`, `*.spec.*`, `*_test.{dart,go,py}`, `test_*.py`, `*Test.{kt,java}`, `*Tests.swift`, `**/test(s)/**`, `**/__tests__/**`, `**/integration_test/**` |
| [`security-and-auth.md`](.agents/rules/security-and-auth.md) | `model_decision` | BOLA/IDOR, fail-closed auth, constant-time secret checks, strict parsing, locking/fencing, SSRF + DNS pinning, path containment |
| [`architecture-and-flow.md`](.agents/rules/architecture-and-flow.md) | `model_decision` | Topology respect, deep modules, external I/O seams, timeouts/retries, caller blast radius |
| [`git-and-context.md`](.agents/rules/git-and-context.md) | `model_decision` | Conventional Commits, consent, `CONTEXT.md`, `docs/` vs `.agents/memory/`, ADRs, DDRs, handoffs |
| [`release-audit.md`](.agents/rules/release-audit.md) | `model_decision` | Pre-release production, security, and supply-chain rubric (portable across App, IDE, and `agy` CLI) |

### Key Scripts (Lean Set — 4 Scripts Only)

AAC keeps scripts minimal so the LLM drives reasoning with native Antigravity tools (`read_file`, `rg`, `/browser`, multimodal Office reading) instead of brittle extra wrappers:

| Script | Purpose |
| :--- | :--- |
| [`scan-repo.mjs`](.agents/skills/index-project/scripts/scan-repo.mjs) | Multi-language & monorepo workspace detection (Node, Dart/Flutter, Go, Rust, Python/uv/poetry/ruff/mypy, Gradle, Maven, PHP/Composer, Ruby/Bundler, .NET, Swift, Elixir) |
| [`validate-board.mjs`](.agents/skills/to-tickets/scripts/validate-board.mjs) | Validates `STATE.json` (immutable `locked: true` `DEC-###` & EARS criteria via `--check-locks`, strict `done` evidence gate) and `SPRINT.md` (`--spec` in-process, zero extra subprocess); emits `--resume`, `--next`, and `--brief=#<ID>` |
| [`checkpoint.mjs`](.agents/skills/handoff/scripts/checkpoint.mjs) | SHA-256 Git worktree snapshot (excludes ephemeral hook logs & handoff files) for verifying stale test evidence across sessions |
| [`audit-diff.mjs`](.agents/skills/implement/scripts/audit-diff.mjs) | Hunk-level diff audit for secrets (always scans active configs), mocks/stubs, hardcoded localhost URLs, and test tampering |

### Sandboxed Subagents (`.agents/agents/`)

All 6 subagents use `commandExecutionPolicy: sandbox` and `mainAgent: false`. Reviewer subagents exclude `write_file` and `edit_file` (`INV-006`).

| Subagent | Tier | Role |
| :--- | :---: | :--- |
| `codebase-investigator` | `flash` | Large-repo stack, token, flow, and caller mapping |
| `verification-runner` | `flash` | Isolating noisy/multi-package build, lint, and test logs |
| `implementation-reviewer` | `inherit` | Explicit Tier 1 review (spec fidelity, DRY, behavior, tests) |
| `adversarial-reviewer` | `pro` | Explicit Tier 2 review (core + security, concurrency, architecture) |
| `security-auditor` | `pro` | Explicit deep AppSec audit |
| `architecture-planner` | `pro` | Explicit RFC, ADR, and structural design review |

---

## Lifecycle Hooks & Guardrails

Full threat model in [SECURITY.md](SECURITY.md). Hooks resolve `.agents/*.cjs` from `workspacePaths` first and run cleanly across Linux, macOS, and Windows. Layer them behind Antigravity's native **Terminal Sandbox + `Deny > Ask > Allow`** permissions; note that user/workspace `PreToolUse` crashes or timeouts **fail open** at the Antigravity host level (only org-required hooks fail closed), so AAC scripts emit exit-`0` `force_ask` JSON on malformed/missing inputs:

| Hook Event | Module | Behavior |
| :--- | :--- | :--- |
| `SessionStart` | `session-start.cjs` | OS-portable bootstrap surfacing fresh `.scratch/handoff.md`, active sprint pointers, or unindexed `CONTEXT.md`. Quiet on clean indexed repos and subagent sessions. |
| `PreToolUse` (`run_command`, `timeout: 10`) | `git-guard.cjs` | Quote-aware guard returning **`decision: "force_ask"`** (ignores cached "Always Allow") on protected pushes, remote tag deletions, `--all`/`--mirror`, raw `--force`/`-f`, `reset --hard`/`--merge`, `clean -fd`, `branch -D`/`-df`, `restore .`, `checkout -f`/`.`, `switch --discard-changes`, `stash clear`, and shell wrappers (`sh -lc`, `powershell`, `cmd /c`, `eval`, `xargs`). `--force-with-lease` on feature branches stays allowed. |
| `PreToolUse` (file writes, `timeout: 10`) | `policy-rules.cjs` | Non-echoing `<REDACTED>` secret scanning (including active config files) and harness config errors return **`force_ask`**; non-secret synthetic-data and test-tampering checks return **`ask`**. |
| `PostToolUse` (`run_command`) | `post-command.cjs` | Redacts secrets unconditionally before output enters context or `.scratch/last-cmd.log` (`<= 512 KB`, `0600`). Preserves valid raw/wrapped JSON (`<= 64 KB`, `AAC_CMD_JSON_PASSTHROUGH_MAX_BYTES`), small clean outputs, and read-only exploration commands (`find`/`ls`/`wc`/`curl`/`jq`/`agy`/`rg`/`cat`/`head`/`tail`, `<= 16 KB`). Caps lines at `240` chars and never inflates output size. |
| `PostToolUse` (file writes) | `post-edit.cjs` | Preserves `payload.result` edit confirmation and appends fast syntax checks (`<= 3,000 ms`, symlink-contained) for `.json`, `.js/.mjs/.cjs`, `.py`, `.go`, `.sh`, and custom `.agents/harness.json` rules; skips absent binaries. |
| `Stop` | `stop-quality.cjs` | Runs changed-workspace checks under one shared deadline (concurrency 2) plus optional `arch` gates. Deterministic doom-loop breaker (`AAC_STOP_MAX_RETRIES`, default `3`: `PIVOT REQUIRED` on attempt 2, halts auto-continue on attempt 3) using worktree-aware failure signatures. |

### Troubleshooting: Workspace Trust & Global Skill Collisions

- **Hooks/MCP/agents don't fire in Antigravity App `v2.43.0+`?** Check **Workspace Trust**: untrusted repos open in Restricted Mode, which skips workspace hooks, MCP servers, and custom agents until you explicitly trust the folder.
- **Extra global skills consuming context budget?** AAC never modifies `~/.agents/skills/`. If you installed unrelated global skill packs (e.g., overlapping `code-review`/`implement` or verbose security packs), audit `~/.agents/skills/` manually and keep only skills you actively use so they stay well within the shared 20,000-token customization budget.

---

## Configuration (Optional)

AAC works out of the box with zero configuration. To customize checks for any repo/language, copy [`.agents/harness.example.json`](.agents/harness.example.json) to `.agents/harness.json` (project-owned; never overwritten by upgrades or shipped in the npm package):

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
| `AAC_STOP_MAX_RETRIES` | `3` | Doom-loop circuit breaker threshold (`1..10`) |
| `AAC_STOP_RUN_TYPECHECK` / `AAC_STOP_RUN_LINT` | `1` | Set `0` to skip `typecheck` or `lint` in `Stop` |
| `AAC_STOP_RUN_BUILD` | `0` | Set `1` to include `scripts.build` in `Stop` |
| `AAC_STOP_NO_CACHE` / `AAC_STOP_CACHE_CROSS_SESSION` | `0` | Bypass or share `Stop` fingerprint cache |
| `AAC_CMD_COMPRESS_MIN_BYTES` / `MIN_LINES` | `4096` / `80` | `post-command.cjs` compression thresholds |
| `AAC_CMD_JSON_PASSTHROUGH_MAX_BYTES` | `65536` | Max raw/wrapped valid JSON size passed through uncompressed (`1024..262144`) |
| `AAC_CMD_COMPRESS_DISABLE` | `0` | Set `1` to disable compression (secret redaction stays active) |
| `AAC_SCRATCH_HANDOFF_MAX_AGE_DAYS` | `14` | Ignore stale `.scratch/handoff.md` in `SessionStart` (`0` disables) |
| `AAC_HOOK_AUDIT_LOG` | `0` | Set `1` to append sanitized hook metadata to `.scratch/hook-audit.jsonl` |
| `AAC_PERSONA` | default | Set `neutral` for clinical, concise prose guidance |

---

## Verification & Releasing

CI runs on **Node.js 22** (Linux, macOS, Windows) and **Node.js 24** (Linux):

```bash
npm test            # CLI, hooks, frontmatter, AGENTS.md budget, scripts, links, regressions
npm run pack:check  # Verify tarball contents (excludes .agents/memory/ and .agents/harness.json)
```

Publish a GitHub Release tagged `v6.7.4` on the commit matching `package.json` `6.7.4`. [Verify & Publish Packages](https://github.com/rafaelghif/antigravity-agents-core/blob/v6.7.4/.github/workflows/publish-package.yml) publishes `@rafaelghif/aac-core@6.7.4` to both npm (via Trusted Publishing or `NPM_TOKEN`) and GitHub Packages (`GH_PAT` or `github.token`).

---

## Acknowledgements & License

- **[Matt Pocock](https://github.com/mattpocock)** (`mattpocock/skills`) — interview-first discovery and vertical-slice planning.
- **John Ousterhout** (*A Philosophy of Software Design*) — deep modules and narrow I/O seams.
- **Michael Feathers** (*Working Effectively with Legacy Code*) — public boundary seams and characterization testing.

Released under the [MIT License](LICENSE). Further reading: [Platform Guide](https://github.com/rafaelghif/antigravity-agents-core/blob/v6.7.4/docs/agents/antigravity-platform.md) · [Changelog](CHANGELOG.md) · [Security Policy](SECURITY.md).
