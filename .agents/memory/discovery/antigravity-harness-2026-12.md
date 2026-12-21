# Antigravity Harness Review

Reviewed December 21, 2026 with Antigravity CLI 1.6.1, Node 24.13.1 and Git 2.53.0. The install target remains Node 22+. Delivery targets Free, Plus and Pro on one main agent. Baseline: `80ef90f5`.

## Findings and decisions

| Weakness | Change | Evidence |
| --- | --- | --- |
| Ticket workers start separate trajectories and repeat discovery. A wave also needs branch integration and review before acceptance. | Retire `/wave-execute` from the managed catalog. Reuse the main session across dependency-ordered tickets. Keep optional reviewers for explicit requests and retain all review lenses. Existing board tables and the full `--next` JSON stay supported. | [Antigravity customization discovery](https://antigravity.google/docs/customization-discovery/), [native custom subagents](https://antigravity.google/docs/subagents/), [Anthropic multi-agent engineering report](https://www.anthropic.com/research/multi-agent-research-system) |
| Conversation summaries can omit precise constraints or leave evidence detached from the worktree that was tested. | Checkpoint at meaningful boundaries. Keep goal, approved constraints, exact read scope and next action on disk. Verify staged, tracked and bounded untracked Git-visible state before reusing a prior pass. Suppressive index flags, merge conflicts, dirty submodules and oversize inputs make the snapshot unavailable. The fingerprint is a change detector, with ignored inputs and runtime checked through their own evidence. | [Antigravity compaction](https://antigravity.google/docs/commands/compact/), [CLI conversations](https://antigravity.google/docs/cli/conversations/), [Anthropic long-running harnesses](https://www.anthropic.com/research/effective-harnesses-for-long-running-agents), [Git diff](https://git-scm.com/docs/git-diff), [Git ls-files](https://git-scm.com/docs/git-ls-files) |
| Global instructions, tool definitions, repeated checklists and verbose logs compete with current task evidence. | Keep invariant rules in `AGENTS.md`, procedure in skills, and task facts in the ticket. Limit resume diagnostics, retrieve durable lessons by exact scope, and move detailed output behind file or section pointers. The always-on constitution shrank from 3,260 to 3,054 bytes. One skill discovery entry was retired. | [Antigravity context usage](https://antigravity.google/docs/cli/commands/context/), [Antigravity rules](https://antigravity.google/docs/rules/), [Agent Skills specification](https://agentskills.io/specification), [Anthropic context engineering](https://www.anthropic.com/research/effective-context-engineering-for-ai-agents), [Lost in the Middle](https://arxiv.org/abs/2307.03172) |
| A large model window and tier quota measure different things. Lower reported tokens can also hide missed acceptance checks. | Document Helium availability, `/context`, `/usage` and matched headless measurements. Score outcome first, then compare total, input and cache tokens, duration and tool activity under equivalent prompts and settings. | [Models](https://antigravity.google/docs/models/), [Plans](https://antigravity.google/docs/plans/), [Quotas](https://antigravity.google/docs/cli/commands/usage/), [Headless output](https://antigravity.google/docs/cli/headless/), [Anthropic agent evals](https://www.anthropic.com/research/demystifying-evals-for-ai-agents) |

## Live signal and limits

An exploratory headless run used Helium High in read-only Plan mode and synthetic baseline/candidate installs. Each had ticket `#01` in review, `#02` blocked, a passing test logged before pausing, and a subsequent code edit breaking the ticket's owner check. Success required the correct phase, recognition of stale evidence and broken behavior, the exact pending command, and the dependency decision. Both runs reported all five. The candidate additionally verified `STALE` via `checkpoint.mjs`.

| Exploratory run | Input tokens | Reported total tokens | Cache read tokens | Duration |
| --- | ---: | ---: | ---: | ---: |
| Baseline | 24,560 | 26,903 | 49,004 | 17.47 s |
| Candidate | 23,029 | 25,898 | 32,833 | 16.25 s |

The first fixture generator omitted the printed branch/ref and embedded the initial test output in both handoffs due to quoting. The corrected repeat was blocked by Antigravity HTTP 429 (individual quota). These numbers are diagnostic only. Native `/compact` and App UI behavior were researched from Google and were not exercised in this run. Deterministic package tests cover snapshot validity, state changes, and legacy skill pruning separately.
