# Antigravity and Gemini Helium research

Verified on December 21, 2026 against Antigravity CLI 1.6.1, official Google documentation, and the Nous Research Hermes Agent documentation.

## Decisions and evidence

| Surface | Primary-source finding | AAC implementation |
| :--- | :--- | :--- |
| Instructions and skills | Antigravity keeps workspace instructions active, indexes skill names/descriptions, and loads scoped rules and skill bodies on demand. [Rules](https://antigravity.google/docs/rules/), [Agent skills](https://antigravity.google/docs/skills/) | Keep ambiguity, security, reuse, and deterministic verification always active. Route to relevant index sections, rule bodies, and a shared review rubric. CI limits `AGENTS.md` to 3.5 KB. |
| Project context | Hermes picks the first supported project context file, then discovers nested contexts as needed. Antigravity combines discovered rules under its own platform rules. [Hermes context files](https://hermesagent.com/docs/user-guide/features/context-files), [Antigravity rules](https://antigravity.google/docs/rules/) | Keep a single workspace entry point and Antigravity-native scoped rules. Read current manifests and exports as evidence and open only needed index sections. |
| Session boundaries and memory | Hermes uses bounded durable memory, session history for on-demand recall, and context compression for active conversations. Antigravity persists injected hook messages and provides a native context checkpoint. [Hermes memory](https://hermesagent.com/docs/user-guide/features/memory), [Hermes sessions](https://hermesagent.com/docs/user-guide/sessions), [Native hooks](https://antigravity.google/docs/hooks/), [Compaction](https://antigravity.google/docs/commands/compact/) | Emit actionable startup hints, scope lookup to active lessons with verified provenance, and checkpoint task state before a session boundary. Keep transcripts and personal data out of project memory. |
| Ticket execution | Hermes Kanban unlocks dependents after parents complete and lets workers recover upstream decisions and completion evidence. [Hermes Kanban](https://hermesagent.com/docs/user-guide/features/kanban) | Keep the Git-backed DAG, validate declared statuses, and use a bounded candidate view for resume. Pass explicit contracts and acceptance criteria to isolated workers. |
| Models and tools | Helium is available across Antigravity surfaces. Google offers four thinking levels in Antigravity. Orchestrator can use Helium as executor. Custom agent models use tier aliases and the invocation tool selects by name. [Helium release](https://antigravity.google/blog/gemini-helium-in-google-antigravity/), [Model card](https://deepmind.google/models/model-cards/gemini-helium/), [Custom subagents](https://antigravity.google/docs/subagents/), [Tool contracts](https://antigravity.google/docs/hooks/#agent-collaboration) | Prefer Helium High for normal execution, use reasoning proportional to risk, and preserve the full Tier 2 rubric. Register separate Tier 1 and Tier 2 roles so model selection uses supported settings. |

Hermes supplies design patterns and Antigravity supplies the runtime. The implementation reuses the existing Node validator, Markdown files, native hooks, and CLI. No background service or second ticket database is required.

## Local smoke measurements

The installed CLI listed `gemini-helium-low`, `gemini-helium-medium`, `gemini-helium-high`, and `gemini-helium-xhigh`. The always-on file went from 4,448 to 3,260 UTF-8 bytes. This is a static size measurement.

Each row compares a single baseline run against one development-candidate run with Helium High, plan mode, a fresh conversation, and identical prompts across separate temporary workspaces. The package contains subsequent review fixes to state routing and validation. [CLI usage fields](https://antigravity.google/docs/cli/headless/)

| Workload | Input tokens (base → candidate) | Total tokens (base → candidate) | Result |
| :--- | ---: | ---: | :--- |
| Explain the auth/tenancy workflow | 17,373 → 16,943 | 22,267 → 19,588 | Both named the same gate categories, review lenses, and escalation behavior. The candidate also named the deterministic diff audit. |
| Resume synthetic sprint in review | 22,412 → 27,079 | 24,605 → 29,589 | Both found the active ticket and verification. The candidate confirmed the downstream blocker with an additional read where baseline reported it as unconfirmed. |

The measurements cover two smoke cases. Resume consumed more tokens while retrieving additional evidence. Larger context and tool-use effects require repeated, equal-evidence runs for an aggregate estimate. The deterministic tests exercise the exact resume query and hook payload without depending on model output.
