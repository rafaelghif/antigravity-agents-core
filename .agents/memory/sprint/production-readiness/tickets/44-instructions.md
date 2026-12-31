# Ticket #44 Focused agent instructions

- **Wave**: `Wave 4` | **Size**: `M`
- **Status**: `done`
- **Blocked by**: `None`
- **Source Requirements**: `REQ-044`
- **Source Decisions**: `DEC-013`

## 1. Scope

Keep platform skills and rules focused on behavior evidenced by the consumer project.

## 2. Implementation

### Reusable Codebase Assets

Reuse the existing entry points described in the specification.

- **Do-Not-Invent**: Keep the published file and CLI contracts unless the audit requires a correction.
- **Verification Command**: `npm test && npm run eval:smoke && npm run pack:check`
- [x] Reproduce, implement, and verify.

### Exact File Touchpoints

- `.agents/skills/implement/SKILL.md`
- `.agents/skills/project-init/SKILL.md`
- `.agents/skills/project-init/resources/openapi-template.yaml`
- `.agents/skills/project-init/resources/schema-template.md`
- `.agents/rules/coding-standards.md`
- `.agents/rules/database-migrations.md`
- `.agents/sidecars/repo-health/sidecar.json`
- `.agents/skills/wave-execute/SKILL.md`

## 3. UI

N/A. CLI and workspace governance.

## 4. Settled Decisions Carried Through

- DEC-013 Correct the verified release blockers and remove measured duplication while retaining existing public interfaces and testing upgrades from supported inputs.

## 5. Failure handling

Report invalid or unavailable evidence and keep retry possible.

## 6. Acceptance

- **AC-01** WHEN an agent initializes or changes a project, THE AAC guidance SHALL match the verified project scope and require applicable public checks.

## 7. Review and evidence

npm test, npm run eval:smoke, and npm run pack:smoke (exit 0); live Flash probe stopped at authentication.
