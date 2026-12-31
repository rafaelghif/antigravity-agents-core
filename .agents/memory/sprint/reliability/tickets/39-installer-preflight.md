# Ticket #39 Installer preflight

- **Wave**: `Wave 1` | **Size**: `S` | **Risk Tier**: `Tier 2`
- **Status**: `done`
- **Blocked by**: `None`
- **Source Requirements**: `REQ-011`, `REQ-012`
- **Source Decisions**: `DEC-011`

## 1. Scope

- **Demoable Outcome**: Installer preflight preserves the existing workflow with verified failure handling.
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
| `bin/cli.mjs` | Update scoped behavior or verification |
| `tests/aac.test.mjs` | Update scoped behavior or verification |
| `README.md` | Update scoped behavior or verification |

## 3. UI

N/A. CLI task.

## 4. Settled decisions

- `DEC-011` Plan and validate installer write targets before applying managed changes. Preserve diagnostic backups and existing conflict recovery.

## 5. Failure handling

Exit nonzero with an actionable diagnostic.

## 6. Acceptance

- **AC-01** WHEN preflight rejects an input, THE installer SHALL leave managed target and sidecar files unchanged.
- **AC-02** WHEN the caller repairs an invalid target, THE installer SHALL complete on retry and preserve existing conflict semantics.

## 7. Review and evidence

- **Downstream Contracts**: See the specification.

- **Verification Output**: npm test (37/37), smoke eval (5/5), pack check, strict doctor and audit diff passed.
- **Post-Ticket Review**: APPROVE.
