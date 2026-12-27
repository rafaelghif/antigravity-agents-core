# Ticket #44: Make Red Green Refactor evidence reproducible

- **Wave**: `Wave 2` | **Type**: chore | **Slice**: vertical | **Risk Tier**: Tier 2 | **Size**: M
- **Status**: `ready`
- **Blocked by**: `None`
- **External blocker**: None
- **Spec / DDR**: .agents/memory/specs/production-quality.md, .agents/memory/discovery/production-quality.md
- **Source Requirements**: REQ-018, INV-103 | **Source Decisions**: DEC-018

## 1. Outcome and settled decisions carried through
DEC-018 — Require public-seam failure and passing evidence per behavioral change. Rejected option — Inferring TDD order from a green snapshot.

Out of scope — publishing, unrelated policy and schema changes.

## 2. User flow and ordered steps
Given ticket and handoff templates, when a behavior change is handed off, then record the initial expected failure, passing rerun, refactor and full verification commands with exits. When proof is missing or a timeout occurs, then mark evidence incomplete and keep acceptance pending.

- [ ] Step 1 — Red — Walk a public regression through failing, passing and refactored revisions. Compare the handoff against a setup-only failure and an interrupted verification.
- [ ] Step 2 — Green — record the initial expected failure, passing rerun, refactor and full verification commands with exits. Also mark evidence incomplete and keep acceptance pending.
- [ ] Step 3 — Refactor — Reuse .agents/skills/tdd/SKILL.md:8 and .agents/skills/implement/SKILL.md:35. Verify both cases and run full checks, audit-diff and in-session review.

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
- [ ] AC-01 WHEN a behavior change is handed off, THE system SHALL record the initial expected failure, passing rerun, refactor and full verification commands with exits
- [ ] AC-02 WHEN proof is missing or a timeout occurs, THE system SHALL mark evidence incomplete and keep acceptance pending

## 7. Completion proof
**Verification Command**: `npm test && npm run eval:smoke && npm run pack:check`

Record Red, Green and final exits plus review for ticket and handoff templates. Update STATE.json and sync.
