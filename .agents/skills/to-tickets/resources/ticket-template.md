# Ticket #<NN>: <Outcome-Oriented Title>

- **Size**: `S` \| `M` | **Risk Tier**: `Tier 0` \| `Tier 1` \| `Tier 2` | **Quality Tier**: `production`
- **Status**: `ready` \| `in-progress` \| `in-review` \| `done` \| `blocked`
- **Blocked by**: `None` (or comma-separated ticket IDs)
- **External blocker**: <owner and condition to resume, omit when absent>
- **Spec / DDR**: `.agents/memory/specs/<feature-slug>.md`, `.agents/memory/discovery/<feature-slug>.md`
- **Source Requirements**: `REQ-###`, `NFR-###` | **Source Decisions**: `DEC-###` | **Traceability**: `INV-###`, `SEC-###`, `ERR-###`

## 1. Outcome & Scope
- **Demoable Outcome**: <single observable production outcome>
- **Scope**: <capability, boundaries, and explicit exclusions>

## 2. Reusable Codebase Assets & Touchpoints
- **Reuse (`path:symbol`)**: <UI primitives/tokens, utils, hooks, clients, schemas — or `N/A — reason`>
- **Config & Structured Logger Seams**: <when changed, link `path:symbol` and env names>
- **Callers Checked (`rg -n`)**: <affected `path:line` or `None — net-new seam`>

### Exact File Touchpoints
| Action | File Path | Symbols / Exports | Responsibility |
| :--- | :--- | :--- | :--- |
| `CREATE` \| `MODIFY` \| `DELETE` | `<exact/path>` | `<exact symbol>` | `<single responsibility>` |

## 3. Contracts, Invariants & Data, Schema & Error Matrix
- **Invariants & Rules**: <applicable source IDs or links, plus ticket-specific values and upstream contract deltas>
- **Public Seam**: `<exported signature / endpoint / CLI contract>`

| Surface / Field | Type, Bounds & Format | Error Condition (`ERR-###`) | Status / Code & Recovery |
| :--- | :--- | :--- | :--- |
| `<field / arg>` | `<required/optional, min/max, unit>` | `<invalid/missing/unauthorized>` | `<400/401/403/404/exit 1 + recovery>` |

## 4. Do-Not-Invent Guards & Acceptance Criteria
- **Do-Not-Invent**: <ticket-specific forbidden assumptions; STOP & call `ask_question` on unmapped gaps>
- **Verification Command**: `<exact command from spec/CONTEXT.md>`
- [ ] **Given** `<precondition>`, **when** `<action>`, **then** `<expected outcome>` (`REQ-###`).
- [ ] **Edge / Auth / Failure**: Boundaries (`N-1`/`N`/`N+1`), invalid input, auth/idempotency, and failure mode tested.

## 5. Completion Proof & Downstream Delta
- **Post-Ticket Self-Check & Review**: `<pending | Tier 0 deterministic PASS | Tier 1/2 APPROVE>` | **Commit SHA**: `<pending | sha>`
- **Verification Output**: `<pending | cmd -> exit 0>`
- **Downstream Contracts**: <new path:symbol, env keys, or schemas needed by unblocked tickets; omit if none>
