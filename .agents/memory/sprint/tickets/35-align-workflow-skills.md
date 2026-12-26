# Ticket #35: Align Workflow Skills & Review Rubric to v7.0 Lifecycle & `CODEMAP.md`

- **Wave**: `Wave 3` | **Size**: `M` | **Risk Tier**: `Tier 1` | **Quality Tier**: `production`
- **Status**: `done`
- **Blocked by**: `#29, #31, #32, #33, #34` | **Unblocks**: `#37`
- **External blocker**: `None`
- **Spec / DDR**: `.agents/memory/specs/enterprise-harness-v7.md`, `.agents/memory/discovery/enterprise-harness-v7.md`
- **Source Requirements**: `REQ-007` | **Source Decisions**: `DEC-001`, `DEC-002`, `DEC-004`, `DEC-005`, `DEC-007` | **Traceability**: `INV-011`, `INV-013`

## 1. Outcome, Scope & Settled Decisions (Verbatim From `/discover`)
- **Demoable Outcome**: Every core workflow skill (`discover`, `to-spec`, `implement`, `code-review`, `review-rubric.md`, `database-migration`) speaks the same v7.0 contract: `docs/` app artifacts (`PRD`/`ARCHITECTURE`/`SCHEMA`/`openapi.yaml`), `.agents/memory/CODEMAP.md` freshness check, optional `initCommand` readiness before coding, typed `v2` tickets + `--check-scope`, warn-first vs strict `harness.json` sensors, and remediation hints.
- **Settled Decisions Carried Through (DO NOT DROP OR PARAPHRASE)**:
  - `DEC-001`: Reference `docs/{PRD,ARCHITECTURE,SCHEMA}.md` & `docs/openapi.yaml` for living app docs, and `.agents/memory/` for `CODEMAP`, `discovery`, `specs`, `sprint`, `adr`.
  - `DEC-002`: Document warn-first vs strict opt-in sensors accurately.
  - `DEC-005`: Ground brownfield work in `CODEMAP.md` + `scan-repo.mjs --check-stale`.
  - `DEC-007`: Reference Ticketing v2 (`type`, `sliceType`, `contractRefs`, `migrationRef`, `adrRefs`, `--check-scope`, `initCommand`).
- **In Scope**:
  - `.agents/skills/discover/SKILL.md` (pair with `/project-init` for greenfield `docs/PRD.md`, check `CODEMAP.md` for brownfield)
  - `.agents/skills/to-spec/SKILL.md` (link canonical `docs/ARCHITECTURE.md`, `docs/SCHEMA.md`, `docs/openapi.yaml` instead of re-inventing them per feature spec)
  - `.agents/skills/implement/SKILL.md` (add `scan-repo.mjs --check-stale` + optional `initCommand` readiness + `--check-scope` before `in-review` + zero `invoke_subagent`/`wave-execute` references per `P1-8`!)
  - `.agents/skills/code-review/SKILL.md` + `.agents/skills/code-review/references/review-rubric.md` (add `CODEMAP`/contract/scope-drift/SQL-safety/warn-vs-strict review checks)
  - `.agents/skills/database-migration/SKILL.md` (reference `sqlGuard` warn/strict sensor and `docs/SCHEMA.md` sync)
- **Out of Scope / Do-Not-Touch**:
  - Do NOT reintroduce `invoke_subagent` or `wave-execute` into `implement/SKILL.md` (`tests/aac.test.mjs` `P1-8`).
  - Do NOT exceed skill description length (`<= 180` chars each, total `< 6,000`).
  - Do NOT modify `README.md`, `CONTEXT.md`, or `docs/agents/skill-directory.md` (owned by `#37`).

## 2. User Flow & Ordered Execution Steps
- **Happy Path Flow**: Any engineer invokes `/discover`, `/to-spec`, `/implement`, `/code-review`, or `/database-migration` → instructions consistently point to `project-init`, `CODEMAP.md`, `docs/` canonical specs, `harness.json` v2 sensors, and `--check-scope`.
- **Edge & Failure Flows**: Verify every relative markdown link across touched files and verify `implement/SKILL.md` remains free of forbidden legacy orchestration strings (`P1-8`).
- **Execution Checklist**:
  - [x] Step 1: Update `discover/SKILL.md` and `to-spec/SKILL.md` to reference `docs/{PRD,ARCHITECTURE,SCHEMA}.md`, `docs/openapi.yaml`, and `CODEMAP.md` without duplicating app-level docs inside every feature spec.
  - [x] Step 2: Update `implement/SKILL.md` with pre-edit `--check-stale`, optional `initCommand` readiness check, and pre-`in-review` `--check-scope`.
  - [x] Step 3: Update `code-review/SKILL.md`, `review-rubric.md`, and `database-migration/SKILL.md` for `sqlGuard`, `prodConsole`, `localhostUrl`, scope drift, and `docs/SCHEMA.md` updates.
  - [x] Step 4: Verify all relative links and run Verification Command + `audit-diff.mjs` + `/code-review`.

