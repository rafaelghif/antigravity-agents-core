# Ticket #44: Make Red Green Refactor evidence reproducible

- **Wave**: `Wave 2` | **Type**: chore | **Slice**: vertical | **Risk Tier**: Tier 2 | **Size**: M
- **Status**: `done`
- **Blocked by**: `None`
- **External blocker**: None
- **Spec / DDR**: .agents/memory/specs/production-quality.md, .agents/memory/discovery/production-quality.md
- **Source Requirements**: REQ-018, INV-103 | **Source Decisions**: DEC-018

## 1. Outcome and settled decisions carried through
DEC-018 — Require public-seam failure and passing evidence per behavioral change. Rejected option — Inferring TDD order from a green snapshot.

Out of scope — publishing, unrelated policy and schema changes.

## 2. User flow and ordered steps
Given ticket and handoff templates, when a behavior change is handed off, then record the initial expected failure, passing rerun, refactor and full verification commands with exits. When proof is missing or a timeout occurs, then mark evidence incomplete and keep acceptance pending.

- [x] Step 1 — Red — Walk a public regression through failing, passing and refactored revisions. Compare the handoff against a setup-only failure and an interrupted verification.
- [x] Step 2 — Green — record the initial expected failure, passing rerun, refactor and full verification commands with exits. Also mark evidence incomplete and keep acceptance pending.
- [x] Step 3 — Refactor — Reuse .agents/skills/tdd/SKILL.md:8 and .agents/skills/implement/SKILL.md:35. Verify both cases and run full checks, audit-diff and in-session review.

## 3. UI
N/A — no UI.

## 4. Upstream contracts and Exact File Touchpoints
**Reusable Codebase Assets**:  .agents/skills/tdd/SKILL.md:8 and .agents/skills/implement/SKILL.md:35. Consume ticket and handoff templates under spec §§5–8.

- EDIT .agents/skills/tdd/SKILL.md
- EDIT .agents/skills/to-tickets/resources/ticket-template.md
- EDIT .agents/skills/handoff/resources/progress-template.md
- EDIT tests/aac.test.mjs

## 5. Error matrix
proof is missing or a timeout occurs → mark evidence incomplete and keep acceptance pending. Redact diagnostics. Retry only after correcting the cause.

## 6. Do-Not-Invent and acceptance
Keep previous locked contracts. No synthetic passing evidence.
- [x] AC-01 WHEN a behavior change is handed off, THE system SHALL record the initial expected failure, passing rerun, refactor and full verification commands with exits
- [x] AC-02 WHEN proof is missing or a timeout occurs, THE system SHALL mark evidence incomplete and keep acceptance pending

## 7. Completion proof
**Verification Command**: `npm test && npm run eval:smoke && npm run pack:check`

Public seam: a clean CLI init installs both proof templates. Run node --test --test-name-pattern=P0-1 tests/aac.test.mjs for each phase.
- Red (26dea66 + regression only) exit 1, "Red needs reproducible proof" because the installed ticket lacked a Red command and exit.
- Green (template changes) exit 0, 1/1. Refactor (unchanged seam, integrated guidance) exit 0, 1/1.
- Negative review: an import error cannot establish the assertion mismatch. A timeout after Green leaves full verification incomplete, acceptance pending and the interrupted command next. These are manual handoff controls. The CLI test checks installed fields, not an agent's execution order.

**Downstream Contracts**: ticket and handoff templates.

**Verification Output**: npm test (35/35), npm run eval:smoke (5/5), npm run pack:check and node .agents/skills/implement/scripts/audit-diff.mjs each exited 0.

**Post-Ticket Review**: APPROVE. node --test --test-name-pattern=P0-1 tests/aac.test.mjs (Red 1, Green and unchanged rerun 0), manual interruption review.
