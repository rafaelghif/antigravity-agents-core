# Ticket #57 Integrate v7.2.0

- **Wave**: `Wave 5` | **Size**: `M`
- **Status**: `done`
- **Blocked by**: `#41, #42, #43, #44`
- **Source Requirements**: `REQ-045`
- **Source Decisions**: None
- **Verification Command**: `npm run check:syntax && npm test && npm run eval:smoke && npm run pack:check`

### Reusable Codebase Assets

Use the existing hook runner, board parser, handoff skill, and packed lifecycle verifier.

**Do-Not-Invent**. Retain the published context and configuration contracts.

### Exact File Touchpoints

See the canonical `STATE.json` entry for this ticket.

- [x] Integrate the audited patch with upstream v7.1.1 context and verification behavior and ship a version-consistent v7.2.0 artifact.

## Acceptance

- **AC-01** WHEN a workspace upgrades from v7.1.1 to v7.2.0, THE AAC package SHALL preserve scoped resume, existing project data, and the new verification and installer behavior.

## Evidence

Linux Node 22.24.0, 24.24.0, and 26.15.1 passed syntax, all 49 tests, five smoke scenarios, and the packed lifecycle. Released v7.1.0 and v7.1.1 fixtures migrated into the v7.2.0 tarball with their hook settings and scoped resume intact. Review verdict `APPROVE`. GitHub Actions and native Windows and macOS runs remain pending.
