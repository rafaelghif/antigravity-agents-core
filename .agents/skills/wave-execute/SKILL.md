---
name: wave-execute
description: Runs authorized waves of disjoint tickets in isolated Git worktrees with verification and bounded review.
---

# Wave Execute (Orchestrator-Worker, Blackboard & Bounded Single-Critic Loop)

Execute an authorized wave using isolated Git worktrees (`Workspace: "branch"`), compact Blackboard handoffs, and a bounded review loop.

## Decision tree

1. **Are there `>= 2` unblocked `ready` tickets in the active Wave?**
   - **No** → Do **not** spawn a swarm; run `/implement` directly.
   - **Yes** → Step 2.
2. **Are `Exact File Touchpoints` disjoint across candidate tickets?**
   - **No** → Serialize overlapping tickets via `/implement`.
   - **Yes** → Execute `ST-002` below.

## Wave state machine (`ST-002`)

`WavePending` → `WaveDispatched` → `WaveIntegrating` → `WaveVerified` (or `WaveBlocked`)

1. **`WavePending` (Preflight)**:
   - Run `node .agents/skills/to-tickets/scripts/validate-board.mjs .agents/memory/sprint/SPRINT.md --next` (`exit 0`).
   - Confirm the worker can access the ticket and prerequisites at the base ref. Include a short contract and acceptance criteria in the prompt if the parent has uncommitted ticket edits. Set the ticket and board row to `in-progress` after dispatch succeeds.
2. **`WaveDispatched` (Parallel Workers + Blackboard)**:
   - Invoke one worker per disjoint ticket via `invoke_subagent` with `TypeName: "self"`, `Workspace: "branch"`, a concise `Role`, and the ticket assignment in `Prompt`. Pass the ticket path, base ref, read/write scope and verification command. The parent owns the sprint board and handoff.
   - **Blackboard Protocol**: Workers read their ticket and only the needed upstream decisions and target files. They return the worktree location, changed files (including new files), verification evidence, changed contracts and blockers. Capture changes before the worker's worktree is cleaned up.
   - **Fallback**: If the host lacks isolated worktrees or the parent cannot inspect worker changes, use `/implement` sequentially.
3. **`WaveIntegrating` (Merge & Bounded Critic Loop)**:
   - Integrate verified worker changes sequentially and confirm every supplied file was included. Run `audit-diff.mjs` and the verification suite once per integrated revision.
   - **Bounded Critic Loop (`max 2` rounds)**: Mark integrated tickets `in-review`. Apply `/code-review` at the highest risk in the batch. Route blocking findings to the responsible worker. If still blocked after two rounds, set `WaveBlocked` and call `ask_question`.
4. **`WaveVerified` (Unblock & Compact Handover)**:
   - Mark completed tickets `done`, **immediately unblock** downstream `blocked` → `ready` tickets, update `CONTEXT.md`/`.agents/memory/LESSONS.md` only when needed, overwrite compact `.agents/memory/sprint/HANDOFF.md` (`/handoff`), and stop.
