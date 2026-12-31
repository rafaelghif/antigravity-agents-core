# Ticket #58 Normalize Windows board sync paths

- **Wave**: `Wave 6` | **Size**: `S`
- **Status**: `done`
- **Blocked by**: `#57`
- **Source Requirements**: `REQ-046`
- **Source Decisions**: None
- **Verification Command**: `npm test && npm run pack:check`

### Reusable Codebase Assets

Reuse native path resolution in the board validator.

**Do-Not-Invent**. Retain the existing board and ticket formats and containment guard.

### Exact File Touchpoints

- `.agents/skills/to-tickets/scripts/validate-board.mjs`
- `CHANGELOG.md`

- [x] Synchronize valid sprint boards under Windows path aliases while rejecting symlinked ticket paths.

## Acceptance

- **AC-01** WHEN a sprint board is reached through a Windows path alias, THE board validator SHALL synchronize its valid local projections and preserve the ticket path containment check.

## Evidence

The first release PR run failed the existing board sync test on both Windows runners. The local alias-boundary reproduction failed before the fix, passed afterward, returned board-relative paths and still rejected a symlinked ticket. Linux verification passed. The release requires a green native rerun.
