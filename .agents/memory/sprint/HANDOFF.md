# Session Handoff

- **Task / Active Ticket**: `.agents/memory/sprint/tickets/24-ui-ux-design-skill.md` (`#24` `Wave 1`, `ready`)
- **Phase / Status**: `ready` (DDR, Spec, `STATE.json`, `SPRINT.md`, Tickets `#24`–`#28` initialized; sprint `#15`–`#23` archived & committed at `7c237224`)
- **Git Base**: `main@7c237224` (uncommitted edits: new `ui-ux-design-system` DDR, Spec, and sprint board/tickets)
- **Next action**: Start `#24` (`Wave 1`, `#25` also `ready`) once user approves the plan or runs `/implement wave 1`.

## 1. Progress State (Exact — Never Guess)
- **Completed**: `/grill-me` (3 rounds, `DEC-001`–`DEC-009`), archived `#15`–`#23` (`7c237224`), wrote DDR + Spec + `STATE.json` + `SPRINT.md` + Tickets `#24`–`#28`.
- **In Progress**: `none`
- **Not Started / Pending**: Wave 1 (`#24`, `#25`) → Wave 2 (`#26`) → Wave 3 (`#27`) → Wave 4 (`#28` bump `6.8.0`).

## 2. Verbatim Constraints & Drift Guards (DO NOT DROP)
- **Must Preserve**: Cover both Web & Flutter (`DEC-002`), contextual typography (`DEC-006`), natural ID/EN microcopy (`DEC-008`), `AGENTS.md < 3,500 B` with zero dropped rules (`DEC-005`), brace-free `globs`, `implement/SKILL.md` free of `invoke_subagent`/`wave-execute`, zero extra `audit-ui.mjs` script (`DEC-007`), lockstep bump `6.8.0` ONLY in `#28` (`DEC-009`).
- **Do Not Touch**: `~/.agents/skills/`, `.agents/harness.json`.

## 3. Next Session Boot Protocol
- **Read ONLY**: `.agents/memory/sprint/tickets/24-ui-ux-design-skill.md` + `validate-board.mjs --brief=#24`
- **First Command to Run**: `node .agents/skills/to-tickets/scripts/validate-board.mjs .agents/memory/sprint/STATE.json --brief=#24`
