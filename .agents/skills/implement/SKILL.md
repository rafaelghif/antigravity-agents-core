---
name: implement
description: Delivers one ticket or vertical slice with research, reuse, verification and risk-tiered review in one session.
---

# Implement (Research → Ambiguity Gate → Design → TDD → Single-Pass Review → Handover)

Deliver **one ticket or vertical slice** to simple, scalable, maintainable, secure production quality—zero stubs, hardcoded config/secrets, hallucinated APIs, or redundant reviews.

## Decision tree

1. **Unresolved behavior-changing ambiguity (`AGENTS.md` §1)?**
   - **Yes** → **STOP.** Cite exact gaps (`ticket/PRD` vs `file:line`) and call `ask_question` with `(Recommended)` options.
   - **No** → Step 2.
2. **Sprint ticket?** Reconcile the ticket with `.agents/memory/sprint/SPRINT.md`.
   - `blocked` → Report the blockers. `done` → Confirm authorization before reopening.
   - `in-review` → Reconcile evidence via `/handoff`, then resume Phase 3 at the first pending or stale check.
   - `in-progress` → Continue from the matching checkpoint via `/handoff`. `ready` or ad-hoc work → Start at step 3.
3. **`CONTEXT.md` missing, unindexed template, or stale vs current manifests?**
   - **Yes** → Run `/index-project` first to ground installed library versions, commands, and shared assets.
   - **No** → Execute Phases 1–3.

## Phase 1: Research-First Grounding, Reuse & Simple Design
1. **Sprint Status Flip (ready tickets only)**: Set `in-progress` in the ticket and its board row.
2. **Research-First Gate (new features, schemas, libraries/APIs, security, or scaling/perf)**:
   - Verify exact installed library versions in manifests (`CONTEXT.md` + lockfile/manifest).
   - Run `/research` (`search_web` against primary docs) to confirm non-deprecated APIs, optimal schema/indexes, security defaults, scalability/perf, upgradable module seams, and simplest idiomatic code (KISS). Skip web search on pure local fixes.
   - For dependency, runtime or CI changes, use the supply-chain evidence checklist in `/research` and retain its dated result with the check evidence.
3. **Reuse, Lessons & Callers**: Read the assigned ticket and relevant index sections. For high-risk or recurring changes, query active lessons via `node .agents/skills/self-learn/scripts/lessons.mjs --query '<scope>'`. Search shared assets and callers once (**Reuse → Extend → Compose → Create**). Keep searches scoped and output bounded. Checkpoint via `/handoff` (and run native `/compact` before opening a 3rd+ ticket or when `/context` feels crowded) if work spans context windows.
4. **Design Check** (invoke `/codebase-design` for non-trivial modules/seams): simple code (no premature wrappers), narrow DI seam for external I/O/SDK upgradability, O(n)/O(1) + zero N+1, disposal, typed config, `<REDACTED>` structured logs.

## Phase 2: TDD Execution
1. Follow `/tdd`: write failing public-seam tests (happy path, boundaries, invalid/empty, auth/tenancy, idempotency, failure mode).
2. Implement complete production logic (zero stubs, production mocks, hardcoded secrets/URLs, or stray `console.log`/`print`).
3. Run focused tests while iterating; run the full suite once after the final edit.

## Phase 3: Verification, Review, Learning & Handover
1. **Deterministic Gate (Once After Final Edit)**:
   - Move sprint work to `in-review` before verification. If review may span sessions, capture the `/handoff` snapshot before checks.
   - Confirm all acceptance criteria and edge cases are met.
   - Run `node .agents/skills/implement/scripts/audit-diff.mjs` + repo's real test, typecheck, lint, and build commands (`exit 0`). Do not re-run passing checks unless files change.
2. **Risk-Tiered Review**. Apply `/code-review` to the diff in this session. Refresh the checkpoint if review will resume later.
3. **Closed-Loop Self-Learning**: If user feedback, `🔴`/`🟡` review findings, research pitfalls, or bug root causes uncovered a repeatable rule, distill `<= 2` lines to `.agents/memory/LESSONS.md` (`/self-learn`) or promote it into a deterministic test/hook.
4. **Completion & Compact Handover**:
   - **Sprint tickets**: After review, record check evidence and update the ticket and board row together. Reconcile the next queue and unblock eligible dependents, then checkpoint via `/handoff`. Set the board to `DONE` after verifying sprint-wide acceptance. If the current request includes more tickets, take the next one in board order in this session. When a contract changes, update affected source IDs and validate coverage before opening another ticket.
   - **Ad-hoc tasks**: Skip sprint bookkeeping. Commit only when authorized (Conventional Commits) and stop.
