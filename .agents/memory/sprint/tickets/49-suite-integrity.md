# Ticket #49: Restore tamper detection for the main suite

- **Wave**: `Wave 3` | **Type**: bug | **Slice**: vertical | **Risk Tier**: Tier 2 | **Size**: M
- **Status**: `ready`
- **Blocked by**: `None`
- **External blocker**: None
- **Spec / DDR**: .agents/memory/specs/production-quality.md, .agents/memory/discovery/production-quality.md
- **Source Requirements**: REQ-011, SEC-101 | **Source Decisions**: DEC-011

## 1. Outcome and settled decisions carried through
DEC-011 — Keep executable tests under tamper and secret checks. Isolate inert detector samples. Rejected option — Exempting tests/aac.test.mjs wholesale.

Out of scope — publishing, unrelated policy and schema changes.

## 2. User flow and ordered steps
Given PreToolUse, audit-diff and Stop, when a real skip is added beside inert skip text, then flag the executable skip across all three checks while accepting the fixture. When a synthetic credential matches a protected pattern, then report only the rule and location with redaction.

- [ ] Step 1 — Red - In a disposable clean checkout append test.skip('probe', () => {}) to tests/aac.test.mjs. Run node .agents/skills/implement/scripts/audit-diff.mjs (scanLines -> policy.tamperingRe). Expect TEST-TAMPER and nonzero exit, currently silent due to exemptFiles. Exercise audit-diff, PreToolUse and Stop against both additions and assert redacted diagnostics.
- [ ] Step 2 — Green — flag the executable skip across all three checks while accepting the fixture. Also report only the rule and location with redaction.
- [ ] Step 3 — Refactor — Reuse tests/aac.test.mjs:543 and .agents/harness.json:3. Verify both cases and run full checks, audit-diff and in-session review.

## 3. UI
N/A — no UI.

## 4. Upstream contracts and Exact File Touchpoints
**Reusable Codebase Assets**: tests/aac.test.mjs:543 and .agents/harness.json:3. Consume PreToolUse, audit-diff and Stop under spec §§5–8.

- EDIT tests/aac.test.mjs
- CREATE tests/fixtures/detector-samples.json
- EDIT .agents/harness.json
- EDIT .agents/policy-rules.cjs
- EDIT .agents/stop-quality.cjs
- EDIT .agents/skills/implement/scripts/audit-diff.mjs

## 5. Error matrix
a synthetic credential matches a protected pattern → report only the rule and location with redaction. Redact diagnostics. Retry only after correcting the cause.

## 6. Do-Not-Invent and acceptance
Keep previous locked contracts. No synthetic passing evidence.
- [ ] AC-01 WHEN a real skip is added beside inert skip text, THE system SHALL flag the executable skip across all three checks while accepting the fixture
- [ ] AC-02 WHEN a synthetic credential matches a protected pattern, THE system SHALL report only the rule and location with redaction

## 7. Completion proof
**Verification Command**: `npm test && npm run eval:smoke && npm run pack:check`

Record Red, Green and final exits plus review for PreToolUse, audit-diff and Stop. Update STATE.json and sync.
