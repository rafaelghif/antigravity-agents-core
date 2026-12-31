# Ticket #40 Committed PR diff audit

- **Wave**: `Wave 2` | **Size**: `S` | **Risk Tier**: `Tier 2`
- **Status**: `done`
- **Blocked by**: `None`
- **Source Requirements**: `REQ-013`, `REQ-014`
- **Source Decisions**: `DEC-012`

## 1. Scope

- **Demoable Outcome**: Committed PR diff audit preserves the existing workflow with verified failure handling.
- **Out of Scope / Do-Not-Touch**: Handoff, Recall, release version, and existing SLNX work.

- **Do-Not-Invent**: Use the existing CLI arguments, policy validators, and GitHub event contract.

## 2. Implementation

### Reusable Codebase Assets

Reuse the implementation entry points named in the specification.

- **Verification Command**: `npm test && npm run eval:smoke && npm run pack:check`

- [x] Reproduce, implement and verify.

### Exact File Touchpoints

| File | Action |
| --- | --- |
| `.agents/skills/implement/scripts/audit-diff.mjs` | Update scoped behavior or verification |
| `.agents/harness-config.cjs` | Update scoped behavior or verification |
| `.github/workflows/publish-package.yml` | Update scoped behavior or verification |
| `tests/aac.test.mjs` | Update scoped behavior or verification |
| `README.md` | Update scoped behavior or verification |

## 3. UI

N/A. CLI task.

## 4. Settled decisions

- `DEC-012` Audit the committed pull request delta with an explicit base and head. Keep working-tree auditing as the default.

## 5. Failure handling

Exit nonzero with an actionable diagnostic.

## 6. Acceptance

- **AC-01** WHEN base and head are supplied, THE audit SHALL scan committed additions from their merge base to head and fail if the range is unavailable.
- **AC-02** WHEN Verify runs for a pull request, THE Linux audit step SHALL use the event base and head SHAs.

## 7. Review and evidence

- **Downstream Contracts**: See the specification.

- **Verification Output**: Full tests (38/38), smoke evals (5/5), package inspection, strict doctor, and diff audit passed on Linux. Fixture covered missing history, then a successful fetch and detection of committed lines.
- **CI pins**: Rechecked checkout v7.0.1 and setup-node v7.2.0 against their tagged commits. Hosted CI was outside local verification.
- **Post-Ticket Review**: APPROVE.
