---
name: wave-execute
description: Runs 2+ disjoint ready Wave tickets in parallel worktrees (workspace share) with Blackboard and bounded review.
---

# Wave Execute (Orchestrator-Worker, Blackboard & Bounded Single-Critic Loop)

Execute **independent `ready` tickets within one Wave** (`.agents/memory/sprint/SPRINT.md`) concurrently using isolated worktrees (`workspace: "share"`), compact **Blackboard** summaries, and a **Bounded Critic Loop** (`max 2` rounds).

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
   - Flip dispatched tickets to `in-progress` in `SPRINT.md` and `tickets/<NN>-*.md`.
2. **`WaveDispatched` (Parallel Workers + Blackboard)**:
   - Spawn one worker per disjoint ticket via `swarm` (`action: "add"`, `workspace: "share"`) or `run_workflow` (`parallel`, `workspace: "share"`).
   - **Blackboard Protocol**: Each worker reads only `HANDOFF.md` + its ticket + target files, executes `/implement` Phases 1–2, and returns a compact ledger (changed files, new seams/env keys, `audit-diff.mjs` + test status, dead ends).
   - **Fallback**: If parallel tools are unavailable, run `/implement` sequentially.
3. **`WaveIntegrating` (Merge & Bounded Critic Loop)**:
   - Merge worker diffs sequentially; run `audit-diff.mjs` + verification suite **once per integration batch** (use `verification-runner` only if output is noisy/multi-package).
   - **Bounded Critic Loop (`max 2` rounds)**: Apply `/code-review` risk tiers (Tier 0: 0 reviewers; Tier 1: 1 `adversarial-reviewer` `flash`; Tier 2: 1 `adversarial-reviewer` `inherit` multi-lens). Route only `🔴 Blocking` findings back; if still blocked after `2` rounds, set `WaveBlocked` and call `ask_question`.
4. **`WaveVerified` (Unblock & Compact Handover)**:
   - Mark completed tickets `done`, **immediately unblock** downstream `blocked` → `ready` tickets, update `CONTEXT.md`/`.agents/memory/LESSONS.md` only when needed, overwrite compact `.agents/memory/sprint/HANDOFF.md` (`/handoff`), and stop.
