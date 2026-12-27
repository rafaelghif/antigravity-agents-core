---
name: to-tickets
description: Slices a ready spec into a compact SPRINT.md DAG and lean vertical tickets validated by validate-board.mjs. Don't use for specs or code edits; use to-spec or implement.
---

# To Tickets (Lean Anti-Hallucination Vertical Slicing)

Slice a readiness-passed spec into `.agents/memory/sprint/STATE.json` ([resources/state-template.json](resources/state-template.json), machine source of truth with `locked: true` `DEC-###` and EARS `acceptance[]`), `.agents/memory/sprint/SPRINT.md` ([resources/sprint-board-template.md](resources/sprint-board-template.md)), `.agents/memory/sprint/PROGRESS.md` (`handoff/resources/progress-template.md`), and detailed vertical tickets `.agents/memory/sprint/tickets/<NN>-<slug>.md` ([resources/ticket-template.md](resources/ticket-template.md)).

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

Keep action verbs in Markdown and store bare repository paths in STATE.json touchpoints for --check-scope. Cold-read each --brief with only its named files. Put the caller -> reusable symbol, fixture, exact focused command and expected failure in the first step. Require one observable outcome and explicit exclusions. Split independent outcomes. Return generic steps or missing owners for clarification. Record unfinished producers in blockedBy and keep consumers blocked until the contract is verified.
1. **Coverage Ledger**: Map every declared `REQ`, `INV`, `NFR`, `SEC` and `ERR` ID to a ticket, public seam and test. Each owning ticket lists the same IDs in `Source Requirements` or `Traceability`. If only a confirmed PRD exists, use its exact requirement links and normal board validation.
2. **Detailed, Self-Contained Vertical Slices (`S`/`M`, `<= 1` session, target `<= 5 KB` each)**:
   - **Carry Every `/grill-me` / DDR Decision Verbatim**: Copy every settled `DEC-###` (exact user choice, rejected option, edge case, UI layout/copy, error behavior) into the owning ticket's `Settled Decisions Carried Through` section. Never compress agreed requirements into vague one-liners.
   - Include `Out of Scope / Do-Not-Touch`, concrete happy/edge/failure **User Flow**, **UI/UX & Anti-Slop Visual Spec** (via `/ui-ux-design` Design Brief: product archetype, layout/density, typography & tokens, natural ID/EN copy, authentic sample data, WCAG 2.2 AA, all 6 states, and visual critique mode — or `N/A — no UI`), ordered checklist (`- [ ] Step N`), upstream contracts consumed, Reusable Assets (`path:symbol`), exact file touchpoints, error matrix, and testable `Given/When/Then` acceptance criteria.
   - Split by independently verifiable behavior through a public seam. Include the minimum UI, API, data or migration work that makes that behavior complete. Prefer typed **Ticketing v2** fields in `STATE.json` (`type`: `feature`\|`bug`\|`spike`\|`migration`\|`refactor`\|`chore`, `sliceType`: `vertical`\|`enabler`, `contractRefs`, `migrationRef`, `adrRefs`, optional top-level `initCommand` — display only, never executed by `validate-board.mjs`; legacy v1 boards remain valid). Keep `touchpoints[]` compact (`<= maxTouchpoints`, default `8`; validator warns when exceeded).
   - For lean `bug`/`spike`/`migration`/`refactor`/`chore` slices, keep §3 `N/A — no UI` and record exact repro evidence, measured spike exit criteria, or Expand-Migrate-Contract steps.
3. **Acyclic, Wave-Ordered Queue**: Compute `Blocked by` from real dependencies. Assign `Wave` numbers strictly monotonically (no ticket in an earlier wave may depend on a later wave) and list rows sorted by `Wave → dependency order → numeric #ID`. `validate-board.mjs --next` / `--resume` / `--brief=#<ID>` enforce and emit that exact deterministic order. The main agent completes one ticket at a time.
4. **Validate & Scope Check**:
   ```bash
   node .agents/skills/to-tickets/scripts/validate-board.mjs .agents/memory/sprint/STATE.json
   node .agents/skills/to-tickets/scripts/validate-board.mjs .agents/memory/sprint/SPRINT.md --spec=.agents/memory/specs/<feature-slug>.md
   node .agents/skills/to-tickets/scripts/validate-board.mjs .agents/memory/sprint/STATE.json --check-scope
   ```
   `--check-scope [--base=<ref>] [--strict]` flags edited files outside active ticket `touchpoints[]` (warn exit `0` by default; strict exit `1` via `--strict` or `enforcement.scopeDrift: "strict"`). Put every settled `/grill-me`/DDR decision into `STATE.json` `decisions[]` with `locked: true` and write every acceptance criterion in **EARS** format (`WHEN <trigger>, THE <system> SHALL <response>`) with `passes: false`, `evidence: ""`, and `locked: true` (mirror the same `AC-##` EARS IDs in each ticket's §6). Set `"externalBlocker": null` unless a human/external dependency holds the ticket. Designate `STATE.json` as the single canonical write target for status transitions — run `validate-board.mjs .agents/memory/sprint/STATE.json --sync --check-locks` after every status change to mirror `SPRINT.md` and ticket `**Status**:` headers, auto-unblock dependents whose blockers are all `done`, recompute `boardStatus`, and prove zero lock tampering (legacy `SPRINT.md`-only validation remains supported). Use `--resume` for the bounded queue, `--brief=#<ID>` for one ticket's exact brief (with v2 refs, `initCommand` & `unblocks[]`), and `--next` for full JSON. Honor an explicitly requested ticket; otherwise finish `in-review`, then `in-progress`, then the first unblocked `ready` ticket.
