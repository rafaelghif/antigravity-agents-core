# Ticket #42 Verification outcomes

- **Wave**: `Wave 2` | **Size**: `M`
- **Status**: `done`
- **Blocked by**: `None`
- **Source Requirements**: `REQ-042`
- **Source Decisions**: `DEC-013`

## 1. Scope

Make Stop and board verification report unavailable or invalid evidence accurately.

## 2. Implementation

### Reusable Codebase Assets

Reuse the existing entry points described in the specification.

- **Do-Not-Invent**: Keep the published file and CLI contracts unless the audit requires a correction.
- **Verification Command**: `npm test && npm run eval:smoke && npm run pack:check`
- [x] Reproduce, implement, and verify.

### Exact File Touchpoints

- `.agents/stop-quality.cjs`
- `.agents/skills/to-tickets/scripts/validate-board.mjs`
- `.github/workflows/publish-package.yml`
- `.agents/skills/implement/scripts/audit-diff.mjs`
- `tests/aac.test.mjs`

## 3. UI

N/A. CLI and workspace governance.

## 4. Settled Decisions Carried Through

- DEC-013 Correct the verified release blockers and remove measured duplication while retaining existing public interfaces and testing upgrades from supported inputs.

## 5. Failure handling

Report invalid or unavailable evidence and keep retry possible.

## 6. Acceptance

- **AC-01** WHEN a Stop check is unavailable or a board change violates a lock, THE verification SHALL reject the invalid evidence and leave a rejected board unchanged.

## 7. Review and evidence

npm test (exit 0) on Node 22.24.0, 24.24.0, and 26.15.1; strict unavailable index, ignored-input freshness, and board lock regression passed.
