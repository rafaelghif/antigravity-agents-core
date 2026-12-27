# Ticket #47: Resume the correct task with bounded context

- **Wave**: `Wave 1` | **Type**: bug | **Slice**: vertical | **Risk Tier**: Tier 2 | **Size**: M
- **Status**: `ready`
- **Blocked by**: `None`
- **External blocker**: None
- **Spec / DDR**: .agents/memory/specs/production-quality.md, .agents/memory/discovery/production-quality.md
- **Source Requirements**: REQ-019 | **Source Decisions**: DEC-019

## 1. Outcome and settled decisions carried through
DEC-019 — Keep bounded reads and one authoritative next action across size boundaries. Rejected option — Increasing context reads with board size.

Out of scope — release actions, unrelated rewrites, new production dependencies and live customer data.

## 2. User flow and ordered steps
Given SessionStart and --brief, when state is 65535, 65536 or 65537 bytes with a stale Markdown mirror, then select the canonical in-review ticket before in-progress and ready or direct the user to --resume if state is unavailable. When a scratch note belongs to another task or branch, then keep that note out of active instructions and request only the selected brief and relevant progress tail.

- [ ] Step 1 — Red — Call buildSessionStart on a temporary workspace at each byte boundary and compare the ID with validate-board.mjs --resume. Include a stale mirror, external blocker and subagent. Capture the baseline gap or mark it unverified.
- [ ] Step 2 — Green — Keep bounded reads and one authoritative next action across size boundaries. Apply the change at .agents/session-start.cjs:39–86.
- [ ] Step 3 — Review — keep that note out of active instructions and request only the selected brief and relevant progress tail. Compare both outcomes and retain only the smallest effective guidance.

## 3. UI and UX
N/A — no screen changes.

## 4. Upstream contracts and Exact File Touchpoints
**Reusable Codebase Assets**: .agents/session-start.cjs:39–86. Preserve the existing SessionStart and --brief contract.

- EDIT .agents/session-start.cjs
- EDIT .agents/skills/handoff/SKILL.md
- EDIT .agents/skills/implement/SKILL.md
- EDIT tests/aac.test.mjs

## 5. Error matrix
a scratch note belongs to another task or branch → keep that note out of active instructions and request only the selected brief and relevant progress tail. Missing artifacts remain unverified. Preserve existing safety and lock semantics.

## 6. Do-Not-Invent and acceptance
No inferred pass from matching prose. Inspect the actual artifact.
- [ ] AC-01 WHEN state is 65535, 65536 or 65537 bytes with a stale Markdown mirror, THE system SHALL select the canonical in-review ticket before in-progress and ready or direct the user to --resume if state is unavailable
- [ ] AC-02 WHEN a scratch note belongs to another task or branch, THE system SHALL keep that note out of active instructions and request only the selected brief and relevant progress tail

## 7. Completion proof
Focused case — Call buildSessionStart on a temporary workspace at each byte boundary and compare the ID with validate-board.mjs --resume. Include a stale mirror, external blocker and subagent.

**Verification Command**: `npm test && npm run eval:smoke && npm run pack:check`

Record observed results, negative control and remaining limitations. Run audit-diff and in-session review. Update STATE.json and sync.
