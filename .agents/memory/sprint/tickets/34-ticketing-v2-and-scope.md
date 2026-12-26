# Ticket #34: Ticketing v2 (Typed Slices, Contract/ADR Refs, `--check-scope` & `initCommand`)

- **Wave**: `Wave 2` | **Size**: `M` | **Risk Tier**: `Tier 1` | **Quality Tier**: `production`
- **Status**: `done`
- **Blocked by**: `#30` | **Unblocks**: `#35, #37`
- **External blocker**: `None`
- **Spec / DDR**: `.agents/memory/specs/enterprise-harness-v7.md`, `.agents/memory/discovery/enterprise-harness-v7.md`
- **Source Requirements**: `REQ-006` | **Source Decisions**: `DEC-002`, `DEC-007` | **Traceability**: `INV-013`, `ERR-003`

## 1. Outcome, Scope & Settled Decisions (Verbatim From `/discover`)
- **Demoable Outcome**: `validate-board.mjs` stays 100% compatible with legacy `v1` `STATE.json` boards while supporting `v2` fields (`type`, `sliceType`, `contractRefs`, `migrationRef`, `adrRefs`, top-level `initCommand`), warning when `touchpoints[]` exceeds `ticketScope.maxTouchpoints` (default `8`), and offering `--check-scope [--base=<ref>]` to catch edited files outside the active ticket's `touchpoints[]` (warn exit `0` vs strict exit `1`).
- **Settled Decisions Carried Through (DO NOT DROP OR PARAPHRASE)**:
  - `DEC-002`: Default `enforcement.scopeDrift` is `"warn"`; `"strict"` exits `1`.
  - `DEC-007`: Optional backward-compatible fields: `type` (`feature`\|`bug`\|`spike`\|`migration`\|`refactor`\|`chore`), `sliceType` (`vertical`\|`enabler`), `contractRefs[]`, `migrationRef`, `adrRefs[]`, top-level `initCommand`, `--check-scope`, and touchpoint ceiling warning (`> maxTouchpoints`, default `8`). Legacy v1 `STATE.json` boards stay valid.
- **In Scope**:
  - Extend `.agents/skills/to-tickets/scripts/validate-board.mjs` (validate optional v2 enums/arrays, warn on `touchpoints.length > maxTouchpoints` or non-`vertical` feature slice without justification, implement `--check-scope [--base=<ref>]`, surface `type`/`sliceType`/`contractRefs`/`migrationRef`/`adrRefs`/`initCommand` in `--brief=#<ID>`).
  - Update `.agents/skills/to-tickets/resources/state-template.json` to `version: 2` (or `version: 1` with optional v2 fields — keep validator accepting both `1` and `2`!).
  - Update `.agents/skills/to-tickets/resources/ticket-template.md` with compact `Type` / `Slice` / `Contracts / ADR / Migration` header line and guidance for lean `bug`/`spike`/`migration`/`refactor`/`chore` slices.
  - Update `.agents/skills/to-tickets/SKILL.md` to document Ticketing v2 vertical slicing, typed fields, `initCommand`, and `--check-scope`.
- **Out of Scope / Do-Not-Touch**:
  - Do NOT break existing `validate-board.mjs` tests or archived v1 boards.
  - Do NOT execute `initCommand` inside `validate-board.mjs` (`INV-014` — display only).
  - Do NOT modify `bin/cli.mjs` (owned by `#30` and `#36`).

## 2. User Flow & Ordered Execution Steps
- **Happy Path Flow**: Developer creates a `v2` sprint board with typed `feature` (`vertical`) and `migration` (`enabler`) tickets referencing `docs/openapi.yaml` and `ADR-0007` → runs `--brief=#01` (sees contracts & `initCommand`) → implements within `touchpoints[]` → runs `--check-scope` → clean exit `0`.
- **Edge & Failure Flows**: Legacy `v1` board with none of the new fields passes unchanged; invalid `type` (`"epic"`) or invalid `sliceType` fails validation; editing a file outside `touchpoints[]` emits a clear warning (exit `0`) in `warn` mode or fails (exit `1`) when `harness.json` sets `enforcement.scopeDrift: "strict"` (or `--strict` flag passed); ticket with `> 8` touchpoints emits a split warning without breaking valid boards.
- **Execution Checklist**:
  - [x] Step 1: Extend `validate-board.mjs` for optional `v2` fields (`type`, `sliceType`, `contractRefs`, `migrationRef`, `adrRefs`, `initCommand`), `maxTouchpoints` warning, `--brief` output enrichment, and `--check-scope [--base=<ref>] [--strict]`.
  - [x] Step 2: Update `.agents/skills/to-tickets/resources/state-template.json`, `ticket-template.md`, and `SKILL.md` (keeping `to-tickets` desc `<= 180` chars).
  - [x] Step 3: Add `v7 ticketing v2 & scope` tests in `tests/aac.test.mjs` covering v1 compat, v2 valid/invalid enums, `maxTouchpoints` boundary (`8` vs `9`), `--check-scope` clean/warn/strict, and `--brief` contract surfacing (never executing `initCommand`).
  - [x] Step 4: Run Verification Command, `audit-diff.mjs`, and `/code-review`.

