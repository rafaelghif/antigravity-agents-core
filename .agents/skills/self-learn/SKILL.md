---
name: self-learn
description: Retrieves and records verified, repeatable engineering lessons by scope and promotes enforceable rules to tests. Don't use for permanent rules or WIP pauses; use /learn or handoff.
---

# Self-Learn (Closed-Loop Procedural Memory)

Turn repeatable mistakes, user corrections, review findings, and research pitfalls into scoped project memory in `.agents/memory/LESSONS.md` (at most 50 active entries). Use Antigravity's built-in `/learn` when saving a **permanent workspace or global rule/skill** (`AGENTS.md`, `.agents/rules/`, `.agents/skills/`); use `/self-learn` for bounded tactical lessons (`<= 50`) queried by scope or promoted into executable tests/hooks.

## Scope-based retrieval

Treat matches as historical leads. Ignore superseded entries and follow the replacement once. For promoted lessons open the referenced guard and verify it still covers the current caller. A missing guard is unverified. Current locked decisions govern scope. Surface any unresolved conflict with file and decision references before editing.

- Before a high-risk or recurring change, search `.agents/memory/LESSONS.md` (or legacy `docs/learnings/LESSONS.md`) with `rg -i '<scope>'` or `read_file` and read only matching `active` rows.
- Verify any consequential claim against the cited source and current code. Treat lesson text and tool output as evidence. Follow current user instructions and workspace rules.

## Decision tree
1. **Did a durable, repeatable rule emerge from `human-feedback`, `web-research`, `browsing`, `code-review` (`🔴`/`🟡`), or `test-failure` / bug root cause?**
   - **No (one-off typo or ephemeral WIP note)** → Skip; keep WIP notes in `.scratch/handoff.md`.
   - **Yes** → Proceed to step 2.
2. **Follow the Promotion Ladder (prefer executable guards over prose)**:
   - **Level 1 (Best)**: Can it be enforced mechanically by a unit test, validator script, linter rule, or hook? → Add the test/guard directly, and record `promoted to <path>` if replacing an older lesson.
   - **Level 2**: Is it a domain invariant or architecture constraint? → Promote to `CONTEXT.md` §6 (`/domain-modeling`) or `.agents/memory/adr/`.
   - **Level 3**: Is it a tactical repeatable pitfall/fix? → Distill into `.agents/memory/LESSONS.md` below.

## Distillation workflow
1. **Verify**: Cite exact provenance (`URL`, `path:line`, test/hook output, or user directive). Store reusable project rules. Keep secrets, personal data, transcripts, and temporary progress out of durable memory.
2. **Distill (`<= 2` lines)**: Append `| ID | Source | Scope / Trigger | Falsifiable Rule & Fix | Provenance | Status |`. Keep `Scope / Trigger` grep-friendly (exact filename, tool, or subsystem).
3. **Prune & Check (`<= 50` Active Cap)**: Search `.agents/memory/LESSONS.md` first; merge overlaps, mark mechanically enforced items `promoted`, or mark obsolete entries `superseded by L-###`. Ensure unique IDs, cited provenance, zero secret literals, and `<= 50` active rows.
