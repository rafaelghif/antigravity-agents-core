# Ticket #51: Deny recoverable guard failures

- **Wave**: `Wave 3` | **Type**: bug | **Slice**: vertical | **Risk Tier**: Tier 2 | **Size**: M
- **Status**: `ready`
- **Blocked by**: `None`
- **External blocker**: None
- **Spec / DDR**: .agents/memory/specs/production-quality.md, .agents/memory/discovery/production-quality.md
- **Source Requirements**: REQ-013, SEC-102 | **Source Decisions**: DEC-013

## 1. Outcome and settled decisions carried through
DEC-013 — Tolak kegagalan internal dengan deny, pertahankan keputusan normal (Recommended) Rejected option — Pertahankan force_ask dan perjelas dokumentasi

Out of scope — publishing, unrelated policy and schema changes.

## 2. User flow and ordered steps
Given both PreToolUse wrappers, when input is malformed, oversized or the module cannot load, then emit one valid deny JSON response, exit 0 and expose no input. When a valid policy decision is returned, then preserve normal allow, ask, force_ask and deny semantics.

- [ ] Step 1 — Red — Pipe malformed, oversized and valid payloads into each wrapper in isolation. Assert a single parsed JSON decision and exit 0. Simulate an unavailable module separately.
- [ ] Step 2 — Green — emit one valid deny JSON response, exit 0 and expose no input. Also preserve normal allow, ask, force_ask and deny semantics.
- [ ] Step 3 — Refactor — Reuse .agents/hooks.json:19 and :34. Verify both cases and run full checks, audit-diff and in-session review.

## 3. UI
N/A — no UI.

## 4. Upstream contracts and Exact File Touchpoints
**Reusable Codebase Assets**:  .agents/hooks.json:19 and :34. Consume both PreToolUse wrappers under spec §§5–8.

- EDIT .agents/hooks.json
- EDIT tests/aac.test.mjs
- EDIT README.md
- EDIT docs/agents/antigravity-platform.md

## 5. Error matrix
a valid policy decision is returned → preserve normal allow, ask, force_ask and deny semantics. Redact diagnostics. Retry only after correcting the cause.

## 6. Do-Not-Invent and acceptance
Keep previous locked contracts. No synthetic passing evidence.
- [ ] AC-01 WHEN input is malformed, oversized or the module cannot load, THE system SHALL emit one valid deny JSON response, exit 0 and expose no input
- [ ] AC-02 WHEN a valid policy decision is returned, THE system SHALL preserve normal allow, ask, force_ask and deny semantics

## 7. Completion proof
**Verification Command**: `npm test && npm run eval:smoke && npm run pack:check`

Record Red, Green and final exits plus review for both PreToolUse wrappers. Update STATE.json and sync.
