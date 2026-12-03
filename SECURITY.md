# Security Policy & Threat Model

## Supported Versions

| Version | Supported |
| :--- | :--- |
| `6.x` (`6.5.0`) | ✅ Yes |
| `< 6.0` | ❌ No |

## Reporting a Vulnerability

Report security issues privately to `business.rafaelghifari@gmail.com`. Do not open public issues for unpatched vulnerabilities.

## Trust Boundaries & Runtime Controls

1. **Non-Destructive Installer (`bin/cli.mjs`, `install.sh`, `install.ps1`)**:
   - `install.sh` and `install.ps1` only resolve `bin/cli.mjs` and delegate every write to it. There is exactly one managed-write path, so no installer copy can bypass backups, hashing, or `.aac-new` staging.
   - Both require Node.js >= 22 and fail fast otherwise: the CLI and the lifecycle hooks are Node programs, so a "no-Node" install would ship a package whose guards cannot run.
   - Downloads are pinned to the `v6.5.0` ref (`AAC_REF` overrides). A failed download errors out with an actionable message instead of silently falling back to a mutable branch. The recommended invocation downloads the script for inspection first; the piped one-liner is documented as a convenience, not as a safe default.
   - Generates target `CONTEXT.md` from a clean template (`.agents/skills/index-project/resources/context-template.md`) instead of copying the AAC repository's own index, ensuring `SessionStart` prompts `/index-project` in newly initialized projects.
   - Keeps `.agents/memory/` completely unmanaged and excluded from the published npm tarball (`!.agents/memory/**`), so project-owned agent artifacts (`LESSONS.md`, `discovery/`, `specs/`, `sprint/`, `domains/`, `adr/`) are never overwritten, removed, or mixed with application `docs/`.
   - Tracks SHA-256 hashes of managed files in `.agents/.aac-manifest.json`.
   - Never overwrites user-modified `AGENTS.md`, rules, skills, or `CONTEXT.md` on `upgrade` unless `--force` is explicitly passed; backs up existing files to `.scratch/backups/<timestamp>/` and writes incoming updates to `<file>.aac-new`.
   - `uninstall` deletes only AAC-managed manifest entries (`AGENTS.md` or `.agents/{rules,skills,agents,sidecars}/...`), rejects `..` segments, and requires containment inside the target directory. Crafted or corrupted manifest entries are skipped with a warning instead of deleting arbitrary files.
