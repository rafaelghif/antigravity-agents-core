# AAC reliability sprint

- **Board Status**: `DONE`
- **Spec**: [Reliability](../../specs/reliability.md)
- **Verification Command**: `npm test && npm run eval:smoke && npm run pack:check`

| Wave | Ticket | Title | Status | Blocked By |
| --- | --- | --- | --- | --- |
| Wave 1 | [`#39`](tickets/39-installer-preflight.md) | Installer preflight | `done` | None |
| Wave 2 | [`#40`](tickets/40-committed-pr-audit.md) | Committed PR diff audit | `done` | None |

## Traceability Matrix

| Source ID | Requirement | Ticket(s) | Public Seam | Test(s) |
| --- | --- | --- | --- | --- |
| REQ-011 | Preflight before managed target or sidecar writes | #39 | AAC init and upgrade | Malformed hooks and conflicting output fixtures |
| REQ-012 | Safe retry after repairing input and zero-write dry run | #39 | AAC init and upgrade and dry run | Recovery and conflict fixtures |
| REQ-013 | Scan committed additions and reject unavailable ranges | #40 | audit-diff CLI | Divergent and missing Git revision fixtures |
| REQ-014 | Audit the pull request using CI event SHAs | #40 | GitHub Verify workflow | Workflow contract and committed-range fixture |
