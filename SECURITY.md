# Security Policy & Threat Model

## Supported Versions

| Version | Supported |
| :--- | :--- |
| `6.x` (`6.8.0`) | ✅ Yes |
| `< 6.0` | ❌ No |

## Reporting a Vulnerability

Report security issues privately to `business.rafaelghifari@gmail.com`. Do not open public issues for unpatched vulnerabilities.

## Trust Boundaries & Runtime Controls

1. **Non-Destructive Installer (`bin/cli.mjs`, `install.sh`, `install.ps1`)**:
   - `install.sh` and `install.ps1` only resolve `bin/cli.mjs` and delegate every write to it. There is exactly one managed-write path, so no installer copy can bypass backups, hashing, or `.aac-new` staging.
   - Both require Node.js >= 22 and fail fast otherwise: the CLI and the lifecycle hooks are Node programs, so a "no-Node" install would ship a package whose guards cannot run.
   - Downloads are pinned to the `v6.8.0` ref by default. `AAC_REF` explicitly selects another ref. Download the script for inspection before running it.
   - Generates target `CONTEXT.md` from a clean template (`.agents/skills/index-project/resources/context-template.md`) instead of copying the AAC repository's own index, ensuring `SessionStart` prompts `/index-project` in newly initialized projects.
   - Keeps `.agents/memory/` and `.agents/harness.json` completely unmanaged and excluded from the published npm tarball (`!.agents/memory/**`, `!.agents/harness.json`), so project-owned agent artifacts and harness overrides are never overwritten, removed, or mixed with application `docs/`.
   - Tracks SHA-256 hashes of managed files in `.agents/.aac-manifest.json`.
   - Never overwrites user-modified `AGENTS.md`, rules, skills, or `CONTEXT.md` on `upgrade` unless `--force` is explicitly passed; backs up existing files to `.scratch/backups/<timestamp>/` and writes incoming updates to `<file>.aac-new`.
   - `uninstall` deletes only AAC-managed manifest entries (`AGENTS.md`, managed `.agents/*.cjs` / examples, or `.agents/{rules,skills,agents,sidecars}/...`), rejects `..` segments, requires containment inside the target directory, and removes AAC-owned hook entries from `.agents/hooks.json` (preserving custom user hooks; deleting `.agents/hooks.json` only when empty) so uninstall never leaves dangling fail-closed guards.
