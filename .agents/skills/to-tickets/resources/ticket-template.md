# Ticket #<NN>: <Outcome-Oriented Title>

- **Wave**: `Wave 1` | **Type**: `feature` \| `bug` \| `spike` \| `migration` \| `refactor` \| `chore` | **Slice**: `vertical` \| `enabler` | **Size**: `S` \| `M` | **Risk Tier**: `Tier 0` \| `Tier 1` \| `Tier 2` | **Quality Tier**: `production`
- **Status**: `ready` \| `in-progress` \| `in-review` \| `done` \| `blocked`
- **Blocked by**: `None` (or unique comma-separated IDs, e.g. `#01, #02`) | **Unblocks**: `None` (or `#03`)
- **External blocker**: `None` (or owner + exact condition to unblock; keeps ticket `blocked` even when `Blocked by` tickets are `done`)
- **Spec / DDR**: `.agents/memory/specs/<feature-slug>.md`, `.agents/memory/discovery/<feature-slug>.md`
- **Contracts / Migration / ADR**: `<docs/openapi.yaml, docs/SCHEMA.md | None>` · `<migration ref | None>` · `<ADR-#### | None>`
- **Source Requirements**: `REQ-###`, `NFR-###` | **Source Decisions**: `DEC-###` | **Traceability**: `INV-###`, `SEC-###`, `ERR-###`

## 1. Outcome, Scope & Settled Decisions (Verbatim From `/grill-me` / DDR)
- **Demoable Outcome**: <one concrete, observable production behavior>
- **Settled Decisions Carried Through (DO NOT DROP OR PARAPHRASE)**:
  - `DEC-###`: <exact decision, rejected alternative, and specific constraint/value/copy agreed by the user>
- **In Scope**: <exact capabilities delivered by this slice>
- **Out of Scope / Do-Not-Touch**: <explicit files, modules, or behaviors this ticket must NOT modify>

## 2. User Flow & Ordered Execution Steps

One outcome per ticket. First step in STATE.json and here must reproduce the failure from a cold start.

- Caller and owner: <path:symbol> -> <existing path:symbol>
- Fixture and focused command: <setup, input and exact invocation>
- Failure oracle: <observed wrong result vs expected public result>
- Exclusions and pending producers: <non-goals and blocking IDs>
- **Happy Path Flow**: <step 1 -> step 2 -> observable result>
- **Edge & Failure Flows**: <empty/invalid/unauthorized/timeout/retry user-visible behavior>
- **Execution Checklist**:
  - [ ] Step 1: <smallest verifiable step with exact file/symbol>
  - [ ] Step 2: <implementation step>
  - [ ] Step 3: <public-seam tests covering happy, boundary, auth, and failure paths>
  - [ ] Step 4: <run Verification Command, audit diff, review, and populate §7>

## 3. UI / UX & Anti-Slop Visual Spec *(or `N/A — no UI`; follow `/ui-ux-design`)*
- **Design Brief, Archetype, Layout & Density**: <e.g., compact operational data table / master-detail split / focused wizard / editorial landing; typography pairing; semantic tokens; focal point; single primary CTA>
- **Exact Copy & Sample Data**: <natural Bahasa Indonesia / English headings, buttons, empty-state & inline error copy + domain-authentic sample data — zero stiff AI clichés or `Lorem ipsum`/`John Doe`>
- **States Matrix**: `loading` (skeleton) · `empty` (copy + 1 CTA) · `validation error` (inline on blur) · `server/offline error` (retry + keep input) · `disabled/in-flight` · `responsive` (`320px`/`400%` reflow → desktop)
- **WCAG 2.2 AA & Anti-Slop Check**: `>= 4.5:1` / `>= 3:1` contrast, `2.4.11` Focus Not Obscured, `2.5.7` Dragging alt, `2.5.8` `24×24px` (`44px`/`48dp` touch), `3.3.7` Redundant Entry, persistent labels + `aria-describedby`, `tabular-nums`, no default purple/indigo gradients, card-in-card nesting, stacked glassmorphism, or decorative emojis.
- **Visual Critique Plan**: `<LIVE (/browser | Playwright 1440×900 + 390×844) | STATIC FALLBACK — exact reason>`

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

Repeat per changed behavior and AC. Record the public seam and fixture. Missing proof, setup failure or timeout leaves evidence incomplete and acceptance pending. Never infer an exit.

| Phase | Revision or diff | Exact command | Exit | Observation |
| --- | --- | --- | --- | --- |
| Red | <base + regression> | <command> | <exit> | <expected vs actual assertion> |
| Green | <fix> | <command> | <exit> | <same case passing> |
| Refactor | <cleanup or unchanged> | <command> | <exit> | <unchanged behavior> |
| Full verification | <final> | <command> | <exit> | <counts and limits per check> |
