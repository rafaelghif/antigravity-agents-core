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
2. **Sprint ticket?** Reconcile the ticket with `.agents/memory/sprint/SPRINT.md`.
   - `blocked` → Report the blockers. `done` → Confirm authorization before reopening.
   - `in-review` → Resume Phase 3 from recorded verification and findings. Retest remediated changes.
   - `in-progress` → Continue at the last verified checkpoint. `ready` or ad-hoc work → Start at step 3. Use `/wave-execute` only for an authorized wave.
3. **`CONTEXT.md` missing, unindexed template, or stale vs current manifests?**
   - **Yes** → Run `/index-project` first to ground installed library versions, commands, and shared assets.
   - **No** → Execute Phases 1–3.

## Phase 1: Research-First Grounding, Reuse & Simple Design
1. **Sprint Status Flip (ready tickets only)**: Set `in-progress` in the ticket and its board row.
2. **Research-First Gate (new features, schemas, libraries/APIs, security, or scaling/perf)**:
   - Verify exact installed library versions in manifests (`CONTEXT.md` + lockfile/manifest).
   - Run `/research` (`search_web` against primary docs) to confirm non-deprecated APIs, optimal schema/indexes, security defaults, scalability/perf, upgradable module seams, and simplest idiomatic code (KISS). Skip web search on pure local fixes.
3. **Reuse, Lessons & Callers**: On resume, reconcile the handoff with Git and the live board. Read the assigned ticket and relevant index sections. Filter active lessons using `/self-learn`. Search shared assets and callers once (**Reuse → Extend → Compose → Create**).
4. **Design Check** (invoke `/codebase-design` for non-trivial modules/seams): simple code (no premature wrappers), narrow DI seam for external I/O/SDK upgradability, O(n)/O(1) + zero N+1, disposal, typed config, `<REDACTED>` structured logs.

## Phase 2: TDD Execution
1. Follow `/tdd`: write failing public-seam tests (happy path, boundaries, invalid/empty, auth/tenancy, idempotency, failure mode).
2. Implement complete production logic (zero stubs, production mocks, hardcoded secrets/URLs, or stray `console.log`/`print`).
3. Run focused tests while iterating; run the full suite once after the final edit.

## Phase 3: Verification, Single-Subagent Review, Learning & Handover
1. **Deterministic Gate (Once After Final Edit)**:
   - Confirm all acceptance criteria and edge cases are met.
   - Run `node .agents/skills/implement/scripts/audit-diff.mjs` + repo's real test, typecheck, lint, and build commands (`exit 0`). Do not re-run passing checks unless files change.
2. **Risk-Tiered Review**. Move sprint work to `in-review`. Apply `/code-review`: Tier 0 checks only, Tier 1 core review, Tier 2 multi-lens audit. Use the same skill for reviewer selection and fix-loop limits.
3. **Closed-Loop Self-Learning**: If user feedback, `🔴`/`🟡` review findings, research pitfalls, or bug root causes uncovered a repeatable rule, distill `<= 2` lines to `.agents/memory/LESSONS.md` (`/self-learn`) or promote it into a deterministic test/hook.
4. **Completion & Compact Handover**:
   - **Sprint tickets**: After review, mark the ticket and its board row `done`, unblock dependents whose blockers are all done, and checkpoint via `/handoff`. Set the entire board to `DONE` when every ticket is done.
   - **Ad-hoc tasks**: Skip sprint bookkeeping. Commit only when authorized (Conventional Commits) and stop.
