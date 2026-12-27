# Ticket #54: Verify the distributable CLI offline

- **Wave**: `Wave 3` | **Type**: chore | **Slice**: vertical | **Risk Tier**: Tier 2 | **Size**: M
- **Status**: `done`
- **Blocked by**: `None`
- **External blocker**: None
- **Spec / DDR**: .agents/memory/specs/production-quality.md, .agents/memory/discovery/production-quality.md
- **Source Requirements**: REQ-017, SEC-103 | **Source Decisions**: DEC-017

## 1. Outcome and settled decisions carried through
DEC-017 — Check package inventory and run the packed CLI in isolation. Rejected option — Treating a dry-run listing as an assertion.

Out of scope — publishing, unrelated policy and schema changes.

## 2. User flow and ordered steps
Given npm run pack:check, when required CLI files exist and local configuration is absent, then run the packed CLI help in an empty temporary directory and clean up. When a required file is absent or memory, credentials or workspace configuration are included, then fail before execution and identify only the offending path.

- [x] Step 1 — Red — Compare npm pack --dry-run --json inventory with a temporary tarball. Test missing CLI and forbidden workspace entries before invoking packed --help offline.
- [x] Step 2 — Green — run the packed CLI help in an empty temporary directory and clean up. Also fail before execution and identify only the offending path.
- [x] Step 3 — Refactor — Reuse package.json:53 and bin/cli.mjs. Verify both cases and run full checks, audit-diff and in-session review.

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
- [x] AC-01 WHEN required CLI files exist and local configuration is absent, THE system SHALL run the packed CLI help in an empty temporary directory and clean up
- [x] AC-02 WHEN a required file is absent or memory, credentials or workspace configuration are included, THE system SHALL fail before execution and identify only the offending path

## 7. Completion proof
**Verification Command**: `npm test && npm run eval:smoke && npm run pack:check`

Baseline: npm pack --dry-run listed contents without asserting them. The initial parser rejected npm 12's keyed JSON. After normalizing inventory results, dry run, pack and archive listings agreed on 104 paths and the extracted CLI printed Usage in an empty directory. node .scratch/w3-pack-controls.cjs (exit 0 with npm_execpath set) tested missing CLI, mcp.env, harness.json and sprint memory. Each failed with exit 1 and only the offending path before CLI execution.

**Downstream Contracts**: npm run pack:check.

**Verification Output**: npm test (39/39), npm run check:syntax, npm run eval:smoke (5/5), npm run pack:check and node .agents/skills/implement/scripts/audit-diff.mjs exited 0.

**Post-Ticket Review**: Tier 2 APPROVE. Local controls in .scratch are disposable.
