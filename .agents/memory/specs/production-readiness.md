# AAC production readiness

- **Readiness Verdict**: READY FOR TICKETS
- **Verification Command**: `npm test && npm run eval:smoke && npm run pack:check`

## 1. Scope
Cover the audited workspace hook lifecycle, trustworthy verification, CODEMAP scaling, and model instructions.

## 2. Reuse
Use the existing installer plan, bounded file loader, harness validation, Git diff parser, board validator, and test fixtures.

## 3. Settled decisions
- DEC-013 Correct the verified release blockers and remove measured duplication while retaining existing public interfaces and testing upgrades from supported inputs.

## 4. Requirements

| ID | Requirement |
| --- | --- |
| REQ-041 | Verify and preserve installed hook ownership and run the handler relative to its own configuration. |
| REQ-042 | Make Stop and board verification report unavailable or invalid evidence accurately. |
| REQ-043 | Use the canonical harness parser and remove repeated processing on large repositories. |
| REQ-044 | Keep platform skills and rules focused on behavior evidenced by the consumer project. |
| REQ-045 | Integrate the audited patch with upstream v7.1.1 context and verification behavior and ship a version-consistent v7.2.0 artifact. |
| REQ-046 | Synchronize valid sprint boards under Windows path aliases while rejecting symlinked ticket paths. |

## 5. Runtime flow
```mermaid
sequenceDiagram
    Config->>Hook: Launch from configuration directory
    Hook->>Workspace: Resolve event target and verify
    Hook-->>Config: Emit bounded event response
```

## 6. Compatibility and operations
Maintain local Node CLI flags, supported manifest and board versions, and existing hooks JSON group names. Exercise fresh install, non-destructive upgrade, and failure retry.

## 7. Performance
Use bounded path and output budgets and rerun the audited CODEMAP fixture.

## 8. Rollout
Run deterministic checks before review. Validate the packed artifact with older-tag upgrade fixtures. UI and service contracts are inapplicable.

## 9. Traceability

| Source ID | Public seam | Verification |
| --- | --- | --- |
| REQ-041 | Installed hook lifecycle | Verify and preserve installed hook ownership and run the handler relative to its own configuration. |
| REQ-042 | Verification outcomes | Make Stop and board verification report unavailable or invalid evidence accurately. |
| REQ-043 | Bounded workspace scans | Use the canonical harness parser and remove repeated processing on large repositories. |
| REQ-044 | Focused agent instructions | Keep platform skills and rules focused on behavior evidenced by the consumer project. |
| REQ-045 | Packed upgrade and scoped resume | Integrate the audited patch with upstream v7.1.1 context and verification behavior and ship a version-consistent v7.2.0 artifact. |
| REQ-046 | Board sync | Synchronize valid sprint boards under Windows path aliases while rejecting symlinked ticket paths. |
