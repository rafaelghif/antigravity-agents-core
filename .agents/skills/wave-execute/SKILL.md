---
name: wave-execute
description: Compatibility entry point for explicitly running a legacy Wave in ticket order. Prefer /implement for new work.
disable-slash-command: true
---

# Wave Execute

This compatibility skill is deprecated. Use [`/implement`](../implement/SKILL.md) for one ticket or a sequential sprint. Load this skill only when the user explicitly invokes `/wave-execute`.

## Decision tree

1. Query the legacy board with `node .agents/skills/to-tickets/scripts/validate-board.mjs .agents/memory/sprint/SPRINT.md --next`. Honor the requested Wave. If several Waves have eligible work and the request leaves the choice open, ask which one to run.
2. Within that Wave, resume `in-review`, then `in-progress`, then the first `ready` ticket in board order. Follow `/implement` in the current session and reconcile the queue after each verified ticket. Keep execution sequential.
3. Stop when that Wave finishes or its remaining work is blocked. Report its verified tickets and blockers. Use `/handoff` if the active work crosses sessions.
