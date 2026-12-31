# Ticket #41 Installed hook lifecycle

- **Wave**: `Wave 1` | **Size**: `M`
- **Status**: `done`
- **Blocked by**: `None`
- **Source Requirements**: `REQ-041`
- **Source Decisions**: `DEC-013`

## 1. Scope

Verify and preserve installed hook ownership and run the handler relative to its own configuration.

## 2. Implementation

### Reusable Codebase Assets

Reuse the existing entry points described in the specification.

- **Do-Not-Invent**: Keep the published file and CLI contracts unless the audit requires a correction.
- **Verification Command**: `npm test && npm run eval:smoke && npm run pack:check`
- [x] Reproduce, implement, and verify.

### Exact File Touchpoints

- `bin/cli.mjs`
- `.agents/hooks.json`
- `.agents/run-hook.cjs`
- `tests/aac.test.mjs`

## 3. UI

N/A. CLI and workspace governance.

## 4. Settled Decisions Carried Through

- DEC-013 Correct the verified release blockers and remove measured duplication while retaining existing public interfaces and testing upgrades from supported inputs.

## 5. Failure handling

Report invalid or unavailable evidence and keep retry possible.

## 6. Acceptance

- **AC-01** WHEN an installed workspace has custom hooks or an invalid hook configuration, THE the CLI and hook runner SHALL preserve custom settings, report invalid health, and dispatch the installed handler.

## 7. Review and evidence

npm test and npm run pack:smoke (exit 0); v6.7.4, v6.8.0, and v7.0.0 lifecycle fixtures and concurrent same-target install passed.
