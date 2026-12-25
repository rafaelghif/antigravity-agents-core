# Ticket #<NN>: <Outcome-Oriented Title>

- **Wave**: `Wave 1` | **Size**: `S` \| `M` | **Risk Tier**: `Tier 0` \| `Tier 1` \| `Tier 2` | **Quality Tier**: `production`
- **Status**: `ready` \| `in-progress` \| `in-review` \| `done` \| `blocked`
- **Blocked by**: `None` (or unique comma-separated IDs, e.g. `#01, #02`) | **Unblocks**: `None` (or `#03`)
- **External blocker**: `None` (or owner + exact condition to unblock; keeps ticket `blocked` even when `Blocked by` tickets are `done`)
- **Spec / DDR**: `.agents/memory/specs/<feature-slug>.md`, `.agents/memory/discovery/<feature-slug>.md`
- **Source Requirements**: `REQ-###`, `NFR-###` | **Source Decisions**: `DEC-###` | **Traceability**: `INV-###`, `SEC-###`, `ERR-###`

## 1. Outcome, Scope & Settled Decisions (Verbatim From `/grill-me` / DDR)
- **Demoable Outcome**: <one concrete, observable production behavior>
- **Settled Decisions Carried Through (DO NOT DROP OR PARAPHRASE)**:
  - `DEC-###`: <exact decision, rejected alternative, and specific constraint/value/copy agreed by the user>
- **In Scope**: <exact capabilities delivered by this slice>
- **Out of Scope / Do-Not-Touch**: <explicit files, modules, or behaviors this ticket must NOT modify>

## 2. User Flow & Ordered Execution Steps
- **Happy Path Flow**: <step 1 -> step 2 -> observable result>
- **Edge & Failure Flows**: <empty/invalid/unauthorized/timeout/retry user-visible behavior>
- **Execution Checklist**:
  - [ ] Step 1: <smallest verifiable step with exact file/symbol>
  - [ ] Step 2: <implementation step>
  - [ ] Step 3: <public-seam tests covering happy, boundary, auth, and failure paths>
  - [ ] Step 4: <run Verification Command, audit diff, review, and populate §7>

## 3. UI / UX & Anti-Slop Visual Spec *(or `N/A — no UI`)*
- **Layout, Density & Visual Direction**: <e.g., compact data table / master-detail split / single-column form; focal point; single primary CTA>
- **Exact Copy & Labels**: <real headings, buttons, empty-state text, inline error copy — zero generic AI filler>
- **States Matrix**: `loading` (skeleton) · `empty` (copy + CTA) · `validation error` · `server/offline error` (retry) · `disabled/in-flight` · `responsive` (mobile → desktop)
- **Anti-Slop Check**: No default purple gradients, no nested card-in-card shadows, no uniform icon-card grids unless data demands it, `tabular-nums` for numbers, WCAG AA contrast.

## 4. Upstream Contracts, Reusable Assets & Exact File Touchpoints
- **Upstream Contracts Consumed**: <blocker `#NN` `Downstream Contracts` — exact `path:symbol`, env key, or schema; `None` if Wave 1>
- **Reusable Codebase Assets (`path:symbol`)**: <UI primitives/tokens, utils, hooks, clients, schemas — or `N/A — reason`>
- **Config & Structured Logger Seams**: <exact env keys / logger helper if touched>
- **Callers Checked (`rg -n`)**: <affected `path:line` or `None — net-new seam`>

### Exact File Touchpoints
| Action | File Path | Symbols / Exports | Responsibility |
| :--- | :--- | :--- | :--- |
| `CREATE` \| `MODIFY` \| `DELETE` | `<exact/path>` | `<exact symbol>` | `<single responsibility>` |

## 5. Contracts, Invariants & Error Matrix
- **Public Seam**: `<exported signature / HTTP endpoint / CLI command>`
- **Invariants**: <applicable `INV-###` / `ST-###` rules and exact concrete values>

| Surface / Field | Type, Bounds & Format | Error Condition (`ERR-###`) | Status / Exit Code & Recovery |
| :--- | :--- | :--- | :--- |
| `<field / arg>` | `<required/optional, min/max, unit>` | `<invalid/missing/unauthorized>` | `<400/401/403/404/exit 1 + recovery>` |

## 6. Do-Not-Invent Guards & Acceptance Criteria
- **Do-Not-Invent**: <forbidden assumptions; STOP & call `ask_question` on unmapped gaps before writing code>
- **Verification Command**: `<exact runnable command from spec/CONTEXT.md>`
- Mirror exact `STATE.json` EARS criteria IDs (`AC-01`, `AC-02`, ...):
- [ ] `AC-01`: **WHEN** `<trigger>`, **THE** `<system>` **SHALL** `<exact observable outcome>` (`REQ-###`, `DEC-###`).
- [ ] `AC-02` (**Edge / Auth / Failure**): **IF** `<invalid/empty/unauthorized/failure>`, **THE** `<system>` **SHALL** `<safe bounded response>` (`SEC-###`, `ERR-###`).

## 7. Completion Proof & Downstream Contracts
- **Post-Ticket Review**: `<pending | Tier 0 deterministic PASS | Tier 1/2 APPROVE>` | **Commit SHA**: `<pending | sha>`
- **Verification Output**: `<pending | exact command -> exit 0 (X/X pass)>`
- **Downstream Contracts**: <exact `path:symbol`, env keys, or schemas produced for dependent tickets; `None` if terminal>
- [ ] Ran `node .agents/skills/to-tickets/scripts/validate-board.mjs .agents/memory/sprint/STATE.json --sync --check-locks` (unblocks eligible dependents, recomputes `boardStatus`, and syncs `SPRINT.md` + ticket files)