## 3. UI / UX & Anti-Slop Visual Spec
`N/A — no UI`

## 4. Upstream Contracts, Reusable Assets & Exact File Touchpoints
- **Upstream Contracts Consumed**: `#30` (`harness-config.cjs` `ticketScope.maxTouchpoints` and `enforcement.scopeDrift`).
- **Reusable Codebase Assets (`path:symbol`)**: `.agents/skills/to-tickets/scripts/validate-board.mjs`, `.agents/harness-config.cjs` (`loadHarnessConfig`).
- **Config & Structured Logger Seams**: `.agents/harness.json` (`ticketScope.maxTouchpoints`, `enforcement.scopeDrift`).
- **Callers Checked (`rg -n`)**: `tests/aac.test.mjs`, `.agents/skills/implement/SKILL.md`, `.agents/skills/to-tickets/SKILL.md`.

### Exact File Touchpoints
| Action | File Path | Symbols / Exports | Responsibility |
| :--- | :--- | :--- | :--- |
| `MODIFY` | `.agents/skills/to-tickets/scripts/validate-board.mjs` | `validateAndHandleStateJson`, `--check-scope` | v1/v2 validation, scope-drift check & brief enrichment |
| `MODIFY` | `.agents/skills/to-tickets/resources/state-template.json` | v2 template | Optional typed ticket, contract refs & `initCommand` |
| `MODIFY` | `.agents/skills/to-tickets/resources/ticket-template.md` | Ticket header | `Type`, `Slice`, `Contracts / Migration / ADR` |
| `MODIFY` | `.agents/skills/to-tickets/SKILL.md` | Workflow guide | Typed vertical slicing & `--check-scope` usage |
| `MODIFY` | `tests/aac.test.mjs` | `v7 ticketing v2 & scope` | Compat, boundary, scope-drift & security tests |

## 5. Contracts, Invariants & Error Matrix
- **Public Seam**: `node .agents/skills/to-tickets/scripts/validate-board.mjs <STATE.json|SPRINT.md> [--check-scope] [--base=<ref>] [--strict] [--brief=#<ID>] [--sync] [--check-locks]`.
- **Invariants**: `INV-013` (v1 boards valid; `scopeDrift` default warn), `INV-014` (`initCommand` never executed by validator).

| Surface / Field | Type, Bounds & Format | Error Condition (`ERR-###`) | Status / Exit Code & Recovery |
| :--- | :--- | :--- | :--- |
| `ticket.type` | `feature\|bug\|spike\|migration\|refactor\|chore` | invalid enum | exit `1` listing valid types |
| `ticket.sliceType` | `vertical\|enabler` | invalid enum | exit `1` listing valid values |
| `touchpoints.length` | int `<= maxTouchpoints` (def `8`) | `> maxTouchpoints` | warn on `stderr` (suggest splitting ticket) |
| `--check-scope` | git changed files vs `touchpoints[]` | extra out-of-scope file | warn (`exit 0`) in `warn`, `exit 1` in `strict` (`ERR-003`) |

## 6. Do-Not-Invent Guards & Acceptance Criteria
- **Do-Not-Invent**: Do NOT reject existing v1 `STATE.json` boards missing `type`/`sliceType`/`contractRefs`. Do NOT remove or weaken `--check-locks`, DAG cycle checks, or wave monotonicity checks.
- **Verification Command**: `npm test`
- [x] `AC-01`: **WHEN** `validate-board.mjs` validates a legacy `v1` board and a typed `v2` board, **THE** validator **SHALL** pass both, reject invalid `type`/`sliceType` enums, and emit a split warning when `touchpoints.length > maxTouchpoints` (`REQ-006`, `INV-013`).
- [x] `AC-02`: **WHEN** `--check-scope` runs with edits outside the active ticket's `touchpoints[]`, **THE** validator **SHALL** warn (`exit 0`) in `warn` mode and fail (`exit 1`) in `strict` mode, listing each out-of-scope path (`REQ-006`, `ERR-003`).
- [x] `AC-03` (**Security**): **WHEN** `--brief=#<ID>` renders a ticket declaring `initCommand` and `contractRefs`, **THE** validator **SHALL** display them as data without ever executing `initCommand` (`INV-014`).

## 7. Completion Proof & Downstream Contracts
- **Post-Ticket Review**: `Tier 1 APPROVE` (nit: optional prototype-key guard on `STATE.json` `initCommand` can share helper with `harness-config.cjs`) | **Commit SHA**: `pending (uncommitted)`
- **Verification Output**: `npm test && npm run pack:check && audit-diff.mjs && validate-board.mjs --check-scope` -> `exit 0` (`29/29 pass`, live `--check-scope` clean on `#32, #33, #34; 13 file(s) in scope` and `WARN` emitted on `#30` `10 > 8`).
- **Downstream Contracts**: `validate-board.mjs` supporting `v1`/`v2` `STATE.json`, `--check-scope`, `--base=<ref>`, `--strict`, and enriched `--brief`; `state-template.json` (`version: 2`), `ticket-template.md`, and `to-tickets/SKILL.md`.
- [x] Ran `node .agents/skills/to-tickets/scripts/validate-board.mjs .agents/memory/sprint/STATE.json --sync --check-locks`
