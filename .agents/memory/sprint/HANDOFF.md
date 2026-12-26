# Session Handoff

- **Task / Active Ticket**: `.agents/memory/sprint/tickets/26-workflow-skills-and-templates.md` (`#26` `Wave 2`, `ready` after `--sync`)
- **Phase / Status**: `ready` (Wave 1 `#24` & `#25` `done`, `APPROVE`; preparing Wave 1 commit)
- **Git Base**: `main@45637e2e` (Wave 1 `#24`–`#25` implemented, verified, and staged for commit next)
- **Next action**: Start `#26` (`Wave 2`) via `/implement wave 2` in a fresh session.

## 1. Progress State (Exact — Never Guess)
- **Completed**: `#24` (6 files under `.agents/skills/ui-ux-design/`), `#25` (`.agents/rules/ui-and-dry.md` `6,102 B`, `AGENTS.md` `3,470 B`), minimal `tests/aac.test.mjs` `P1-6` catalog sync (`20 -> 21` skills).
- **In Progress**: `none`
- **Not Started / Pending**: Wave 2 (`#26`) → Wave 3 (`#27`) → Wave 4 (`#28` bump `6.8.0`).

## 2. Verbatim Constraints & Drift Guards (DO NOT DROP)
- **Must Preserve**: Cover both Web & Flutter (`DEC-002`), contextual typography (`DEC-006`), natural ID/EN microcopy (`DEC-008`), `AGENTS.md < 3,500 B` with zero dropped rules (`DEC-005`), brace-free `globs`, `implement/SKILL.md` free of `invoke_subagent`/`wave-execute`, zero extra `audit-ui.mjs` script (`DEC-007`), lockstep bump `6.8.0` ONLY in `#28` (`DEC-009`).
- **Do Not Touch**: `~/.agents/skills/`, `.agents/harness.json`.
- **Note for `#27`**: `P1-6` `skillDirs` (`20 -> 21`) and `negativeTriggerExpectations` for `ui-ux-design` were already pulled forward into `tests/aac.test.mjs` during Wave 1 to satisfy `stop-quality.cjs`; `#27` still owns the new `ui-ux-design-system` contract test, `ui-and-dry` glob assertions, `CONTEXT.md`, `README.md`, and `docs/agents/skill-directory.md`.

## 3. Next Session Boot Protocol
- **Read ONLY**: `.agents/memory/sprint/tickets/26-workflow-skills-and-templates.md` + `validate-board.mjs --brief=#26`
- **First Command to Run**: `node .agents/skills/to-tickets/scripts/validate-board.mjs .agents/memory/sprint/STATE.json --brief=#26`
