# Ticket #47: Prove performance changes against representative work

- **Wave**: `Wave 2` | **Type**: chore | **Slice**: vertical | **Risk Tier**: Tier 1 | **Size**: M
- **Status**: `ready`
- **Blocked by**: `None`
- **External blocker**: None
- **Spec / DDR**: .agents/memory/specs/production-quality.md, .agents/memory/discovery/production-quality.md
- **Source Requirements**: REQ-026 | **Source Decisions**: DEC-026

## 1. Outcome and settled decisions carried through
DEC-026 — Map each performance claim to a workload, a relevant budget and correctness checks. Rejected option — Assuming asymptotic complexity proves measured performance.

Out of scope — release actions, unrelated rewrites, new production dependencies and live customer data.

## 2. User flow and ordered steps
Given performance review, when an optimization changes a hot path, then compare identical workload, environment and sample counts before and after with latency, resource cost and equivalent outputs. When a faster median hides worse tail latency or unbounded memory, then report the tradeoff and withhold improvement claims until the relevant budget is met.

- [ ] Step 1 — Red — Compare the same small and large input on a cold and warm cache. Include a stale cache and a slower p95 despite a faster median. Verify output parity first. Capture the baseline gap or mark it unverified.
- [ ] Step 2 — Green — Map each performance claim to a workload, a relevant budget and correctness checks. Apply the change at .agents/skills/perf-audit/SKILL.md:8–23.
- [ ] Step 3 — Review — report the tradeoff and withhold improvement claims until the relevant budget is met. Compare both outcomes and retain only the smallest effective guidance.

## 3. UI and UX
N/A — no screen changes.

## 4. Upstream contracts and Exact File Touchpoints
**Reusable Codebase Assets**: .agents/skills/perf-audit/SKILL.md:8–23 and .agents/skills/implement/SKILL.md:32. Preserve the existing performance review contract.

- EDIT .agents/skills/perf-audit/SKILL.md
- EDIT .agents/skills/implement/SKILL.md
- EDIT .agents/skills/code-review/references/review-rubric.md

## 5. Error matrix
a faster median hides worse tail latency or unbounded memory → report the tradeoff and withhold improvement claims until the relevant budget is met. Missing artifacts remain unverified. Preserve existing safety and lock semantics.

## 6. Do-Not-Invent and acceptance
No inferred pass from matching prose. Inspect the actual artifact.
- [ ] AC-01 WHEN an optimization changes a hot path, THE system SHALL compare identical workload, environment and sample counts before and after with latency, resource cost and equivalent outputs
- [ ] AC-02 WHEN a faster median hides worse tail latency or unbounded memory, THE system SHALL report the tradeoff and withhold improvement claims until the relevant budget is met

## 7. Completion proof
Focused case — Compare the same small and large input on a cold and warm cache. Include a stale cache and a slower p95 despite a faster median. Verify output parity first.

**Verification Command**: `npm test && npm run eval:smoke && npm run pack:check`

Record observed results, negative control and remaining limitations. Run audit-diff and in-session review. Update STATE.json and sync.
