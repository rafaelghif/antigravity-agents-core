---
name: handoff
description: Checkpoints unfinished work or sprint completion with a scoped resume path and verified evidence.
---

# Handoff (Compact Cross-Session & Cross-Machine Continuity)

Use the [handoff template](resources/handoff-template.md) at a ticket checkpoint, planned session switch, or before compacting if unfinished work could be lost. Target at most 450 tokens.

## Decision tree

1. **Sprint checkpoint?** Sync ticket and board state from verification and review, then overwrite `.agents/memory/sprint/HANDOFF.md`. Unblock dependents only after all dependencies are done. Clear a scratch handoff only if it described the same work and has been superseded.
2. **Local ad-hoc pause?** Overwrite `.scratch/handoff.md`. Label uncommitted files as local and record the branch/ref needed to identify them. Track sprint handoffs in Git when authorized.
3. **Completed with no next action?** Record completion and evidence. An unrelated new task can start without opening the checkpoint.

## Workflow
1. Check `git status -sb` and `git rev-parse --short HEAD`. Reference the ticket and evidence, record only the downstream contracts, relevant dead ends and next action. Include config names only and redact values. Let Git and the board supply history and the live queue.
2. On resume, match the handoff to the requested work and verify the ref and ticket status. Use `validate-board.mjs --resume` when a current ticket or queue is needed. Open only the selected ticket. A `ready` ticket starts `/implement`. An `in-progress` ticket continues at its last checkpoint. An `in-review` ticket resumes pending verification, review or remediation. Expand to the relevant spec section if evidence is missing or stale.
3. Use native `/compact` to continue the current conversation with a specific focus. Start a fresh session for unrelated work or after a checkpoint when old context is no longer useful.
