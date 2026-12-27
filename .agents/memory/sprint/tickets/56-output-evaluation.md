# Ticket #56: Evaluate actual agent work with paired cases

- **Wave**: `Wave 4` | **Type**: chore | **Slice**: vertical | **Risk Tier**: Tier 1 | **Size**: M
- **Status**: `ready`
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
- [ ] Step 2 — Green — Keep deterministic smoke checks separate from observed agent performance. Apply the change at tests/evals/run-evals.mjs:202–206.
- [ ] Step 3 — Review — report missing evidence or a failed case separately and never infer agent quality from smoke results. Compare both outcomes and retain only the smallest effective guidance.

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
- [ ] AC-02 WHEN a run is unavailable or a critical false success occurs, THE system SHALL report missing evidence or a failed case separately and never infer agent quality from smoke results

## 7. Completion proof
Focused case — Run matched tasks for a shared limit, failed form and stale handoff. Blind the reviewer to labels. Include a missing render and a false PASS as controls.

**Verification Command**: `npm test && npm run eval:smoke && npm run pack:check`

Record observed results, negative control and remaining limitations. Run audit-diff and in-session review. Update STATE.json and sync.
