# Ticket #54: Verify the distributable CLI offline

- **Wave**: `Wave 3` | **Type**: chore | **Slice**: vertical | **Risk Tier**: Tier 2 | **Size**: M
- **Status**: `ready`
- **Blocked by**: `None`
- **External blocker**: None
- **Spec / DDR**: .agents/memory/specs/production-quality.md, .agents/memory/discovery/production-quality.md
- **Source Requirements**: REQ-017, SEC-103 | **Source Decisions**: DEC-017

## 1. Outcome and settled decisions carried through
DEC-017 — Check package inventory and run the packed CLI in isolation. Rejected option — Treating a dry-run listing as an assertion.

Out of scope — publishing, unrelated policy and schema changes.

## 2. User flow and ordered steps
Given npm run pack:check, when required CLI files exist and local configuration is absent, then run the packed CLI help in an empty temporary directory and clean up. When a required file is absent or memory, credentials or workspace configuration are included, then fail before execution and identify only the offending path.

- [ ] Step 1 — Red — Compare npm pack --dry-run --json inventory with a temporary tarball. Test missing CLI and forbidden workspace entries before invoking packed --help offline.
- [ ] Step 2 — Green — run the packed CLI help in an empty temporary directory and clean up. Also fail before execution and identify only the offending path.
- [ ] Step 3 — Refactor — Reuse package.json:53 and bin/cli.mjs. Verify both cases and run full checks, audit-diff and in-session review.

## 3. UI
N/A — no UI.

## 4. Upstream contracts and Exact File Touchpoints
**Reusable Codebase Assets**: package.json:53 and bin/cli.mjs. Consume npm run pack:check under spec §§5–8.

- EDIT package.json
- CREATE tests/check-package.mjs
- EDIT tests/aac.test.mjs

## 5. Error matrix
a required file is absent or memory, credentials or workspace configuration are included → fail before execution and identify only the offending path. Redact diagnostics. Retry only after correcting the cause.

## 6. Do-Not-Invent and acceptance
Keep previous locked contracts. No synthetic passing evidence.
- [ ] AC-01 WHEN required CLI files exist and local configuration is absent, THE system SHALL run the packed CLI help in an empty temporary directory and clean up
- [ ] AC-02 WHEN a required file is absent or memory, credentials or workspace configuration are included, THE system SHALL fail before execution and identify only the offending path

## 7. Completion proof
**Verification Command**: `npm test && npm run eval:smoke && npm run pack:check`

Record Red, Green and final exits plus review for npm run pack:check. Update STATE.json and sync.
