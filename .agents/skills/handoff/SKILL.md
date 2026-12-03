---
name: handoff
description: Writes a compact <=450-token next-session resume packet (Read ONLY scope, contract delta, dead ends) to HANDOFF.md.
---

# Handoff (Compact Cross-Session & Cross-Machine Continuity)

Overwrite `.agents/memory/sprint/HANDOFF.md` using [resources/handoff-template.md](resources/handoff-template.md) (`<= 450` tokens) so a fresh session or another machine after `git pull` resumes in **one read** without re-exploring the codebase.

## Decision tree

1. **Completed sprint ticket (`.agents/memory/sprint/SPRINT.md`)?**
   - **Yes**:
     1. Mark ticket + `SPRINT.md` `done`; **immediately unblock** downstream `blocked` → `ready` tickets whose blockers are all `done`.
     2. Update `CONTEXT.md` (only if new seams/env keys changed) and `/self-learn` (only if a durable lesson surfaced).
     3. Overwrite git-tracked `.agents/memory/sprint/HANDOFF.md` (delete stale `.scratch/handoff.md` WIP if present—never duplicate identical files).
     4. Execute or propose one atomic Conventional Commit (`feat(scope): ... (#NN)`).
   - **No (uncommitted mid-task pause)** → Write concise WIP resume packet to `.scratch/handoff.md` (update `.agents/memory/sprint/HANDOFF.md` only if a sprint is active).
2. **Secrets or `.env` values present?**
   - **Yes** → Record env var names only; redact captured values as `<REDACTED>`.

## Workflow
1. Capture `git status -sb`, `git diff --stat`, and `git log -1 --oneline` in one command.
2. Fill [resources/handoff-template.md](resources/handoff-template.md) strictly within `<= 450` tokens: **Next-Session Read Budget (`Read ONLY` + `Do NOT re-read`)**, **Active Contract Delta**, **Environment & Toolchain Preconditions**, **Unblocked Ready Queue**, **Falsified Approaches**, and **1 exact next command**.
3. Stop once written.
