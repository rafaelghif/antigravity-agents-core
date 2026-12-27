# Ticket #41: Make tickets independently executable

- **Wave**: `Wave 1` | **Type**: chore | **Slice**: vertical | **Risk Tier**: Tier 1 | **Size**: M
- **Status**: `done`
- **Blocked by**: `None`
- **External blocker**: None
- **Spec / DDR**: .agents/memory/specs/production-quality.md, .agents/memory/discovery/production-quality.md
- **Source Requirements**: REQ-021 | **Source Decisions**: DEC-021

## 1. Outcome and settled decisions carried through
DEC-021 — Require a cold reader to locate the seam and demonstrate an expected failure without a full board read. Rejected option — Accepting populated headings as proof of readiness.

Out of scope — release actions, unrelated rewrites, new production dependencies and live customer data.

## 2. User flow and ordered steps
Given ticket brief and authoring review, when a ticket is created from a multi-outcome spec, then show one observable outcome, named caller and reusable symbol, exact focused check, fixture, failure oracle and exclusions. When a brief repeats generic steps or depends on an unfinished contract, then return it for clarification or splitting and keep the dependent work blocked.

- [x] Step 1 — Red — Give a cold reader only --brief=#49 and its named files. Require the exact repro and expected failure. Compare with a two-outcome ticket lacking a caller. Capture the baseline gap or mark it unverified.
- [x] Step 2 — Green — Require a cold reader to locate the seam and demonstrate an expected failure without a full board read. Apply the change at .agents/memory/sprint/tickets/49-suite-integrity.md:10–30.
- [x] Step 3 — Review — return it for clarification or splitting and keep the dependent work blocked. Compare both outcomes and retain only the smallest effective guidance.

## 3. UI and UX
N/A — no screen changes.

## 4. Upstream contracts and Exact File Touchpoints
**Reusable Codebase Assets**: .agents/memory/sprint/tickets/49-suite-integrity.md:10–30 and .agents/skills/to-tickets/SKILL.md:18–27. Preserve the existing ticket brief and authoring review contract.

- EDIT .agents/skills/to-tickets/SKILL.md
- EDIT .agents/skills/to-tickets/resources/ticket-template.md
- EDIT .agents/skills/to-spec/resources/spec-template.md
- EDIT .agents/skills/implement/SKILL.md

## 5. Error matrix
a brief repeats generic steps or depends on an unfinished contract → return it for clarification or splitting and keep the dependent work blocked. Missing artifacts remain unverified. Preserve existing safety and lock semantics.

## 6. Do-Not-Invent and acceptance
No inferred pass from matching prose. Inspect the actual artifact.
- [x] AC-01 WHEN a ticket is created from a multi-outcome spec, THE system SHALL show one observable outcome, named caller and reusable symbol, exact focused check, fixture, failure oracle and exclusions
- [x] AC-02 WHEN a brief repeats generic steps or depends on an unfinished contract, THE system SHALL return it for clarification or splitting and keep the dependent work blocked

## 7. Completion proof
Focused case — Give a cold reader only --brief=#49 and its named files. Require the exact repro and expected failure. Compare with a two-outcome ticket lacking a caller.

**Verification Command**: `npm test && npm run eval:smoke && npm run pack:check`

Record observed results, negative control and remaining limitations. Run audit-diff and in-session review. Update STATE.json and sync.

**Downstream Contracts**: Require one outcome and reproducible first step. Keep dependent contracts blocked.

**Verification Output**: Cold-read #49 lacked a focused invocation. Revised the unlocked step and reproduced the unexpected exit 0 in an isolated Git repository. A combined resume and release ticket without a caller was returned for splitting in manual review. #55 remains blocked on #49. Bare state paths passed strict scope. node .scratch/w1.cjs (exit 0, local disposable scenarios) + manual review.

**Post-Ticket Review**: APPROVE. Guidance evaluated with local examples, without a live agent benchmark.
