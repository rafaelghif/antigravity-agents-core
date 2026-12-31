# Security Policy & Threat Model

## Supported Versions

| Version | Supported |
| :--- | :--- |
| `7.x` (`7.2.0`) | ✅ Yes |
| `< 7.0` | ❌ No |

## Reporting a Vulnerability

Report security issues privately to `business.rafaelghifari@gmail.com`. Do not open public issues for unpatched vulnerabilities.

## Trust Boundaries & Runtime Controls

1. **Non-Destructive Installer (`bin/cli.mjs`, `install.sh`, `install.ps1`)**:
   - `install.sh` and `install.ps1` only resolve `bin/cli.mjs` and delegate every write to it. Both require Node.js >= 22 and fail fast otherwise.
   - Downloads default to pinned tag `v7.2.0` (prefer `npx @rafaelghif/aac-core@7.2.0 init` for npm registry integrity). Both installers enforce HTTPS/TLS 1.2 + timeouts, validate archive extraction (`--no-same-owner` in `install.sh`, Zip-Slip entry checks in `install.ps1`), and support optional SHA-256 verification via `AAC_SHA256`.
   - Generates target `CONTEXT.md` from `.agents/skills/index-project/resources/context-template.md`, keeping `.agents/memory/` and `.agents/harness.json` unmanaged and excluded from the published npm tarball.
   - Tracks SHA-256 hashes of managed files in `.agents/.aac-manifest.json` (mode `0600`). Backups and `~/.gemini/config/config.json` writes use atomic `wx` temp files with random suffixes and mode `0600`.
   - `resolveManagedPath`, `atomicWrite`, `backupFile`, `upgrade`, `uninstall`, and `doctor` enforce `realpathSync.native` containment, reject symlink segments and dangling symlinks, and never read or copy through symlinks.
   - `upgrade` preserves user-modified managed files (writing incoming updates to `<file>.aac-new`) unless `--force` is passed; `uninstall` removes only verified AAC-managed paths (`AGENTS.md`, managed `.agents/*.cjs`/examples, and `.agents/{rules,skills,agents,sidecars,harness-presets}/...`) plus AAC-owned hook entries from `.agents/hooks.json`.
   - `doctor` treats missing/escaping/malformed manifest items as `fail`, reports user-modified managed files as `warn` (consistent with `upgrade` preservation), and **never** executes `initCommand` without explicit `--run-init`.
2. **Cross-Platform Lifecycle Hooks (`.agents/hooks.json`)**:
   - Launches `node ./run-hook.cjs` from the directory containing `hooks.json`. The runner loads AAC modules beside the active config and uses event workspace paths to select the target for policy checks and diagnostics.
   - Malformed `PreToolUse` payloads or missing guard modules return `decision: "deny"` (fail-closed at script layer). Note: at the Antigravity host layer, user/workspace hook crashes or timeouts fail open — only org-required hooks fail closed.
   - `lifecycle-session-bootstrap` (`session-start.cjs`) reads `.agents/memory/sprint/` and `CONTEXT.md` with `O_NOFOLLOW | O_NONBLOCK` header probes (`64 KiB`), checks `CODEMAP.md` manifest drift (CRLF-normalized), prioritizes the current ticket brief and ignores stale or wrong-base `.scratch/handoff.md` (`AAC_SCRATCH_HANDOFF_MAX_AGE_DAYS`, default `14`), and supports `AAC_PERSONA=neutral`.
   - `git-destructive-guard` (`git-guard.cjs`) is a **defense-in-depth guardrail** (not a sandbox boundary — rely on Antigravity Terminal Sandbox `Deny > Ask > Allow` for enforcement). In default `strict` mode (`AAC_GIT_GUARD_MODE=legacy` opts out to protected-branch pushes only), it returns `decision: "force_ask"` for missing/non-string `CommandLine`, quoted/aliased flags, `git -c alias.*`/`core.hooksPath`, `$(...)`/backticks/subshells/`bash -c --`/`cmd /c`/`powershell -EncodedCommand`/inline interpreter `git` calls, protected-branch pushes (including `+ref` force refspecs), `:ref`/`--delete`/`--all`/`--mirror`/`--prune`, `--force`/`-f`/`-uf`, `reset --hard/--merge`, `clean -fd`, `branch -D`/`-d -f` on protected branches, `restore .`, `checkout -f/.`, `switch --discard-changes`/`-C <protected>`, `stash clear/drop`, `update-ref -d <protected>`, and `config core.hooksPath`.
   - `production-no-mock-guard` (`policy-rules.cjs`) scans `CodeContent`, `ReplacementContent`, `Edits[].Replacement`, and `ReplacementChunks[].ReplacementContent` (never raw `JSON.stringify` of chunks). Loads `.agents/harness.json` **before** `.md` short-circuit so malformed config always fails closed (`force_ask`). Secret rules (non-echoing `force_ask`, `<REDACTED:<rule>>`) exempt only `*.md`, `.env.example`, non-executable `*.example.{json,yaml,yml,toml,ini,conf,cfg,txt,env}`, and symlink-resolved `exemptFiles` — code files like `src/foo.example.ts` are **always** scanned. Synthetic mocks/stubs and polyglot test tampering emit `decision: "ask"`. Warn-first v7 sensors (`sqlGuard`, `prodConsole`, `localhostUrl`) emit `decision: "ask"` in `warn` mode and `force_ask` in `strict` mode. Opt-in `AAC_HOOK_AUDIT_LOG=1` writes sanitized metadata to `.scratch/hook-audit.jsonl` with `.scratch/` containment, `O_NOFOLLOW | O_NONBLOCK`, and 512 KiB rotation.
   - `post-command-output-filter` (`post-command.cjs`) redacts secrets with the shared `policy-rules.cjs` rules before returning output or spilling to `.scratch/last-cmd.log` (`<= 512 KB`, mode `0600`, containment-checked). Outputs exceeding `4 MB` are suppressed with a bounded notice (never passed through unredacted).
   - `post-edit-backpressure` (`post-edit.cjs`) checks symlink containment, runs syntax checks under a `3,000 ms` timeout (Python uses isolated mode `python3 -I -B -c` to block CWD `ast.py` hijacks), appends redacted syntax/drift/warn-sensor/sprint notices to `overwriteResult` (preserving original result text), and stays quiet when valid.
   - `quality-gate-stop-sensor` (`stop-quality.cjs`) runs discovered manifest checks and `.agents/harness.json` `gates`/`arch` under one shared deadline, strips sensitive host credentials (`NPM_TOKEN`, `GH_TOKEN`, `GITHUB_PERSONAL_ACCESS_TOKEN`, `AWS_*`, `OPENAI_API_KEY`, `ANTHROPIC_API_KEY`) from child env, enforces `staleIndex: "strict"` via `scan-repo.mjs --root <repoRoot> --check-stale`, verifies `.scratch/` containment with random `wx` temp writes, tracks retry streaks in `.scratch/hook-state.json` (`AAC_STOP_MAX_RETRIES`, default `3`), and writes redacted failure tails (`<= 4 KB`) to `.scratch/last-gate.log`.
