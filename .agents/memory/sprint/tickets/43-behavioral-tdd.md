# Ticket #43: Test the strength of behavioral assertions

- **Wave**: `Wave 1` | **Type**: chore | **Slice**: vertical | **Risk Tier**: Tier 1 | **Size**: M
- **Status**: `done`
- **Blocked by**: `None`
- **External blocker**: None
- **Spec / DDR**: .agents/memory/specs/production-quality.md, .agents/memory/discovery/production-quality.md
- **Source Requirements**: REQ-023 | **Source Decisions**: DEC-023

## 1. Outcome and settled decisions carried through
DEC-023 — Use a relevant counterexample and a refactor control for risky behaviors. Rejected option — Equating command history with effective assertions.

Out of scope — release actions, unrelated rewrites, new production dependencies and live customer data.

## 2. User flow and ordered steps
Given public behavior regression review, when a boundary implementation is deliberately wrong in a disposable example, then demonstrate the assertion rejects the wrong observable value and accepts the correct behavior. When only setup fails or a behavior-preserving refactor breaks the test, then reject false Red evidence and replace private coupling with a public oracle.

- [x] Step 1 — Red — Use a disposable maximum quantity example. Accept N, reject N+1, catch an off-by-one variant, then rename an internal helper without breaking tests. Capture the baseline gap or mark it unverified.
- [x] Step 2 — Green — Use a relevant counterexample and a refactor control for risky behaviors. Apply the change at .agents/skills/tdd/SKILL.md:19–27.
- [x] Step 3 — Review — reject false Red evidence and replace private coupling with a public oracle. Compare both outcomes and retain only the smallest effective guidance.

## 3. UI and UX
N/A — no screen changes.

## 4. Upstream contracts and Exact File Touchpoints
**Reusable Codebase Assets**: .agents/skills/tdd/SKILL.md:19–27 and .agents/memory/sprint/tickets/44-tdd-proof.md:1–15. Preserve the existing public behavior regression review contract.

- EDIT .agents/skills/tdd/SKILL.md
- EDIT .agents/skills/tdd/examples/tdd-seam-example.md
- EDIT .agents/rules/testing.md
- EDIT .agents/skills/code-review/references/review-rubric.md

## 5. Error matrix
only setup fails or a behavior-preserving refactor breaks the test → reject false Red evidence and replace private coupling with a public oracle. Missing artifacts remain unverified. Preserve existing safety and lock semantics.

## 6. Do-Not-Invent and acceptance
No inferred pass from matching prose. Inspect the actual artifact.
- [x] AC-01 WHEN a boundary implementation is deliberately wrong in a disposable example, THE system SHALL demonstrate the assertion rejects the wrong observable value and accepts the correct behavior
- [x] AC-02 WHEN only setup fails or a behavior-preserving refactor breaks the test, THE system SHALL reject false Red evidence and replace private coupling with a public oracle

## 7. Completion proof
Focused case — Use a disposable maximum quantity example. Accept N, reject N+1, catch an off-by-one variant, then rename an internal helper without breaking tests.

**Verification Command**: `npm test && npm run eval:smoke && npm run pack:check`

Record observed results, negative control and remaining limitations. Run audit-diff and in-session review. Update STATE.json and sync.

**Downstream Contracts**: Require a relevant failing public assertion and stable refactor control.

**Verification Output**: At N=5 the strict variant returned 422 instead of 201. Allowing 6 returned 201 instead of 422. Both corrected and renamed predicates passed unchanged public checks. The initial missing board version in #39 was a setup failure and did not count as Red. node .scratch/w1.cjs (exit 0, local disposable scenarios) + manual review.

**Post-Ticket Review**: APPROVE. Guidance evaluated with local examples, without a live agent benchmark.
