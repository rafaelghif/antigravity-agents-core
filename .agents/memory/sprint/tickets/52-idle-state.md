# Ticket #52: Prevent premature Stop evidence

- **Wave**: `Wave 3` | **Type**: bug | **Slice**: vertical | **Risk Tier**: Tier 2 | **Size**: M
- **Status**: `done`
- **Blocked by**: `None`
- **External blocker**: None
- **Spec / DDR**: .agents/memory/specs/production-quality.md, .agents/memory/discovery/production-quality.md
- **Source Requirements**: REQ-014, INV-101 | **Source Decisions**: DEC-014

## 1. Outcome and settled decisions carried through
DEC-014 — Require stable evidence before claiming successful verification. Rejected option — Assuming another Stop event will arrive.

Out of scope — publishing, unrelated policy and schema changes.

## 2. User flow and ordered steps
Given Stop stdin and cache, when fullyIdle is false during a delayed write, then withhold success, invalidate stale evidence and request one bounded recheck. When continuationActive is true or termination is user cancellation, then avoid forced continuation and never manufacture a pass.

- [x] Step 1 — Red — Drive Stop with a delayed writer, then replay idle, missing flag, continuation and cancellation inputs. Inspect cache identity and ensure at most one continuation.
- [x] Step 2 — Green — withhold success, invalidate stale evidence and request one bounded recheck. Also avoid forced continuation and never manufacture a pass.
- [x] Step 3 — Refactor — Reuse .agents/hooks.json:77 and .agents/stop-quality.cjs:436. Verify both cases and run full checks, audit-diff and in-session review.

## 3. UI
N/A — no UI.

## 4. Upstream contracts and Exact File Touchpoints
**Reusable Codebase Assets**:  .agents/hooks.json:77 and .agents/stop-quality.cjs:436. Consume Stop stdin and cache under spec §§5–8.

- EDIT .agents/hooks.json
- EDIT .agents/stop-quality.cjs
- EDIT tests/aac.test.mjs
- EDIT docs/agents/antigravity-platform.md

## 5. Error matrix
continuationActive is true or termination is user cancellation → avoid forced continuation and never manufacture a pass. Redact diagnostics. Retry only after correcting the cause.

## 6. Do-Not-Invent and acceptance
Keep previous locked contracts. No synthetic passing evidence.
- [x] AC-01 WHEN fullyIdle is false during a delayed write, THE system SHALL withhold success, invalidate stale evidence and request one bounded recheck
- [x] AC-02 WHEN continuationActive is true or termination is user cancellation, THE system SHALL avoid forced continuation and never manufacture a pass

## 7. Completion proof
**Verification Command**: `npm test && npm run eval:smoke && npm run pack:check`

node --test --test-name-pattern="Wave 3" tests/aac.test.mjs exited 1 before the changes and 0 after the fixes. The busy workspace initially returned allow with old evidence. The corrected replay removed the cache, requested one recheck, allowed cancellation and active continuation without recording success and verified the later idle tree. Omitting fullyIdle retained the legacy behavior.

**Downstream Contracts**: Stop stdin and cache.

**Verification Output**: npm test (39/39), npm run check:syntax, npm run eval:smoke (5/5), npm run pack:check and node .agents/skills/implement/scripts/audit-diff.mjs exited 0.

**Post-Ticket Review**: Tier 2 APPROVE. Local controls in .scratch are disposable.
