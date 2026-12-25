# Security Policy & Threat Model

## Supported Versions

| Version | Supported |
| :--- | :--- |
| `6.x` (`6.6.2`) | ✅ Yes |
| `< 6.0` | ❌ No |

## Reporting a Vulnerability

Report security issues privately to `business.rafaelghifari@gmail.com`. Do not open public issues for unpatched vulnerabilities.

## Trust Boundaries & Runtime Controls

1. **Non-Destructive Installer (`bin/cli.mjs`, `install.sh`, `install.ps1`)**:
   - `install.sh` and `install.ps1` only resolve `bin/cli.mjs` and delegate every write to it. There is exactly one managed-write path, so no installer copy can bypass backups, hashing, or `.aac-new` staging.
   - Both require Node.js >= 22 and fail fast otherwise: the CLI and the lifecycle hooks are Node programs, so a "no-Node" install would ship a package whose guards cannot run.
   - Downloads are pinned to the `v6.6.2` ref by default. `AAC_REF` explicitly selects another ref. Download the script for inspection before running it.
   - Generates target `CONTEXT.md` from a clean template (`.agents/skills/index-project/resources/context-template.md`) instead of copying the AAC repository's own index, ensuring `SessionStart` prompts `/index-project` in newly initialized projects.
   - Keeps `.agents/memory/` completely unmanaged and excluded from the published npm tarball (`!.agents/memory/**`), so project-owned agent artifacts (`LESSONS.md`, `discovery/`, `specs/`, `sprint/`, `domains/`, `adr/`) are never overwritten, removed, or mixed with application `docs/`.
   - Tracks SHA-256 hashes of managed files in `.agents/.aac-manifest.json`.
   - Never overwrites user-modified `AGENTS.md`, rules, skills, or `CONTEXT.md` on `upgrade` unless `--force` is explicitly passed; backs up existing files to `.scratch/backups/<timestamp>/` and writes incoming updates to `<file>.aac-new`.
   - `uninstall` deletes only AAC-managed manifest entries (`AGENTS.md` or `.agents/{rules,skills,agents,sidecars}/...`), rejects `..` segments, and requires containment inside the target directory. Crafted or corrupted manifest entries are skipped with a warning instead of deleting arbitrary files.
