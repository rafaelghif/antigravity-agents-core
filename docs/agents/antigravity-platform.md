# Google Antigravity Platform Features & Best Practices Reference

Platform guidance for AAC. Verified against local `agy` CLI `1.6.4` and Antigravity App `v2.43.1` (public releases through December 24, 2026). [Antigravity changelog](https://antigravity.google/docs/changelog/)

---

## 1. Projects & Workspace Boundary Scoping

In Google Antigravity 2.0+, agents operate within **Projects** providing deep architectural boundaries and multi-repo support:

- **Native Git Worktrees**:
  - Direct support for background and subagent tasks in isolated worktree branches (`git worktree add`).
  - Ensures concurrent agent execution without colliding with the developer's active working tree.
- **Scoped Security Presets**:
  - `Default`: Sandboxed terminal commands with interactive approval gates for out-of-sandbox actions.
  - `Full machine`: Broadened filesystem access across directories for multi-repo builds.
  - `Unrestricted`: Minimal friction for fully trusted environments.
  - In-composer permissions preset picker allows switching presets per message.
- **Scoped & Persistent Permissions**:
  - Project-level permission grants persist across turns as the agent learns trusted operations over time.
- **Multi-Folder Project Mounts**:
  - Mount multiple directories in a single project to operate across related microservices or monorepos within one conversation.
- **Workspace Configuration Standard**:
  - `.agents/` is the workspace customization root (rules, skills, agents, hooks, plugins, `mcp_config.json`).
  - `<project>/.gemini/config.json` configures repository-level options such as `personal_customization_dir` (`people/{user}`), not general project settings.
- **Windows Subsystem for Linux (WSL)**:
  - Native WSL distribution integration allowing agents to execute directly within Linux environments on Windows machines.

---

## 2. Conversations Outside of Projects

- **Ephemeral Sessions**:
  - Start quick, one-off conversations outside of any project.
  - Sessions execute in an isolated local scratch folder with independent permissions while inheriting global defaults.

---

## 3. Automations & Session Compacting

- **Automations (formerly Scheduled Tasks)**:
  - Supports recurring triggers with minute-level precision as well as immediate on-demand runs via `Run Now`.
  - Guided setup with `Create with Prompt` allowing agents to construct automations conversationally.
  - Configurable model tiers: Flash Lite, Flash, or Pro.
- Inspect active context with `/context` and quota with `/usage` or `agy usage`. At a milestone, save a scoped `/handoff` if work will continue across context windows. Use `/compact [message]` for the same task and name the constraints and pending checks to preserve. Compaction updates the conversation checkpoint and leaves repository files alone. Resume the saved conversation for the same task or start a fresh one for unrelated work. [Context usage](https://antigravity.google/docs/cli/commands/context/), [Model quotas](https://antigravity.google/docs/cli/commands/usage/), [Compaction](https://antigravity.google/docs/commands/compact/), [CLI conversations](https://antigravity.google/docs/cli/conversations/)
- On recovery, match the task and Git ref, query one ticket with `validate-board.mjs --resume`, and check the handoff snapshot. The snapshot covers Git-visible staged and tracked changes plus bounded non-ignored untracked files. It excludes the two AAC handoff files so writing the note preserves its snapshot. Revalidate after ignored input, dependency or runtime changes, when the snapshot is unavailable, and when earlier evidence does not cover the pending action. Capture and compare at settled worktree states.

---

## 4. Secure by Default (Terminal Sandbox & Approvals)

- **Cross-Platform Sandboxing**:
  - Native file and network terminal sandboxing across Linux, macOS, and Windows.
- **Interactive Approval Gates & Permission Hierarchy**:
  - Evaluate permissions strictly as **`Deny > Ask > Allow`**. Use OS-level Terminal Sandbox and project `Deny` rules ahead of `.agents/` regex guards.
  - Commands running outside the isolated terminal sandbox require explicit user confirmation.
- **Workspace Trust Restricted Mode (App `v2.43.0+`)**:
  - Untrusted folders open in Restricted Mode and skip workspace hooks, MCP servers, and custom agents until the developer explicitly trusts the workspace. If AAC hooks appear silent, verify trust state first.
- **CLI Status Line Context % (CLI `1.5.30+`)**:
  - Enable `ctx %` in `/config` (or `statusLine`) to monitor live context window consumption before running `/compact` or opening a fresh ticket session.
- **Docked Interaction Prompts (v2.26+)**:
  - Question prompts (`ask_question`) and permission dialogs dock above the message composer instead of replacing it, allowing users to type or queue follow-up messages while review is pending.

---

## 5. Live Voice Transcription & Media Interactions

- **Real-Time Speech-to-Text (`Ctrl + M`)**:
  - Live transcription with smart cleanup: automatically removes filler words, stutters, and resolves spoken self-corrections.
  - Dual surface support: Prompt composer and inline artifact comments.
- **Native Document & Archive Support**:
  - Drag-and-drop support for Microsoft Office documents (.docx, .xlsx, .pptx) parsed natively by Gemini models.
  - Direct `.zip` archive extraction and processing.
- **Full-Screen Media Viewer**:
  - Pan/zoom for images, 2x playback speed, and frame-stepping navigation for videos.

---

## 6. JSON Lifecycle Hooks & Custom Agent Declarations

Intercept and enforce guardrails at critical agent execution lifecycle stages via `.agents/hooks.json` (workspace or global) or directly within custom agent frontmatter (`hooks:`):
- `SessionStart`: Attach brief startup hints once for a new conversation.
- `PreToolUse`: Intercept commands or file edits before execution (e.g., blocking dangerous git operations).
- `PostToolUse`: Validate tool execution output.
- `PreInvocation`: Set up preconditions before a model turn begins.
- `PostInvocation`: Inspect or audit generated model output.
- `Stop`: Quality gates and handoff reminders before session conclusion.

Native hooks exchange camel-case JSON on stdin/stdout and compare active tool names verbatim (`read_file`, `write_file`, `edit_file`; retired legacy names are not rewritten). Resolve workspace files through `workspacePaths`. The payload `cwd` describes the agent's command working directory. Compare `conversationId` and `rootConversationId` to skip irrelevant startup guidance in subagents when both fields are available. Injected system messages persist in the conversation, so AAC emits only actionable bootstrap hints via `.agents/session-start.cjs`. `PreToolUse` supports `decision: "force_ask"` (ignores cached "Always Allow") — AAC uses `force_ask` on critical Git, secret, and harness-config blocks (`timeout: 10` seconds) and preserves `payload.result` in `PostToolUse` (`post-edit.cjs`). Note that **user/workspace `PreToolUse` crashes, non-zero exits, missing binaries, invalid JSON, or timeouts fail open at the host layer**; only organization-required hooks fail closed. [Native hook contract](https://antigravity.google/docs/hooks/)

---

## 7. Subagent Orchestration & Direct Messaging

- **Direct Subagent Messaging**:
  - Send messages directly to background subagents from the message box without routing through the coordinator agent.
- **Live Status Cards**:
  - Subagents appear as live conversation cards showing running, waiting, and completed states with stop controls and attention indicators.
- **Browser Subagent (`/browser`)**:
  - Dedicated browser automation via Chrome DevTools MCP (DOM inspection, network analysis, console auditing).
  - Video session recording (WebM) for reproducible test verification.

---

## 8. Remote Control (`https://antigravity.google.com`)

- **Untethered Mobility**:
  - Drive and monitor desktop sessions from mobile or remote browsers.
- **Local Context Retained**:
  - Preserves host workstation toolchains, credentials, and active worktrees.
- **Proactive Push Notifications**:
  - Instant browser notifications on task completion or human approval gates.

---

## 9. Integrated Terminal & VCS Review Panel

- **Integrated Sidebar Terminal**:
  - Toggle terminal pane quickly via `Ctrl`/`Cmd` + `` ` ``.
- **VCS Review Panel**:
  - Category-based diff inspections: Uncommitted diffs, Branch diffs, and Agent tool-edit diffs.
  - File-level staging, unstaging, and discarding.
  - AI-assisted commit message generation adhering to Conventional Commits.

---

## 10. Token Budgeting & Architecture Isolation

- **20,000-Token Rules Budget**:
  - Rules receive an isolated budget preventing them from crowding out skills, subagents, or MCP tools.
  - Over-budget rules are included by reference (file path + description) for on-demand loading.
- **Planning Mode (`/plan`)**:
  - Formulate structured implementation plan artifacts before touching code.
  - Configurable Plan Review Policy: `always-proceed`, `agent-decides`, or `skip`.

---

## 11. Core Engineering Best Practices

1. **Explore -> Plan -> Execute Loop**:
   - Explore manifests, topology, and execution flows before touching code.
   - For non-trivial changes, formulate a structured implementation plan artifact for review before applying code edits.
2. **Automated Verification Discipline**:
   - Non-trivial logic must leave runnable tests behind.
   - Always run local verification suites (`npm test`, build scripts) before declaring completion.
3. **Strategic Context Enrichment**:
   - Use `@` mentions for files and rule references.
   - Keep the active ticket, exact file ranges and relevant decisions in view. Use short tool results and save full logs outside the model context. Keep global rules and workspace instructions focused, and disable unused MCP servers if `/context` shows their definitions consuming significant space. [Context usage](https://antigravity.google/docs/cli/commands/context/), [Customization discovery](https://antigravity.google/docs/customization-discovery/)
4. **One main agent per ticket queue**.
   - Use `/implement` sequentially in the same conversation while contracts remain relevant. Apply the review lenses to the local diff and finish verification before selecting the next ticket. AAC ships its legacy `/wave-execute` compatibility skill hidden from the `/` menu via `disable-slash-command: true`. Existing sprint boards still validate. [Custom subagents](https://antigravity.google/docs/subagents/)

---

## 12. Gemini Helium and model routing

Google introduced Gemini Helium in Antigravity on December 18, 2026. It is available on Free, Plus and Pro, and offers Low, Medium, High (default), and Extra. The Antigravity model page lists a context window up to 512K for Helium. Check the current usage and model picker for your account, or use an ID returned by `agy models` with `--model`. [Helium release](https://antigravity.google/blog/gemini-helium-in-google-antigravity/), [Antigravity model availability](https://antigravity.google/docs/models/), [Plans](https://antigravity.google/docs/plans/)

| Work | Suggested starting point |
| :--- | :--- |
| Scoped file lookup or deterministic checks | Direct tools, or Helium Low/Medium for a bounded investigation with a verifiable answer |
| Normal implementation and integration | Helium High plus the package's verification and risk-based review |
| Cross-module design or high-risk review | Helium Extra High or a stronger parent model offered by your account. Keep the full security and architecture review. |

The workflow runs on one Helium conversation (or **Antigravity Orchestrator**: Neon/Carbon read-only planner + Helium executor + automatic 2-fail re-plan when selected). For explicitly requested independent review, pass the reviewer a bounded diff, acceptance criteria and check results. On high-stakes Tier 2 diffs when explicitly requested, you may also pair a cross-model `@verifier` via `/swarm` (single-agent in-session review remains the default). Custom agents use `flash`, `inherit`, and `pro` in frontmatter: `adversarial-reviewer`, `security-auditor`, and `architecture-planner` pin `model: pro`, `implementation-reviewer` uses `model: inherit`, and `codebase-investigator` / `verification-runner` stay on `model: flash` with `excludeDefaultComponents: true` and explicit `send_message` in `tools`. For enterprise deployments, combine `.agents/` with organization-level controls in Gemini Enterprise (MCP allowlists, sandbox presets, model allowlists, or `admin_settings.json` via MDM). [Custom subagent schema](https://antigravity.google/docs/subagents/), [Native tool contract](https://antigravity.google/docs/hooks/#agent-collaboration)

### Reproducible Eval Rubric & Matched Headless Benchmarks

No live benchmark score is claimed without running a matched session; measure any future `AGENTS.md`, rule, or skill change offline with:

1. **Fixed Fixture & Fresh Sessions**: Run the exact same prompt, repo commit, model, plugins, and permissions in fresh sessions (`agy -p ... --output-format json`).
2. **Core Metrics**:
   - Task pass rate (all EARS `acceptance[]` + real test exit codes)
   - Tool calls per completed ticket (including sprint bookkeeping calls)
   - `usage.input_tokens`, `output_tokens`, `thinking_tokens`, `cache_read_tokens`, and elapsed time
   - Hook false positives / bypassed critical blocks (`force_ask` vs `ask` audit)
3. **Repeatability**: Repeat representative tasks before generalizing from a single smoke run. [Headless CLI output](https://antigravity.google/docs/cli/headless/), [Context guidance](https://antigravity.google/docs/learn/context-and-tokens/)

### Manual Global Skill Hygiene (`~/.agents/skills/`)

AAC never mutates files outside the target repository. Because workspace skills and global skills share the **20,000-token customization budget**, manually audit `~/.agents/skills/` for shadowed duplicates or unrelated verbose skills (e.g., overlapping workflow skills or duplicate pre-commit/guardrail packs) and note that Antigravity's official frontmatter flag to hide slash menu clutter is `disable-slash-command: true`.

---

## 13. Customization Discovery Contracts (Verified File Layout)

| Customization | Workspace path | Global path | Scan depth |
| :--- | :--- | :--- | :--- |
| Rules | `.agents/rules/*.md`, `AGENTS.md`, `.agents/AGENTS.md` | `~/.gemini/config/rules/*.md`, `~/.gemini/AGENTS.md` | One level only |
| Skills | `.agents/skills/<name>/SKILL.md` | `~/.gemini/config/skills/<name>/SKILL.md` | Skill folder directly inside `skills/` |
| Custom agents | `.agents/agents/<name>.md` or `.agents/agents/<name>/agent.md` | `~/.gemini/config/agents/...` | One level only |
| Hooks | `.agents/hooks.json` | `~/.gemini/config/hooks.json` | File |
| MCP | `.agents/mcp_config.json` | `~/.gemini/config/mcp_config.json` | File |
| Plugins | `.agents/plugins/<plugin>/plugin.json` | `~/.gemini/config/plugins/...` | One level |

Nested rules or skills are ignored unless registered in a discovery manifest (`rules.json`, `skills.json`, `agents.json`, `plugins.json`) under `.agents/`. Rules are cumulative and never replace each other; skills and agents resolve conflicts by priority (personal folder → workspace → global → built-in).

Rules versus skills: a **rule** states a constraint or invariant; a **skill** packages a multi-step workflow. Antigravity injects `always_on` rule bodies every turn, `model_decision` rules as path + description pointers, `glob` rules when matching files are touched, and `manual` rules only when `@`-mentioned (note: `agy` CLI does not support `@`-rule mentions, so AAC ships `release-audit.md` as `trigger: model_decision`). Keep each rule under 24 KB; the aggregate always-on budget is 20,000 tokens.

---

## 14. MCP Credential Hygiene

`mcp_config.json` supports `command`/`args`/`env` for local Stdio servers and `serverUrl` (canonical Streamable HTTP, with `url` also accepted) for remote servers, plus `cwd`, `timeoutSeconds`, `disabled`, `enabledTools`, and `disabledTools`. Note that legacy HTTP+SSE transport (`/sse`) is unsupported; remote servers must expose a Streamable HTTP endpoint (`/mcp`) or connect via a stdio bridge (`mcp-remote`).

- Put secrets in `env`, never in `args` or `headers` committed to the repository: command-line arguments appear in process listings (`ps`, `/proc/<pid>/cmdline`) and shell history.
- The optional [GitHub MCP example](../../.agents/mcp_config.example.json) uses GitHub-hosted Streamable HTTP. Add authentication through Antigravity's private settings and use a narrowly scoped token. [GitHub's Antigravity guide](https://github.com/github/github-mcp-server/blob/main/docs/installation-guides/install-antigravity.md)
- Pin third-party server packages/images instead of running `npx -y <latest>` or a floating Docker tag in production.
- Treat MCP tool output as untrusted input: server responses can carry prompt-injection payloads, so never auto-approve `mcp(*)` globally.

## Measuring resume cost

Use the [handoff comparison protocol](../../.agents/skills/handoff/SKILL.md) for paired cold and compacted runs. Keep host token counts separate from file payload estimates. A changed MCP tool set needs its own baseline.

## Hook verification boundaries

When the wrapper runs, malformed or oversized input, module load errors and invalid decisions produce a single redacted `deny` response with exit 0. Normal allow, ask, force_ask and deny decisions pass through. Host failures remain subject to the [Antigravity hook contract](https://antigravity.google/docs/hooks/).

Stop with fullyIdle=false invalidates cached evidence and requests one recheck after background work settles. A missing flag uses the legacy verification path. Cancellation and active continuation end the loop without attesting to success. The shared budget defaults to 60 seconds, caps at 110 seconds and reserves cleanup time before the 120-second host limit. Failure or timeout means incomplete verification. Run the full suite directly when it exceeds the budget. Never substitute a subset or reuse a timed-out result.
