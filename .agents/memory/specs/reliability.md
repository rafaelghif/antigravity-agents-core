# AAC reliability improvements

- **Readiness Verdict**: READY FOR TICKETS
- **Verification Command**: `npm test && npm run eval:smoke && npm run pack:check`

## 1. Scope

Two independent slices cover installer preflight and committed PR auditing. Preserve the existing SLNX changes and published version.

## 2. Reuse

Reuse managed-file hashes, atomic writes, bounded JSON, the line diff parser, policy sensors, and Verify.

## 3. Settled decisions

- DEC-011 Plan and validate installer write targets before applying managed changes. Preserve diagnostic backups and existing conflict recovery.
- DEC-012 Audit the committed pull request delta with an explicit base and head. Keep working-tree auditing as the default.

## 4. Functional requirements

| ID | Requirement |
| --- | --- |
| REQ-011 | Preflight before managed target or sidecar writes |
| REQ-012 | Safe retry after repairing input and zero-write dry run |
| REQ-013 | Scan committed additions and reject unavailable ranges |
| REQ-014 | Audit the pull request using CI event SHAs |
## 5. Runtime flow

```mermaid
sequenceDiagram
    CLI->>Planner: Read inputs and validate planned writes
    Planner-->>CLI: Complete plan or failure
    CLI->>Workspace: Apply validated plan and persist manifest
```

Audit resolves the supplied commits, finds their merge base, and runs bounded checks on added lines. UI, database, HTTP, and service topology are inapplicable to these CLI paths.

## 6. Safety

Validate deterministic path and config failures before applying changes. Preserve backup diagnostics for malformed controls. Apply-time I/O failures still use existing atomic writes and retry. Use resolved Git identifiers and merge-base policy for committed changes.

## 7. Configuration

No new dependencies. Base and head are required together. Existing CLI calls and JSON flags remain supported.

## 8. Rollout and verification

Ship through the existing release process. Verify on temporary targets and a clean committed PR fixture. Rollback uses the previous CLI and workflow revisions.

## 9. Traceability Matrix

| Source ID | Requirement | Public seam | Verification |
| --- | --- | --- | --- |
| REQ-011 | Preflight before managed target or sidecar writes | AAC init and upgrade | Malformed hooks and conflicting output fixtures |
| REQ-012 | Safe retry after repairing input and zero-write dry run | AAC init and upgrade and dry run | Recovery and conflict fixtures |
| REQ-013 | Scan committed additions and reject unavailable ranges | audit-diff CLI | Divergent and missing Git revision fixtures |
| REQ-014 | Audit the pull request using CI event SHAs | GitHub Verify workflow | Workflow contract and committed-range fixture |