2. **Cross-Platform Lifecycle Hooks (`.agents/hooks.json`)**:
   - Executes minimal cross-platform Node JSON bootstrap wrappers (`node -e`) that resolve and call shared `.agents/*.cjs` modules from `workspacePaths` on Linux, macOS, and Windows, with a 5-second timeout.
   - Malformed hook payloads return `decision: "ask"` (fail-closed), so a schema change surfaces as a prompt instead of silently disabling the guard.
   - `lifecycle-session-bootstrap` resolves `.scratch/handoff.md`, `.agents/memory/sprint/HANDOFF.md`, `.agents/memory/sprint/SPRINT.md`, `CONTEXT.md`, and `.agents/memory/LESSONS.md` (with automatic legacy fallback to `docs/sprint/*` and `docs/learnings/LESSONS.md`) from `workspacePaths` per root, ignores stale `.scratch/handoff.md` older than `AAC_SCRATCH_HANDOFF_MAX_AGE_DAYS` (default `14` days), suppresses sprint resume prompts when that root's `SPRINT.md` is `DONE`, prompts `/index-project` when `CONTEXT.md` is unindexed, and supports `AAC_PERSONA=neutral`.
   - `git-destructive-guard` resolves `.agents/git-guard.cjs` from `workspacePaths` (fail-closed if missing) and defaults to `strict` mode (`AAC_GIT_GUARD_MODE=legacy` opts out to protected-branch pushes only): it parses the Git subcommand (avoiding false positives on commit message text and checking shell wrappers), intercepts pushes to `main`, `master`, `release/*`, `production`, and `staging`, plus `git push --all`/`--mirror`, `git reset --hard`, `git clean -fd`, raw `--force`/`-f` pushes (`--force-with-lease` on feature branches remains allowed), `git branch -D <protected>`, `git restore .`, and `git checkout -- .` with `decision: "ask"`.
   - `production-no-mock-guard` delegates to the shared `.agents/policy-rules.cjs` module (resolved from `workspacePaths`, fail-closed if missing) across every file-write tool (`CodeContent`, `ReplacementContent`, `ReplacementChunks`, `Content`, `Replacement`, and `edit_file` `Edits` arrays). It intercepts credential patterns without echoing raw secrets (`<REDACTED>`), blocks fake stores/dummy tokens/TODO stubs in production paths (with reduced false positives on ordinary names like `mockups` and `stubHeight`), and blocks test tampering in test files (`decision: "ask"`). Opt-in `AAC_HOOK_AUDIT_LOG=1` appends sanitized metadata JSONL lines (no payloads or secrets) to `.scratch/hook-audit.jsonl`.
   - `post-edit-backpressure` (`PostToolUse`) validates written `.json` files (`JSON.parse`, location offset only) and `.js`/`.mjs`/`.cjs` files (`node --check`, bounded redacted first diagnostic line) immediately after edits, returning Antigravity's native `{ overwriteResult }` on syntax errors and `{}` fast-path on valid or non-JS/JSON files.
   - `quality-gate-stop-sensor` runs eligible completion checks under a single shared deadline (up to 2 workspaces concurrently) and emits gate names and status only. On failure, a bounded redacted tail (`<= 4 KB`) is written to `.scratch/last-gate.log` without echoing raw output into the model prompt. Cache entries live in the worktree's Git directory and cover Git-visible inputs and conversation metadata (`AAC_STOP_CACHE_CROSS_SESSION=1` enables cross-session reuse; `AAC_STOP_RUN_BUILD=1` adds `scripts.build`). Rerun checks after environment, dependency or ignored-input changes. Hooks are workspace automation and rely on Antigravity workspace trust and terminal permissions.
   - The mock guard's exemptions are test code (`*.test.*`, `*.spec.*`, `test_*.py`, `tests/`, `__tests__/`, `fixtures/`, `mocks/`) plus `*.md`, `hooks.json`, and `package.json`. Markdown and config files are exempt because documentation and the hook definitions themselves contain the words the detector matches; they are not executable production modules.
3. **MCP Configuration (`.agents/mcp_config.example.json`)**:
   - `init`/`upgrade` install the template pair (`.agents/mcp_config.example.json`, `.agents/mcp.env.example`) as manifest-tracked files; copy the example to `.agents/mcp_config.json`, which stays gitignored.
   - Use private authentication settings or protected local environment variables. Keep credentials out of process arguments and committed configuration.
   - The optional GitHub MCP example uses GitHub-hosted Streamable HTTP and limits discovery to read-only issue and pull request tools. Add the scoped PAT through Antigravity's private config and keep it outside repository history.
   - `.agents/mcp_config.json` and `.agents/mcp.env` are gitignored by the installer and repository.
4. **Installer Fail-Closed Parsing (`bin/cli.mjs`)**:
   - A malformed `.agents/hooks.json`, `.agents/.aac-manifest.json`, or `~/.gemini/config/config.json` aborts the operation with a non-zero exit code and a timestamped backup instead of being overwritten.
5. **Subagent Containment (`.agents/agents/*.md`)**:
   - All custom subagents (`adversarial-reviewer`, `security-auditor`, `architecture-planner`, `codebase-investigator`, `verification-runner`) run with `commandExecutionPolicy: sandbox` (never un-sandboxed `auto`), `mainAgent: false`, and read-only tools (`read_file`, `run_command`) omitting `write_file`/`edit_file` (`INV-006`).

   - `tools` lists use only documented Antigravity tool names; an unmapped tool name can hang a subagent.
6. **Scheduled Sidecar (`.agents/sidecars/repo-health/sidecar.json`)**:
   - Supported on **Antigravity App** only (global sidecars under `~/.gemini/config/sidecars/`).
   - Disabled by default; requires explicit opt-in via `--with-sidecar --project-id <id>` and consumes AI credits when scheduled conversations run.
