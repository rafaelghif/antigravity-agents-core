# Ticket #50: Measure and reduce full-suite Stop latency

- **Wave**: `Wave 3` | **Type**: refactor | **Slice**: vertical | **Risk Tier**: Tier 2 | **Size**: M
- **Status**: `ready`
- **Blocked by**: `None`
- **External blocker**: None
- **Spec / DDR**: .agents/memory/specs/production-quality.md, .agents/memory/discovery/production-quality.md
- **Source Requirements**: REQ-012, NFR-101 | **Source Decisions**: DEC-012

## 1. Outcome and settled decisions carried through
DEC-012 — Pertahankan suite penuh, profil dan optimalkan dulu, laporkan timeout sebagai belum terverifikasi (Recommended) Rejected option — Izinkan subset lokal dengan status parsial, wajib suite penuh di CI

Out of scope — publishing, unrelated policy and schema changes.

## 2. User flow and ordered steps
Given Stop JSON and npm test, when an uncached full run completes within budget, then report success only after every selected gate passes. When a child exceeds the shared deadline or exits nonzero, then return incomplete verification before host timeout, reap children and leave no success cache.

- [ ] Step 1 — Red — Time the unchanged suite from cold startup. Compare runGate success, failure and deadline cleanup using controlled children. Keep the 60 s default, 110 s cap and 120 s host limit.
- [ ] Step 2 — Green — report success only after every selected gate passes. Also return incomplete verification before host timeout, reap children and leave no success cache.
- [ ] Step 3 — Refactor — Reuse .agents/stop-quality.cjs:360 and :439. Verify both cases and run full checks, audit-diff and in-session review.

## 3. UI
N/A — no UI.

## 4. Upstream contracts and Exact File Touchpoints
**Reusable Codebase Assets**:  .agents/stop-quality.cjs:360 and :439. Consume Stop JSON and npm test under spec §§5–8.

- EDIT tests/aac.test.mjs
- EDIT .agents/stop-quality.cjs
- EDIT .github/workflows/verify.yml
- EDIT docs/agents/antigravity-platform.md

## 5. Error matrix
a child exceeds the shared deadline or exits nonzero → return incomplete verification before host timeout, reap children and leave no success cache. Redact diagnostics. Retry only after correcting the cause.

## 6. Do-Not-Invent and acceptance
Keep previous locked contracts. No synthetic passing evidence.
- [ ] AC-01 WHEN an uncached full run completes within budget, THE system SHALL report success only after every selected gate passes
- [ ] AC-02 WHEN a child exceeds the shared deadline or exits nonzero, THE system SHALL return incomplete verification before host timeout, reap children and leave no success cache

## 7. Completion proof
**Verification Command**: `npm test && npm run eval:smoke && npm run pack:check`

Record Red, Green and final exits plus review for Stop JSON and npm test. Update STATE.json and sync.
