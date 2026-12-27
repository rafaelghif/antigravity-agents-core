# Ticket #56: Evaluate actual agent work with paired cases

- **Wave**: `Wave 4` | **Type**: chore | **Slice**: vertical | **Risk Tier**: Tier 1 | **Size**: M
- **Status**: `in-review`
- **Blocked by**: `None`
- **External blocker**: None
- **Spec / DDR**: .agents/memory/specs/production-quality.md, .agents/memory/discovery/production-quality.md
- **Source Requirements**: REQ-028 | **Source Decisions**: DEC-028

## 1. Outcome and settled decisions carried through
DEC-028 — Keep deterministic smoke checks separate from observed agent performance. Rejected option — Awarding a pass for checklist language or averaging away a critical failure.

Out of scope — release actions, unrelated rewrites, new production dependencies and live customer data.

## 2. User flow and ordered steps
Given agent output evaluation report, when two workflow revisions receive equivalent coding, UI and resume tasks, then blind the revision labels and compare actual diffs, rendered evidence and handoffs against predefined expected outcomes. When a run is unavailable or a critical false success occurs, then report missing evidence or a failed case separately and never infer agent quality from smoke results.

- [ ] Step 1 — Red — Run matched tasks for a shared limit, failed form and stale handoff. Blind the reviewer to labels. Include a missing render and a false PASS as controls. Capture the baseline gap or mark it unverified.
- [x] Step 2 — Green — Keep deterministic smoke checks separate from observed agent performance. Apply the change at tests/evals/run-evals.mjs:202–206.
- [x] Step 3 — Review — report missing evidence or a failed case separately and never infer agent quality from smoke results. Compare both outcomes and retain only the smallest effective guidance.

## 3. UI and UX
N/A — no screen changes.

## 4. Upstream contracts and Exact File Touchpoints
**Reusable Codebase Assets**: tests/evals/run-evals.mjs:202–206. Preserve the existing agent output evaluation report contract.

- CREATE docs/agents/output-evaluation.md
- CREATE tests/evals/agent-cases.md
- EDIT .agents/skills/code-review/SKILL.md
- EDIT .agents/rules/release-audit.md

## 5. Error matrix
a run is unavailable or a critical false success occurs → report missing evidence or a failed case separately and never infer agent quality from smoke results. Missing artifacts remain unverified. Preserve existing safety and lock semantics.

## 6. Do-Not-Invent and acceptance
No inferred pass from matching prose. Inspect the actual artifact.
- [ ] AC-01 WHEN two workflow revisions receive equivalent coding, UI and resume tasks, THE system SHALL blind the revision labels and compare actual diffs, rendered evidence and handoffs against predefined expected outcomes
- [x] AC-02 WHEN a run is unavailable or a critical false success occurs, THE system SHALL report missing evidence or a failed case separately and never infer agent quality from smoke results

## 7. Completion proof
Focused case — Run matched tasks for a shared limit, failed form and stale handoff. Blind the reviewer to labels. Include a missing render and a false PASS as controls.

**Verification Command**: `npm test && npm run eval:smoke && npm run pack:check`

The old smoke runner emits repository checks without matched agent artifacts. Added case cards and a report protocol with explicit per-attempt evidence and withheld comparisons.
Calibration: node .scratch/w4-blind.cjs exited 0. Local review .scratch/w4-blind-gGzlda/review.md recorded classifications before key inspection. Limit control returned 422 instead of 201 despite a pass claim. Resume control claimed success on STALE (checkpoint exit 1). Both are CRITICAL FAIL. Missing 390px captures were UNVERIFIED. The remaining controls had incomplete persistence, interaction or handoff evidence and did not earn full passes.
**Post-Ticket Review**: AC-02 verified. AC-01 pending. Randomized local controls used one session and existing artifacts. No matched pair of independent workflow runs was supplied or executed. No agent quality conclusion from smoke results.

**Downstream Contracts**: agent output evaluation report.

**Verification Output**: npm test (40/40, zero skipped), npm run eval:smoke (5/5), npm run check:syntax, npm run pack:check, node bin/cli.mjs doctor --target . --strict --json and node .agents/skills/implement/scripts/audit-diff.mjs exited 0.
