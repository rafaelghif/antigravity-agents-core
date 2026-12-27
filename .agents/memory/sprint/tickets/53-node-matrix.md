# Ticket #53: Align runtime coverage and static checks

- **Wave**: `Wave 3` | **Type**: chore | **Slice**: vertical | **Risk Tier**: Tier 2 | **Size**: M
- **Status**: `done`
- **Blocked by**: `None`
- **External blocker**: None
- **Spec / DDR**: .agents/memory/specs/production-quality.md, .agents/memory/discovery/production-quality.md
- **Source Requirements**: REQ-016, INV-102 | **Source Decisions**: DEC-016

## 1. Outcome and settled decisions carried through
DEC-016 — Keep the documented CI matrix accurate and verify Windows Node 22. Rejected option — Claiming unsupported coverage.

Out of scope — publishing, unrelated policy and schema changes.

## 2. User flow and ordered steps
Given Verify workflow, when a tracked CJS or MJS file has invalid syntax, then fail verification with a file location. When the compatibility matrix runs, then include Windows Node 22, retain existing jobs and document actual versions.

- [x] Step 1 — Red — Inspect the expanded OS and Node matrix. In a disposable fixture compare node --check for valid and malformed CJS and MJS. Verify Windows Node 22 is retained alongside existing jobs.
- [x] Step 2 — Green — fail verification with a file location. Also include Windows Node 22, retain existing jobs and document actual versions.
- [x] Step 3 — Refactor — Reuse CONTEXT.md:10 and .github/workflows/verify.yml:24. Verify both cases and run full checks, audit-diff and in-session review.

## 3. UI
N/A — no UI.

## 4. Upstream contracts and Exact File Touchpoints
**Reusable Codebase Assets**: CONTEXT.md:10 and .github/workflows/verify.yml:24. Consume Verify workflow under spec §§5–8.

- EDIT .github/workflows/verify.yml
- EDIT CONTEXT.md
- EDIT package.json
- CREATE tests/check-syntax.mjs

## 5. Error matrix
the compatibility matrix runs → include Windows Node 22, retain existing jobs and document actual versions. Redact diagnostics. Retry only after correcting the cause.

## 6. Do-Not-Invent and acceptance
Keep previous locked contracts. No synthetic passing evidence.
- [x] AC-01 WHEN a tracked CJS or MJS file has invalid syntax, THE system SHALL fail verification with a file location
- [x] AC-02 WHEN the compatibility matrix runs, THE system SHALL include Windows Node 22, retain existing jobs and document actual versions

## 7. Completion proof
**Verification Command**: `npm test && npm run eval:smoke && npm run pack:check`

Baseline: npm run check:syntax was missing and the matrix omitted Windows 22. node .scratch/w3-controls.cjs (exit 0) exercised tracked CJS and MJS files including spaces. Valid input exited 0 and invalid input exited 1 with file and line. Reviewed six jobs: Node 26 on Linux, Intel macOS and Windows, Node 24 on Linux, Node 22 on Linux and Windows. Local checks used Windows Node 24.21.0. Remote jobs not executed.

**Downstream Contracts**: Verify workflow.

**Verification Output**: npm test (39/39), npm run check:syntax, npm run eval:smoke (5/5), npm run pack:check and node .agents/skills/implement/scripts/audit-diff.mjs exited 0.

**Post-Ticket Review**: Tier 2 APPROVE. Local controls in .scratch are disposable.