## 3. UI / UX & Anti-Slop Visual Spec
`N/A — no UI`

## 4. Upstream Contracts, Reusable Assets & Exact File Touchpoints
- **Upstream Contracts Consumed**: `#29` (`scan-repo.mjs --check-stale`), `#31` (`AGENTS.md`), `#32` (`project-init`), `#33` (`sqlGuard`/sensors), `#34` (`validate-board.mjs --check-scope`).
- **Reusable Codebase Assets (`path:symbol`)**: Existing skill files and `review-rubric.md`.
- **Config & Structured Logger Seams**: References `.agents/harness.json` v2 keys.
- **Callers Checked (`rg -n`)**: `tests/aac.test.mjs` (`P1-6`, `P1-7`, `P1-8`).

### Exact File Touchpoints
| Action | File Path | Symbols / Exports | Responsibility |
| :--- | :--- | :--- | :--- |
| `MODIFY` | `.agents/skills/discover/SKILL.md` | Discovery router | Link `project-init` & `CODEMAP.md` |
| `MODIFY` | `.agents/skills/to-spec/SKILL.md` | Spec workflow | Link canonical `docs/` app artifacts |
| `MODIFY` | `.agents/skills/implement/SKILL.md` | Delivery workflow | Add `--check-stale`, `initCommand`, `--check-scope` |
| `MODIFY` | `.agents/skills/code-review/SKILL.md` | Review workflow | Add scope-drift & v7 sensor checks |
| `MODIFY` | `.agents/skills/code-review/references/review-rubric.md` | Shared rubric | Add SQL safety, contract refs & `CODEMAP` checks |
| `MODIFY` | `.agents/skills/database-migration/SKILL.md` | Migration workflow | Reference `sqlGuard` & `docs/SCHEMA.md` |

## 5. Contracts, Invariants & Error Matrix
- **Public Seam**: Workflow skill markdown files consumed by Antigravity.
- **Invariants**: `INV-011` (`docs/` vs `.agents/memory/`), `INV-013` (warn-first default), `INV-010` (desc budget).

| Surface / Field | Type, Bounds & Format | Error Condition (`ERR-###`) | Status / Exit Code & Recovery |
| :--- | :--- | :--- | :--- |
| Relative links | valid existing path | broken link | `tests/aac.test.mjs` `P1-7` fails |
| `implement/SKILL.md` | no `invoke_subagent`/`wave-execute` | legacy string added | `tests/aac.test.mjs` `P1-8` fails |

## 6. Do-Not-Invent Guards & Acceptance Criteria
- **Do-Not-Invent**: Do NOT reference nonexistent CLI flags or skills. Do NOT change skill frontmatter descriptions past `180` chars.
- **Verification Command**: `npm test`
- [x] `AC-01`: **WHEN** `discover`, `to-spec`, `implement`, `code-review`, `review-rubric.md`, and `database-migration` are scanned, **THE** files **SHALL** reference `CODEMAP.md` / `--check-stale`, `docs/` canonical artifacts, `--check-scope`, and `sqlGuard` consistently with zero broken relative links (`REQ-007`, `INV-011`).
- [x] `AC-02`: **WHEN** `tests/aac.test.mjs` runs `P1-6`, `P1-7`, and `P1-8`, **THE** checks **SHALL** pass with `implement/SKILL.md` free of `invoke_subagent`/`wave-execute` and all descriptions within budget (`REQ-007`, `NFR-001`).

## 7. Completion Proof & Downstream Contracts
- **Post-Ticket Review**: `APPROVE` (Tier 1) | **Commit SHA**: `uncommitted`
- **Verification Output**: `task-1112` (`exit 0`): `npm test` `31/31 pass, 0 fail, 0 skipped` (incl. `P1-6`, `P1-7`, `P1-8`, `v7 align workflow skills #35`); `audit-diff.mjs` PASS (12 files); `--check-scope` PASS (8 files).
- **Downstream Contracts**: All core workflow skills (`discover`, `to-spec`, `implement`, `code-review`, `review-rubric.md`, `database-migration`) aligned to v7.0 contracts for `#37` eval/docs parity.
- [x] Ran `node .agents/skills/to-tickets/scripts/validate-board.mjs .agents/memory/sprint/STATE.json --sync --check-locks`
