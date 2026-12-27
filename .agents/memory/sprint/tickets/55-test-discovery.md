# Ticket #55: Discover tests and enforce zero unexpected skips

- **Wave**: `Wave 4` | **Type**: chore | **Slice**: vertical | **Risk Tier**: Tier 2 | **Size**: M
- **Status**: `done`
- **Blocked by**: `#49`
- **External blocker**: None
- **Spec / DDR**: .agents/memory/specs/production-quality.md, .agents/memory/discovery/production-quality.md
- **Source Requirements**: REQ-015, ERR-101 | **Source Decisions**: DEC-015

## 1. Outcome and settled decisions carried through
DEC-015 — Discover all project test modules and fail CI on unexpected skips. Rejected option — Relying on one explicit test path.

Out of scope — publishing, unrelated policy and schema changes.

## 2. User flow and ordered steps
Given npm test and CI, when a second nested *.test.mjs module is introduced, then execute it once and propagate a failing assertion. When a test is skipped or no tests are discovered, then fail CI with a count and preserve genuine runner failures.

- [x] Step 1 — Red — Run npm test in an isolated fixture containing two nested modules. Count each once. Repeat with a failure, skip and empty discovery and inspect the CI exits.
- [x] Step 2 — Green — execute it once and propagate a failing assertion. Also fail CI with a count and preserve genuine runner failures.
- [x] Step 3 — Refactor — Reuse package.json:51 and .github/workflows/verify.yml:46. Verify both cases and run full checks, audit-diff and in-session review.

## 3. UI
N/A — no UI.

## 4. Upstream contracts and Exact File Touchpoints
**Reusable Codebase Assets**: package.json:51 and .github/workflows/verify.yml:46. Consume npm test and CI under spec §§5–8.

- EDIT package.json
- EDIT CONTEXT.md
- EDIT .github/workflows/verify.yml
- CREATE tests/run-suite.mjs
- EDIT tests/aac.test.mjs

## 5. Error matrix
a test is skipped or no tests are discovered → fail CI with a count and preserve genuine runner failures. Redact diagnostics. Retry only after correcting the cause.

## 6. Do-Not-Invent and acceptance
Keep previous locked contracts. No synthetic passing evidence.
- [x] AC-01 WHEN a second nested *.test.mjs module is introduced, THE system SHALL execute it once and propagate a failing assertion
- [x] AC-02 WHEN a test is skipped or no tests are discovered, THE system SHALL fail CI with a count and preserve genuine runner failures

## 7. Completion proof
**Verification Command**: `npm test && npm run eval:smoke && npm run pack:check`

Red: node --test --test-name-pattern="suite discovery" tests/aac.test.mjs exited 1 with one test instead of two on the old script. Green: same command exited 0. Final focused runs passed on Windows Node 22.24.0 and 26.15.1. Full suite ran on Node 24.21.0.
node .scratch/w4-npm.cjs (npm_execpath set, exit 0) ran npm test inside a disposable project with CI=true. Baseline visited only a. The new script visited a and b exactly once. Runtime skip, TODO, mixed skip and failure, and no modules exited 1. The original failing message remained visible. The tracked regression also checked a load error and an empty module. CI uses this same npm command. Hosted jobs were not run.
**Post-Ticket Review**: Tier 2 APPROVE. CONTEXT.md updated to match the test command and the manifest index refreshed.

**Downstream Contracts**: npm test and CI.

**Verification Output**: npm test (40/40, zero skipped), npm run eval:smoke (5/5), npm run check:syntax, npm run pack:check, node bin/cli.mjs doctor --target . --strict --json and node .agents/skills/implement/scripts/audit-diff.mjs exited 0.