2. **Cross-Platform Lifecycle Hooks (`.agents/hooks.json`)**:
   - Executes minimal cross-platform Node JSON bootstrap wrappers (`node -e`) that resolve shared `.agents/*.cjs` modules from `workspacePaths` **first** (preventing CWD shadowing of `.cjs` modules in unrelated repo roots) on Linux, macOS, and Windows.
   - Malformed `PreToolUse` payloads return `decision: "ask"` (fail-closed), so a schema change surfaces as a prompt instead of silently disabling the guard.
   - `lifecycle-session-bootstrap` resolves `.scratch/handoff.md`, `.agents/memory/sprint/HANDOFF.md`, `.agents/memory/sprint/SPRINT.md`, `CONTEXT.md`, and `.agents/memory/LESSONS.md` (with automatic legacy fallback to `docs/sprint/*` and `docs/learnings/LESSONS.md`) from `workspacePaths` per root, ignores stale `.scratch/handoff.md` older than `AAC_SCRATCH_HANDOFF_MAX_AGE_DAYS` (default `14` days), suppresses sprint resume prompts when done, prompts `/index-project` when `CONTEXT.md` is unindexed, and supports `AAC_PERSONA=neutral`.
   - `git-destructive-guard` resolves `.agents/git-guard.cjs` from `workspacePaths` (fail-closed if missing) and defaults to `strict` mode (`AAC_GIT_GUARD_MODE=legacy` opts out to protected-branch pushes only): uses quote-aware segment splitting, inspects shell wrappers (`bash`/`sh`/`zsh`/`dash` `-c`/`-lc`, `powershell`/`pwsh -Command`, `cmd /c`, `eval`, `xargs`), intercepts pushes to `main`, `master`, `release/*`, `production`, and `staging`, remote tag deletions (`:refs/tags/*`), `git push --all`/`--mirror`, raw `--force`/`-f` pushes (`--force-with-lease` on feature branches remains allowed), `git reset --hard`/`--merge`, `git clean -fd`, `git branch -D`/`-df` on protected branches, `git restore .`, `git checkout -f`/`.`, `git switch --discard-changes`, and `git stash clear` with `decision: "ask"`.
   - `production-no-mock-guard` delegates to the shared `.agents/policy-rules.cjs` module (plus fail-closed optional `.agents/harness.json` via `.agents/harness-config.cjs`) across every file-write tool (`CodeContent`, `ReplacementContent`, `ReplacementChunks`, `Content`, `Replacement`, and `edit_file` `Edits` arrays). It always scans active config files (`package.json`, `hooks.json`, `harness.json`) for secrets (non-echoing `<REDACTED:<rule>>`), blocks fake stores/dummy tokens/TODO stubs in production paths, and blocks polyglot test tampering (`xtest`, `test.todo`, `expect(1).toBe(1)`, `#[ignore]`, `t.Skipf`, `@Disabled`, `[Fact(Skip=`, `markTestSkipped`, etc.) in test files (`decision: "ask"`). Opt-in `AAC_HOOK_AUDIT_LOG=1` appends sanitized metadata JSONL lines to `.scratch/hook-audit.jsonl`.
   - `post-command-output-filter` (`PostToolUse` on `run_command`) delegates to `.agents/post-command.cjs`: always redacts secrets before output enters context or spills atomically to `.scratch/last-cmd.log` (`<= 512 KB`, mode `0600`), caps oversized lines (`<= 240` chars), passes small clean outputs and moderate exploration commands (`find`/`ls`/`wc`) through unchanged, and deterministically compresses verbose logs without ever inflating output size.
   - `post-edit-backpressure` (`PostToolUse`) delegates to `.agents/post-edit.cjs`: validates parent-directory symlink containment inside `workspacePaths`, checks regular files up to 1 MiB for `.json`, `.js`/`.mjs`/`.cjs`, `.py` (`python3`/`python` fallback), `.go` (`gofmt -e`), `.sh` (`bash -n`), and custom `.agents/harness.json` `syntax` rules under a `3,000 ms` timeout, returning redacted `{ overwriteResult }` on syntax errors and `{}` when valid or checker binary is missing.
   - `quality-gate-stop-sensor` delegates to `.agents/stop-quality.cjs`: runs eligible completion checks across detected ecosystems (including Gradle, Maven, Composer, Gemfile, `.csproj`/`.sln`, `go.work`, Python `uv`/`poetry`/`ruff`/`mypy`) and optional `.agents/harness.json` `gates`/`arch` under one shared deadline (up to 2 workspaces concurrently). On Windows, non-`.exe` invocations quote arguments and `harness-config.cjs` rejects shell metacharacters. Tracks repeated unchanged-tree failure streaks in `.scratch/hook-state.json` (`AAC_STOP_MAX_RETRIES`, default `3`: `PIVOT REQUIRED` on attempt 2, halts auto-continue on attempt 3, clears on pass). Writes bounded redacted tails (`<= 4 KB`) to `.scratch/last-gate.log`.
   - Synthetic mock exemptions cover test code (`*.test.*`, `*.spec.*`, `test_*.py`, `tests/`, `__tests__/`, `fixtures/`, `mocks/`) plus `*.md`, `hooks.json`, `package.json`, and `harness.json`. Secret scanning exempts **only** `*.md`, `*.example*`, and explicit project `exemptFiles` in `.agents/harness.json`.
3. **MCP Configuration (`.agents/mcp_config.example.json`)**:
   - `init`/`upgrade` install the template pair (`.agents/mcp_config.example.json`, `.agents/mcp.env.example`) as manifest-tracked files; copy the example to `.agents/mcp_config.json`, which stays gitignored.
   - Use private authentication settings or protected local environment variables. Keep credentials out of process arguments and committed configuration.
   - The optional GitHub MCP example uses GitHub-hosted Streamable HTTP (`serverUrl`) and limits discovery to read-only issue and pull request tools. Add the scoped PAT through Antigravity's private config and keep it outside repository history.
   - `.agents/mcp_config.json` and `.agents/mcp.env` are gitignored by the installer and repository.
4. **Installer Fail-Closed Parsing (`bin/cli.mjs`)**:
   - A malformed `.agents/hooks.json`, `.agents/.aac-manifest.json`, or `~/.gemini/config/config.json` aborts the operation with a non-zero exit code and a timestamped backup instead of being overwritten.
5. **Subagent Containment (`.agents/agents/*.md`)**:
   - All 6 custom subagents (`implementation-reviewer`, `adversarial-reviewer`, `security-auditor`, `architecture-planner`, `codebase-investigator`, `verification-runner`) run with `commandExecutionPolicy: sandbox` (never un-sandboxed `auto`), `mainAgent: false`, and read-only tools (`read_file`, `run_command`) omitting `write_file`/`edit_file` (`INV-006`).
   - `skills:` references resolve relative to `.agents/agents/` (`../skills/<name>`).
   - `tools` lists use only documented Antigravity tool names; an unmapped tool name can hang a subagent.
6. **Scheduled Sidecar (`.agents/sidecars/repo-health/sidecar.json`)**:
   - Supported on **Antigravity App** only (global sidecars under `~/.gemini/config/sidecars/`).
   - Disabled by default; requires explicit opt-in via `--with-sidecar --project-id <id>` and consumes AI credits when scheduled conversations run.
