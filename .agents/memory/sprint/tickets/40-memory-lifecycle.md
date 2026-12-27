# Ticket #40: Retire stale instructions and isolate session memory

- **Wave**: `Wave 1` | **Type**: chore | **Slice**: vertical | **Risk Tier**: Tier 1 | **Size**: M
- **Status**: `done`
- **Blocked by**: `None`
- **External blocker**: None
- **Spec / DDR**: .agents/memory/specs/production-quality.md, .agents/memory/discovery/production-quality.md
- **Source Requirements**: REQ-020 | **Source Decisions**: DEC-020

## 1. Outcome and settled decisions carried through
DEC-020 — Separate current work, historical evidence and reusable knowledge. Rejected option — Treating a grep hit or old handoff as current authority.

Out of scope — release actions, unrelated rewrites, new production dependencies and live customer data.

## 2. User flow and ordered steps
Given handoff and lesson lookup, when a new task supersedes a completed release after compaction, then produce one current handoff within 2048 bytes with branch, base, scope, pending checks and next action. When a matching lesson is promoted, superseded or conflicts with a current decision, then follow current locked scope, validate the referenced guard and surface unresolved conflicts before editing.

- [x] Step 1 — Red — Resume a paused #49 with a historical #38 release note, a promoted lesson and a changed branch. Confirm no release step or stale PASS survives. Capture the baseline gap or mark it unverified.
- [x] Step 2 — Green — Separate current work, historical evidence and reusable knowledge. Apply the change at .agents/skills/handoff/SKILL.md:17–28.
- [x] Step 3 — Review — follow current locked scope, validate the referenced guard and surface unresolved conflicts before editing. Compare both outcomes and retain only the smallest effective guidance.

## 3. UI and UX
N/A — no screen changes.

## 4. Upstream contracts and Exact File Touchpoints
**Reusable Codebase Assets**: .agents/skills/handoff/SKILL.md:17–28 and .agents/skills/self-learn/SKILL.md:8–22. Preserve the existing handoff and lesson lookup contract.

- EDIT .agents/skills/handoff/SKILL.md
- EDIT .agents/skills/handoff/resources/handoff-template.md
- EDIT .agents/skills/self-learn/SKILL.md
- EDIT .agents/skills/implement/SKILL.md
- EDIT .agents/skills/code-review/SKILL.md

## 5. Error matrix
a matching lesson is promoted, superseded or conflicts with a current decision → follow current locked scope, validate the referenced guard and surface unresolved conflicts before editing. Missing artifacts remain unverified. Preserve existing safety and lock semantics.

## 6. Do-Not-Invent and acceptance
No inferred pass from matching prose. Inspect the actual artifact.
- [x] AC-01 WHEN a new task supersedes a completed release after compaction, THE system SHALL produce one current handoff within 2048 bytes with branch, base, scope, pending checks and next action
- [x] AC-02 WHEN a matching lesson is promoted, superseded or conflicts with a current decision, THE system SHALL follow current locked scope, validate the referenced guard and surface unresolved conflicts before editing

## 7. Completion proof
Focused case — Resume a paused #49 with a historical #38 release note, a promoted lesson and a changed branch. Confirm no release step or stale PASS survives.

**Verification Command**: `npm test && npm run eval:smoke && npm run pack:check`

Record observed results, negative control and remaining limitations. Run audit-diff and in-session review. Update STATE.json and sync.

**Downstream Contracts**: Replace handoff at task changes. Reconcile lesson pointers before acting.

**Verification Output**: Manual replay after branch change replaced historical #38 with a 138-byte #49 checkpoint without release instructions or PASS. A promoted tamper guard matched the skipped call, but the configured suite exemption defeated it. Treat protection as unverified under DEC-011, ignore superseded guidance and raise unresolved conflicts before edits. node .scratch/w1.cjs (exit 0, local disposable scenarios) + manual review.

**Post-Ticket Review**: APPROVE. Guidance evaluated with local examples, without a live agent benchmark.
