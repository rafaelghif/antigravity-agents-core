# Session Handoff (Compact Resume Packet, <= 450 Tokens)

> Overwrite per checkpoint (do not append historical logs—Git history owns chronology).

- **Timestamp / Ref**: `YYYY-MM-DDTHH:MM:SSZ` | `<branch>` @ `<short-sha>`
- **Last Completed**: `<#NN - Title | None>` | **Verify**: `<cmd> -> PASS (exit 0)` | **Review**: `<Tier 0 PASS | APPROVE>`
- **Unblocked Ready Queue**: `<#MM, #KK | None>`

## 1. Next-Session Read Budget (Anti-Over-Exploration)
- **Read ONLY**: `.agents/memory/sprint/tickets/<MM>-<slug>.md` + `<1–3 target files>`
- **Do NOT re-read**: completed tickets, full `.agents/memory/specs/`, or unrelated directories unless a contract is missing.
- **Query DAG (if needed)**: `node .agents/skills/to-tickets/scripts/validate-board.mjs .agents/memory/sprint/SPRINT.md --next`

## 2. Active Contract Delta (Consumed by Next Ticket)
- **New/Changed Seams (`path:symbol`)**: `<exact exported signature or None>`
- **New Env/Config Keys (names only)**: `<KEY_NAME or None>`
- **Git Working Tree Snapshot**: `<clean after commit | modified file list>`
- **Environment & Toolchain Preconditions**: `<Runtime/DB/service versions or N/A>`

## 3. Falsified Approaches & Gotchas
- `<dead end or rejected pattern + why | None>` (durable lessons in `.agents/memory/LESSONS.md`)

## 4. Immediate Next Session Action
```text
/implement .agents/memory/sprint/tickets/<MM>-<slug>.md
```