2. **Cross-Platform Lifecycle Hooks (`.agents/hooks.json`)**:
   - Executes inline Node JSON parsers (`node -e`) for cross-platform compatibility on Linux, macOS, and Windows, with a 5-second timeout.
   - Malformed hook payloads return `decision: "ask"` (fail-closed), so a schema change surfaces as a prompt instead of silently disabling the guard.
   - `lifecycle-session-bootstrap` resolves `.scratch/handoff.md`, `.agents/memory/sprint/HANDOFF.md`, `.agents/memory/sprint/SPRINT.md`, `CONTEXT.md`, and `.agents/memory/LESSONS.md` (with automatic legacy fallback to `docs/sprint/*` and `docs/learnings/LESSONS.md`) from `workspacePaths` per root, suppresses sprint resume prompts when that root's `SPRINT.md` is `DONE` while always surfacing `.scratch/handoff.md` WIP, reports active lesson counts for grep-filtered lookup, prompts `/index-project` when `CONTEXT.md` is unindexed, and supports `AAC_PERSONA=neutral`.
   - `git-destructive-guard` defaults to `strict` mode (`AAC_GIT_GUARD_MODE=legacy` opts out to `main`/`master` pushes only): it intercepts pushes to `main`, `master`, `release/*`, `production`, and `staging`, plus `git reset --hard`, `git clean -fd`, and raw `--force`/`-f` pushes (`--force-with-lease` on feature branches remains allowed) with `decision: "ask"`.
   - `production-no-mock-guard` covers every file-write tool with its real argument name (`CodeContent`, `ReplacementContent`, `ReplacementChunks`, `Content`, `Replacement`, and `edit_file` `Edits` arrays). It intercepts Gitleaks/OWASP-aligned credential patterns (`aws-key`, `github-token`, `slack-token`, `gcp-key`, `stripe-key`, `db-uri-password`, `jwt-literal`, `private-key`) without echoing raw secret substrings (`<REDACTED>`), intercepts fake stores/dummy tokens/TODO stubs in production paths, and blocks test tampering in test files (`decision: "ask"`).
   - `post-edit-backpressure` (`PostToolUse`) validates written `.json` files (`JSON.parse`) and `.js`/`.mjs`/`.cjs` files (`node --check`) immediately after edits, returning Antigravity's native `{ overwriteResult }` on syntax errors and `{}` fast-path on valid or non-JS/JSON files.
   - `quality-gate-stop-sensor` intercepts agent loop completion (`Stop` event on `terminationReason === 'NO_TOOL_CALL' || 'MAX_INVOCATIONS'` when `!continuationActive`). It audits changed test files for test tampering, maps modified/untracked files to their nearest monorepo workspace manifest, executes `typecheck`, `lint`, and `test` gates sequentially per changed workspace (configurable via `AAC_STOP_TEST_TIMEOUT_MS`, default `60000`ms, `AAC_STOP_RUN_TYPECHECK`, `AAC_STOP_RUN_LINT`, and `AAC_STOP_NO_CACHE`), and caches passing `(HEAD + dirty-tree)` fingerprints inside the worktree's git dir (`git rev-parse --git-path aac-stop-cache.json`) to avoid redundant re-runs on unchanged trees.
   - The mock guard's exemptions are test code (`*.test.*`, `*.spec.*`, `test_*.py`, `tests/`, `__tests__/`, `fixtures/`, `mocks/`) plus `*.md`, `hooks.json`, and `package.json`. Markdown and config files are exempt because documentation and the hook definitions themselves contain the words the detector matches; they are not executable production modules.
3. **MCP Configuration (`.agents/mcp_config.example.json`)**:
   - `init`/`upgrade` install the template pair (`.agents/mcp_config.example.json`, `.agents/mcp.env.example`) as manifest-tracked files; copy the example to `.agents/mcp_config.json`, which stays gitignored.
   - Credentials live in `env` or a gitignored `--env-file`, never in `args` or committed `headers`.
   - GitHub integration runs via Node stdio (`@modelcontextprotocol/server-github`) reading `GITHUB_PERSONAL_ACCESS_TOKEN` from `.agents/mcp.env` or the Antigravity MCP Store, with zero Docker daemon dependency.
   - `.agents/mcp_config.json` and `.agents/mcp.env` are gitignored by the installer and repository.
4. **Installer Fail-Closed Parsing (`bin/cli.mjs`)**:
   - A malformed `.agents/hooks.json`, `.agents/.aac-manifest.json`, or `~/.gemini/config/config.json` aborts the operation with a non-zero exit code and a timestamped backup instead of being overwritten.
5. **Subagent Containment (`.agents/agents/*.md`)**:
   - All custom subagents (`adversarial-reviewer`, `security-auditor`, `architecture-planner`, `codebase-investigator`, `verification-runner`) run with `commandExecutionPolicy: sandbox` (never un-sandboxed `auto`), `mainAgent: false`, and read-only tools (`read_file`, `run_command`) omitting `write_file`/`edit_file` (`INV-006`).

   - `tools` lists use only documented Antigravity tool names; an unmapped tool name can hang a subagent.
6. **Scheduled Sidecar (`.agents/sidecars/repo-health/sidecar.json`)**:
   - Supported on **Antigravity App** only (global sidecars under `~/.gemini/config/sidecars/`).
   - Disabled by default; requires explicit opt-in via `--with-sidecar --project-id <id>` and consumes AI credits when scheduled conversations run.
