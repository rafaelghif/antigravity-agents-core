---
name: handoff
description: Checkpoints unfinished work or sprint completion with a scoped resume path and verified evidence.
---

# Handoff (Compact Cross-Session & Cross-Machine Continuity)

Use the [handoff template](resources/handoff-template.md) at a verified milestone, before pausing, or before compacting unfinished work. Target at most 450 tokens. Record open decisions and pending checks even when there is no passing evidence yet.

## Decision tree

1. **Sprint checkpoint?** Sync ticket and board status first, then replace `.agents/memory/sprint/HANDOFF.md`. The board lists the queue. The ticket owns dependencies, acceptance criteria and completed checks.
2. **Ad-hoc pause?** Replace `.scratch/handoff.md` locally. Include the task, branch and full Git base, and flag uncommitted work. Keep scratch out of commits.
3. **Completed or unrelated?** Record sprint completion if applicable. Resume only a checkpoint matching the current user's goal and worktree.

## Workflow
1. Record the next action, exact read scope and approved constraints. Link evidence and decisions. Keep raw logs, transcripts and sensitive values out of handoffs. To reuse a pending ticket's checks across sessions, capture after setting its phase, before running the checks. Compare again before writing the handoff and store passing evidence there only when current. If verification inputs changed or their state is uncertain, mark affected checks pending. Transfer final evidence to the ticket on completion.
2. On resume, confirm the task, ref and board status. For an unscoped sprint resume, use `validate-board.mjs --resume` and open one ticket. Apply the handoff's `Read ONLY` scope where it matches. Verify its snapshot before treating checks as current. If the snapshot is missing, stale or unavailable, recover decisions from their sources and rerun affected gates before sign-off. Changes to ignored inputs, runtime or dependencies also invalidate affected checks.
3. Native `/compact` is a conversation checkpoint. Write the repository handoff first when unfinished work would be hard to reconstruct. Keep the same conversation for the same task, or start fresh for unrelated work. After compaction, revisit only the task constraints, current state and pending verification.

Run from inside the repository (resolves repository root automatically; includes Node runtime version and excludes `.scratch/last-gate.log` and `.scratch/hook-audit.jsonl`):

```sh
node .agents/skills/handoff/scripts/checkpoint.mjs             # capture: prints one snapshot ID
node .agents/skills/handoff/scripts/checkpoint.mjs '<snapshot-id>' # exit 0 current, 1 stale, 2 unavailable
```

Note: `checkpoint.mjs` snapshots verify recorded handoff evidence (separate from `Stop`'s `aac-stop-cache.json`). Keep handoffs concise (`<= 2 KB` / `~450` tokens).
