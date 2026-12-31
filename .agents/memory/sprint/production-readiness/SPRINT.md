# AAC production readiness sprint

- **Board Status**: `DONE`
- **Spec**: [Production readiness](../../specs/production-readiness.md)
- **Verification Command**: `npm test && npm run eval:smoke && npm run pack:check`

| Wave | Ticket | Title | Status | Blocked By |
| --- | --- | --- | --- | --- |
| Wave 1 | [`#41`](tickets/41-installed-hooks.md) | Installed hook lifecycle | `done` | None |
| Wave 2 | [`#42`](tickets/42-verification.md) | Verification outcomes | `done` | None |
| Wave 3 | [`#43`](tickets/43-codemap.md) | Bounded workspace scans | `done` | None |
| Wave 4 | [`#44`](tickets/44-instructions.md) | Focused agent instructions | `done` | None |
| Wave 5 | [`#57`](tickets/57-integrate-release.md) | Integrate v7.2.0 | `done` | #41, #42, #43, #44 |
| Wave 6 | [`#58`](tickets/58-windows-board-sync.md) | Normalize Windows board sync paths | `done` | #57 |

## Traceability Matrix

| Source ID | Requirement | Ticket(s) | Public Seam | Test(s) |
| --- | --- | --- | --- | --- |
| REQ-041 | Verify and preserve installed hook ownership and run the handler relative to its own configuration. | #41 | Installed hook lifecycle | Public regression and suite |
| REQ-042 | Make Stop and board verification report unavailable or invalid evidence accurately. | #42 | Verification outcomes | Public regression and suite |
| REQ-043 | Use the canonical harness parser and remove repeated processing on large repositories. | #43 | Bounded workspace scans | Public regression and suite |
| REQ-044 | Keep platform skills and rules focused on behavior evidenced by the consumer project. | #44 | Focused agent instructions | Public regression and suite |
| REQ-045 | Integrate the audited patch with upstream v7.1.1 context and verification behavior and ship a version-consistent v7.2.0 artifact. | #57 | Packed upgrade and scoped resume | Public regression and suite |
| REQ-046 | Synchronize valid sprint boards under Windows path aliases while rejecting symlinked ticket paths. | #58 | Board sync | Windows Verify and existing auto-unblock regression |
