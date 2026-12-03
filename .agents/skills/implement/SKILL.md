---
name: implement
description: Builds one slice via research-first grounding, ambiguity gate, DRY reuse, TDD, single-reviewer tier, handoff.
---

# Implement (Research → Ambiguity Gate → Design → TDD → Single-Pass Review → Handover)

Deliver **one ticket or vertical slice** to simple, scalable, maintainable, secure production quality—zero stubs, hardcoded config/secrets, hallucinated APIs, or redundant reviews.

## Decision tree

1. **Unresolved behavior-changing ambiguity (`AGENTS.md` §1)?**
   - **Yes** → **STOP.** Cite exact gaps (`ticket/PRD` vs `file:line`) and call `ask_question` with `(Recommended)` options.
   - **No** → Step 2.
2. **Sprint ticket blocked in `.agents/memory/sprint/SPRINT.md`?**
   - **Yes** → Stop and report the blocking ticket.
   - **No** → If the active Wave has `>= 2` disjoint `ready` tickets, consider `/wave-execute`; otherwise Step 3.
3. **`CONTEXT.md` missing, unindexed template, or stale vs current manifests?**
   - **Yes** → Run `/index-project` first to ground installed library versions, commands, and shared assets.
   - **No** → Execute Phases 1–3.

## Phase 1: Research-First Grounding, Reuse & Simple Design
1. **Sprint Status Flip (sprint tickets only)**: Set `**Status**: in-progress` in ticket + `.agents/memory/sprint/SPRINT.md`.
2. **Research-First Gate (new features, schemas, libraries/APIs, security, or scaling/perf)**:
   - Verify exact installed library versions in manifests (`CONTEXT.md` + lockfile/manifest).
   - Run `/research` (`search_web` against primary docs) to confirm non-deprecated APIs, optimal schema/indexes, security defaults, scalability/perf, upgradable module seams, and simplest idiomatic code (KISS). Skip web search on pure local fixes.
3. **Reuse, Lessons & Callers**: Follow `HANDOFF.md` `Read ONLY` scope when resuming; check relevant entries in `.agents/memory/LESSONS.md` (`rg -i`); search shared UI/helper folders once (**Reuse → Extend → Compose → Create**); check callers (`rg -n`) of modified symbols.
4. **Design Check** (invoke `/codebase-design` for non-trivial modules/seams): simple code (no premature wrappers), narrow DI seam for external I/O/SDK upgradability, O(n)/O(1) + zero N+1, disposal, typed config, `<REDACTED>` structured logs.

## Phase 2: TDD Execution
1. Follow `/tdd`: write failing public-seam tests (happy path, boundaries, invalid/empty, auth/tenancy, idempotency, failure mode).
2. Implement complete production logic (zero stubs, production mocks, hardcoded secrets/URLs, or stray `console.log`/`print`).
3. Run focused tests while iterating; run the full suite once after the final edit.

## Phase 3: Verification, Single-Subagent Review, Learning & Handover
1. **Deterministic Gate (Once After Final Edit)**:
   - Confirm all acceptance criteria and edge cases are met.
   - Run `node .agents/skills/implement/scripts/audit-diff.mjs` + repo's real test, typecheck, lint, and build commands (`exit 0`). Do not re-run passing checks unless files change.
2. **Risk-Tiered Review (Max 1 Review Subagent)**:
   - **Tier 0** (docs, config-only, localized `< 50` LOC fix, no auth/schema/API impact): Deterministic checks + `audit-diff.mjs` suffice. **Stop (0 subagents).**
   - **Tier 1** (standard feature/ticket, multi-file): Flip sprint status to `in-review` and run `/code-review` with **1** read-only `adversarial-reviewer` (`Model: "flash"`).
   - **Tier 2** (auth/RBAC/tenancy, secrets/crypto, DB migrations, SSRF/path guards, core module seams): Run `/code-review` with **1** read-only `adversarial-reviewer` (`Model: "inherit"`) executing multi-lens audit (Spec/DRY + Security + Architecture in one context). Spawn `security-auditor`/`architecture-planner` only if explicitly requested or diff spans `> 10` high-risk files.
   - Cap fix loops at `2` rounds; stop immediately on `APPROVE` or `APPROVE WITH NITS`.
3. **Closed-Loop Self-Learning**: If user feedback, `🔴`/`🟡` review findings, research pitfalls, or bug root causes uncovered a repeatable rule, distill `<= 2` lines to `.agents/memory/LESSONS.md` (`/self-learn`) or promote it into a deterministic test/hook.
4. **Completion & Compact Handover**:
   - **Sprint tickets**: Flip ticket + `.agents/memory/sprint/SPRINT.md` to `done`, **immediately unblock** downstream `blocked` → `ready` tickets, update `CONTEXT.md` only if new seams/deps emerged, and overwrite `.agents/memory/sprint/HANDOFF.md` (`<= 450` tokens via `/handoff`).
   - **Ad-hoc tasks**: Skip sprint bookkeeping. Commit only when authorized (Conventional Commits) and stop.
