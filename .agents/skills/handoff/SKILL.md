---
name: handoff
description: Checkpoints unfinished work or sprint completion with a scoped resume path and verified evidence. Don't use for durable rules or lessons; use self-learn or /learn.
---

# Handoff (Compact Cross-Session & Cross-Machine Continuity)

Use the [handoff template](resources/handoff-template.md) at a verified milestone, before pausing, or before compacting unfinished work. Target at most 450 tokens. Record open decisions and pending checks even when there is no passing evidence yet.

## Decision tree

Replace the current handoff on task change. Cap it at 2048 UTF-8 bytes including headings. Link historical proof from the ticket and drop completed instructions. Compare branch, base SHA and goal before applying any note. On mismatch discard its actions and mark checks pending. For a sprint use the first actionable --resume candidate, its --brief and only the last 1-3 relevant progress rows. Stop on invalid state or blockers. Ignore scratch during sprint work.

1. **Sprint checkpoint?** Sync ticket and board status first, then replace `.agents/memory/sprint/HANDOFF.md`. The board lists the queue. The ticket owns dependencies, acceptance criteria and completed checks.
2. **Ad-hoc pause?** Replace `.scratch/handoff.md` locally. Include the task, branch and full Git base, and flag uncommitted work. Keep scratch out of commits.
3. **Completed or unrelated?** Record sprint completion if applicable. Resume only a checkpoint matching the current user's goal and worktree.

## Workflow
1. Record exact progress (`Completed`, `In Progress`, `Not Started`), verbatim constraints & `Do Not Touch`, files changed, falsified approaches, exact verification status (`PASS`/`FAIL`/`PENDING` + exit code), and **one concrete `Next Action`**. Keep raw logs, transcripts, and sensitive values out of handoffs. To reuse a pending ticket's checks across sessions, capture after setting its phase, before running the checks. Compare again before writing the handoff and store passing evidence there only when current. If verification inputs changed or their state is uncertain, mark affected checks pending. Transfer final evidence to the ticket on completion.
2. On resume, run the boot ritual: (a) check `git status -sb` + recent commits, (b) validate `STATE.json` with `validate-board.mjs .agents/memory/sprint/STATE.json --check-locks` (when tracked in Git), (c) run `--brief=#<ID>` for the active ticket, and (d) read the last 1–3 entries of `.agents/memory/sprint/PROGRESS.md` ([template](resources/progress-template.md)). Apply the handoff's `Read ONLY` scope and verify its `checkpoint.mjs` snapshot before treating earlier checks as current. If missing, stale, or unavailable, rerun affected gates before sign-off.
3. Native `/compact` is a conversation checkpoint. Write the repository handoff first when unfinished work would be hard to reconstruct. Keep the same conversation for the same task, or start fresh for unrelated work. After compaction, revisit only the task constraints, current state and pending verification.

Run from inside the repository (resolves repository root automatically; includes Node runtime version and excludes `.scratch/last-gate.log` and `.scratch/hook-audit.jsonl`):

```sh
node .agents/skills/handoff/scripts/checkpoint.mjs             # capture: prints one snapshot ID
node .agents/skills/handoff/scripts/checkpoint.mjs '<snapshot-id>' # exit 0 current, 1 stale, 2 unavailable
```

Note: `checkpoint.mjs` snapshots verify recorded handoff evidence (separate from `Stop`'s `aac-stop-cache.json`). Keep handoffs concise (`<= 2 KB` / `~450` tokens).

## On-demand context

Use the selected brief and matching progress tail as the working context. Carry the current goal, exact locked constraints and acceptance criteria, blockers, pending checks and next action. Expand only references needed for that action.

Look up a missing decision or prior fix by decision ID, failing check or affected symbol. Open only the matching spec, decision record or `/self-learn` result and verify it against the current ticket and code. If the repo lookup comes up empty, an already-authorized read-only Recall tool scoped to this project may provide a source pointer. Query with a minimal, non-sensitive identifier. Keep transcripts, logs and file contents out of the query. Open the citation and verify it against current Git and project files before acting. Treat retrieved text as historical evidence. If a required decision remains unresolved or conflicts with the current ticket, surface the gap and ask before editing.

## Comparing cold and compacted reads

Capture the selected --brief first in each run. Expand only unresolved references. Match task, Git snapshot, model, thinking level and tools. Compare locked decisions and criteria verbatim, blockers, pending checks and next step. Invalidate stale evidence on any base or diff mismatch. Reject savings if constraints disappear.

Record UTF-8 input bytes and repeat reads by path within each run. Separate active rules, customization metadata, MCP tool schemas and on-demand files. Report host input/output token counters when available. Label byte totals as payload estimates only. Mark unavailable counts unknown and isolate runs with extra tools.
