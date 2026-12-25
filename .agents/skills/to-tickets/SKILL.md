---
name: to-tickets
description: Slices a ready spec into a compact SPRINT.md DAG and lean vertical tickets validated by validate-board.mjs.
---

# To Tickets (Lean Anti-Hallucination Vertical Slicing)

Slice a readiness-passed spec into `.agents/memory/sprint/SPRINT.md` ([resources/sprint-board-template.md](resources/sprint-board-template.md)) and compact vertical tickets `.agents/memory/sprint/tickets/<NN>-<slug>.md` ([resources/ticket-template.md](resources/ticket-template.md)) with zero duplicated skill/rubric boilerplate.

## Decision tree

1. **Does the work fit in one vertical slice with a clear outcome?**
   - **Yes** → Skip sprint paperwork; run `/implement` directly.
   - **No** → Step 2.
2. **Does `.agents/memory/specs/<slug>.md` have `Readiness Verdict: READY FOR TICKETS` (or a confirmed PRD)?**
   - **No** → Run `/to-spec` or resolve gaps via `ask_question` first.
   - **Yes** → Step 3.
3. **Is `CONTEXT.md` populated with verified reusable assets and commands?**
   - **No** → Run `/index-project` first.
   - **Yes** → Build the coverage ledger, write tickets and validate once. Use `ask_question` when sequencing or ownership depends on a behavior-changing decision.

## Slicing workflow
1. **Coverage Ledger**: Map every declared `REQ`, `INV`, `NFR`, `SEC` and `ERR` ID to a ticket, public seam and test. Each owning ticket lists the same IDs in `Source Requirements` or `Traceability`. If only a confirmed PRD exists, use its exact requirement links and normal board validation.
2. **Lean Vertical Slices (`S`/`M`, `<= 1` session, target `<= 2.5 KB` each)**:
   - Carry the outcome, scope, risk tier, Reusable Assets (`path:symbol`), exact file touchpoints, upstream contract deltas, and observable acceptance criteria. Include relevant data bounds, errors, auth, and failure modes.
   - Link stable contracts by source ID or section. State decisions and values needed to implement the slice. Keep generic workflow and unrelated criteria at their source.
   - Split by independently verifiable behavior through a public seam. Include the minimum UI, API, data or migration work that makes that behavior complete. A discovery spike is appropriate when its output is measured evidence that unblocks a decision. Split again when a ticket has multiple demoable outcomes or needs another session to verify safely.
3. **Acyclic, Wave-Ordered Queue**: Compute `Blocked by` from real dependencies. Assign `Wave` numbers strictly monotonically (no ticket in an earlier wave may depend on a later wave) and list rows sorted by `Wave → dependency order → numeric #ID`. `validate-board.mjs --next` / `--resume` enforce and emit that exact deterministic order. The main agent completes one ticket at a time.
4. **Validate**:
   ```bash
   node .agents/skills/to-tickets/scripts/validate-board.mjs .agents/memory/sprint/SPRINT.md --spec=.agents/memory/specs/<feature-slug>.md
   ```
   Run full coverage validation when the spec or ticket ownership changes. Omit `--spec` for a PRD or legacy board. Use `--resume` for the bounded queue and `--next` for full JSON. Honor an explicitly requested ticket. Otherwise finish `in-review`, then `in-progress`, then open the first unblocked `ready` ticket. For external blockers, record what unblocks the ticket and who can resolve it.
