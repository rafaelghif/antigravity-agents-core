---
name: to-tickets
description: Slices a ready spec into a compact SPRINT.md DAG and lean vertical tickets validated by validate-board.mjs.
---

# To Tickets (Lean Anti-Hallucination Vertical Slicing)

Slice a readiness-passed spec into `.agents/memory/sprint/SPRINT.md` ([resources/sprint-board-template.md](resources/sprint-board-template.md)) and compact vertical tickets `.agents/memory/sprint/tickets/<NN>-<slug>.md` ([resources/ticket-template.md](resources/ticket-template.md)) with zero duplicated skill/rubric boilerplate.

## Decision tree

1. **Does the work fit in one session without waves?**
   - **Yes** → Skip sprint paperwork; run `/implement` directly.
   - **No** → Step 2.
2. **Does `.agents/memory/specs/<slug>.md` have `Readiness Verdict: READY FOR TICKETS` (or a confirmed PRD)?**
   - **No** → Run `/to-spec` or resolve gaps via `ask_question` first.
   - **Yes** → Step 3.
3. **Is `CONTEXT.md` populated with verified reusable assets and commands?**
   - **No** → Run `/index-project` first.
   - **Yes** → Build the coverage ledger, write tickets and validate once. Use `ask_question` when sequencing or ownership depends on a behavior-changing decision.

## Slicing workflow
1. **Coverage Ledger**: Map 100% of `REQ-###`, `INV-###`, `NFR-###`, `SEC-###`, `ERR-###` to an owning ticket, public seam, and test.
2. **Lean Vertical Slices (`S`/`M`, `<= 1` session, target `<= 2.5 KB` each)**:
   - Carry the outcome, scope, risk tier, Reusable Assets (`path:symbol`), exact file touchpoints, upstream contract deltas, and observable acceptance criteria. Include relevant data bounds, errors, auth, and failure modes.
   - Use source IDs and section links for stable contracts. State decisions and values a worker needs to execute this slice. Keep generic workflow, rules and unrelated acceptance criteria at their source.
3. **Acyclic Parallel Waves**: Compute `Blocked by` strictly from real dependencies; keep file touchpoints disjoint within each parallel wave.
4. **Validate**:
   ```bash
   node .agents/skills/to-tickets/scripts/validate-board.mjs .agents/memory/sprint/SPRINT.md
   ```
   Use `--resume` to recover the next candidates without reading the whole board. Use `--next` for the full wave queue.
