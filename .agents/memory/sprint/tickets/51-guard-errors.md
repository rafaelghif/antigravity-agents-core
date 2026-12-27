# Ticket #51: Deny recoverable guard failures

- **Wave**: `Wave 3` | **Type**: bug | **Slice**: vertical | **Risk Tier**: Tier 2 | **Size**: M
- **Status**: `done`
- **Blocked by**: `None`
- **External blocker**: None
- **Spec / DDR**: .agents/memory/specs/production-quality.md, .agents/memory/discovery/production-quality.md
- **Source Requirements**: REQ-013, SEC-102 | **Source Decisions**: DEC-013

## 1. Outcome and settled decisions carried through
DEC-013 — Tolak kegagalan internal dengan deny, pertahankan keputusan normal (Recommended) Rejected option — Pertahankan force_ask dan perjelas dokumentasi

Out of scope — publishing, unrelated policy and schema changes.

## 2. User flow and ordered steps
Given both PreToolUse wrappers, when input is malformed, oversized or the module cannot load, then emit one valid deny JSON response, exit 0 and expose no input. When a valid policy decision is returned, then preserve normal allow, ask, force_ask and deny semantics.

- [x] Step 1 — Red — Pipe malformed, oversized and valid payloads into each wrapper in isolation. Assert a single parsed JSON decision and exit 0. Simulate an unavailable module separately.
- [x] Step 2 — Green — emit one valid deny JSON response, exit 0 and expose no input. Also preserve normal allow, ask, force_ask and deny semantics.
- [x] Step 3 — Refactor — Reuse .agents/hooks.json:19 and :34. Verify both cases and run full checks, audit-diff and in-session review.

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
- [x] AC-01 WHEN input is malformed, oversized or the module cannot load, THE system SHALL emit one valid deny JSON response, exit 0 and expose no input
- [x] AC-02 WHEN a valid policy decision is returned, THE system SHALL preserve normal allow, ask, force_ask and deny semantics

## 7. Completion proof
**Verification Command**: `npm test && npm run eval:smoke && npm run pack:check`

node --test --test-name-pattern="Wave 3" tests/aac.test.mjs exited 1 before the changes and 0 after the fixes. Malformed input initially produced force_ask. Both wrappers now return a single deny response and exit 0 on parse, size and load failures. Policy decisions still pass through. The first full run exposed a missing bounded-file dependency in the workspace precedence test. With the dependency absent the wrapper denies. With it installed the protected branch requires force_ask. node --test --test-name-pattern="v6.7.0 deep audit" tests/aac.test.mjs exited 0 after correcting the fixture.

**Downstream Contracts**: both PreToolUse wrappers.

**Verification Output**: npm test (39/39), npm run check:syntax, npm run eval:smoke (5/5), npm run pack:check and node .agents/skills/implement/scripts/audit-diff.mjs exited 0.

**Post-Ticket Review**: Tier 2 APPROVE. Local controls in .scratch are disposable.
