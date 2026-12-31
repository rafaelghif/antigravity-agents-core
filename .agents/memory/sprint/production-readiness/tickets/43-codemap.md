# Ticket #43 Bounded workspace scans

- **Wave**: `Wave 3` | **Size**: `M`
- **Status**: `done`
- **Blocked by**: `None`
- **Source Requirements**: `REQ-043`
- **Source Decisions**: `DEC-013`

## 1. Scope

Use the canonical harness parser and remove repeated processing on large repositories.

## 2. Implementation

### Reusable Codebase Assets

Reuse the existing entry points described in the specification.

- **Do-Not-Invent**: Keep the published file and CLI contracts unless the audit requires a correction.
- **Verification Command**: `npm test && npm run eval:smoke && npm run pack:check`
- [x] Reproduce, implement, and verify.

### Exact File Touchpoints

- `.agents/skills/index-project/scripts/scan-repo.mjs`
- `.agents/session-start.cjs`
- `.agents/policy-rules.cjs`
- `tests/aac.test.mjs`

## 3. UI

N/A. CLI and workspace governance.

## 4. Settled Decisions Carried Through

- DEC-013 Correct the verified release blockers and remove measured duplication while retaining existing public interfaces and testing upgrades from supported inputs.

## 5. Failure handling

Report invalid or unavailable evidence and keep retry possible.

## 6. Acceptance

- **AC-01** WHEN the operator checks CODEMAP with exclusion globs or a small byte limit, THE CODEMAP SHALL enforce the configured limit and reuse validated scan inputs.

## 7. Review and evidence

npm test (exit 0) on all three Node lines; 50,000-file/64-glob CODEMAP median 313 ms versus 3,177 ms on audit fixture.
