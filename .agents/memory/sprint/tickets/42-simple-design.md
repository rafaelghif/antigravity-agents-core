# Ticket #42: Choose the smallest correct design using real callers

- **Wave**: `Wave 1` | **Type**: chore | **Slice**: vertical | **Risk Tier**: Tier 1 | **Size**: M
- **Status**: `done`
- **Blocked by**: `None`
- **External blocker**: None
- **Spec / DDR**: .agents/memory/specs/production-quality.md, .agents/memory/discovery/production-quality.md
- **Source Requirements**: REQ-022 | **Source Decisions**: DEC-022

## 1. Outcome and settled decisions carried through
DEC-022 — Compare the simplest change and a shared abstraction by ownership, change pressure and failure modes. Rejected option — Using duplication count or a fixed complexity slogan as the design decision.

Out of scope — release actions, unrelated rewrites, new production dependencies and live customer data.

## 2. User flow and ordered steps
Given design rationale and review, when two callers share a domain invariant but use different transports, then reuse the invariant at one owner and keep adapter concerns local with both callers tested. When similar syntax represents independent policies or only one caller exists, then avoid speculative frameworks and explain why local code or a small extension wins.

- [x] Step 1 — Red — Compare two adapters sharing a quantity limit with two unrelated statuses spelled identically. Trace all callers and verify the public errors and disposal paths. Capture the baseline gap or mark it unverified.
- [x] Step 2 — Green — Compare the simplest change and a shared abstraction by ownership, change pressure and failure modes. Apply the change at .agents/skills/codebase-design/SKILL.md:26–27.
- [x] Step 3 — Review — avoid speculative frameworks and explain why local code or a small extension wins. Compare both outcomes and retain only the smallest effective guidance.

## 3. UI and UX
N/A — no screen changes.

## 4. Upstream contracts and Exact File Touchpoints
**Reusable Codebase Assets**: .agents/skills/codebase-design/SKILL.md:26–27 and .agents/skills/implement/SKILL.md:31–32. Preserve the existing design rationale and review contract.

- EDIT .agents/skills/codebase-design/SKILL.md
- EDIT .agents/skills/implement/SKILL.md
- EDIT .agents/skills/code-review/references/review-rubric.md
- EDIT .agents/rules/coding-standards.md

## 5. Error matrix
similar syntax represents independent policies or only one caller exists → avoid speculative frameworks and explain why local code or a small extension wins. Missing artifacts remain unverified. Preserve existing safety and lock semantics.

## 6. Do-Not-Invent and acceptance
No inferred pass from matching prose. Inspect the actual artifact.
- [x] AC-01 WHEN two callers share a domain invariant but use different transports, THE system SHALL reuse the invariant at one owner and keep adapter concerns local with both callers tested
- [x] AC-02 WHEN similar syntax represents independent policies or only one caller exists, THE system SHALL avoid speculative frameworks and explain why local code or a small extension wins

## 7. Completion proof
Focused case — Compare two adapters sharing a quantity limit with two unrelated statuses spelled identically. Trace all callers and verify the public errors and disposal paths.

**Verification Command**: `npm test && npm run eval:smoke && npm run pack:check`

Record observed results, negative control and remaining limitations. Run audit-diff and in-session review. Update STATE.json and sync.

**Downstream Contracts**: Share the quantity rule while keeping errors and cleanup in adapters.

**Verification Output**: Disposable HTTP and batch adapters shared one inclusive limit. At 5 and 6 they returned 201/422 and saved/limit with four cleanup calls. Independent ready statuses diverged on unsigned reports. A local condition avoids coupling shipping to report approval. node .scratch/w1.cjs (exit 0, local disposable scenarios) + manual review.

**Post-Ticket Review**: APPROVE. Guidance evaluated with local examples, without a live agent benchmark.