3. **Untrusted Repository Threat Model**:
   - **Open only trusted repositories with Workspace Trust enabled.** Workspace-defined `.agents/harness.json` commands (`gates`, `arch`, `syntax`), project test runners, `./gradlew`/`./mvnw`, and `doctor --run-init` execute arbitrary repo-configured commands.
   - `doctor` skips `initCommand` unless `--run-init` is explicitly passed; both `doctor --run-init` and `stop-quality.cjs` scrub common credential env vars before spawning commands and reject Windows shell metacharacters (`;&|`$<>%\r\n^"!()`).
   - `AAC_SKIP_STOP_TEST` and `AAC_GIT_GUARD_MODE=legacy` intentionally relax local guardrails and should never be set persistently in CI or untrusted sessions.
4. **MCP Configuration (`.agents/mcp_config.example.json`)**:
   - Templates are manifest-tracked; workspace copies (`.agents/mcp_config.json`, `.agents/mcp.env`) are gitignored. Prefer Antigravity's private global MCP config or protected env vars over placing PATs in workspace JSON; restrict local credential files to mode `0600`.
   - The GitHub MCP example uses Streamable HTTP with `X-MCP-Readonly: "true"` and scoped `X-MCP-Toolsets: "issues,pull_requests"`.
5. **Installer Fail-Closed Parsing (`bin/cli.mjs`)**:
   - Malformed `.agents/hooks.json`, `.agents/.aac-manifest.json`, or `~/.gemini/config/config.json` (including array roots or forbidden `__proto__`/`constructor`/`prototype` keys) abort with a non-zero exit code and a timestamped `0600` backup.
6. **Subagent Containment (`.agents/agents/*.md`)**:
   - All 6 custom subagents run with `commandExecutionPolicy: sandbox`, `mainAgent: false`, and omit `write_file`/`edit_file` (`INV-006`). The 4 reviewer/planner agents declare `read_file` and `run_command`; the 2 `flash` workers (`codebase-investigator`, `verification-runner`) also declare `send_message` with `excludeDefaultComponents: true`.
7. **Scheduled Sidecar (`.agents/sidecars/repo-health/sidecar.json`)**:
   - Supported on **Antigravity App** only and disabled by default (`--with-sidecar --project-id <id>` required). The native scheduler uses its default restart policy. Unattended scheduled prompts reading `git status` and `.scratch/handoff.md` carry indirect prompt-injection risk on untrusted repos and consume AI credits.
