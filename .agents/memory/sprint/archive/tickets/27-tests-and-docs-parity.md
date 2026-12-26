# Ticket #27: Update `P1-6` Tests (21 Skills), `CONTEXT.md`, `README.md` & Skill Directory

- **Wave**: `Wave 3` | **Size**: `S` | **Risk Tier**: `Tier 1` | **Quality Tier**: `production`
- **Status**: `done`
- **Blocked by**: `#26` | **Unblocks**: `#28`
- **External blocker**: `None`
- **Spec / DDR**: `.agents/memory/specs/ui-ux-design-system.md`, `.agents/memory/discovery/ui-ux-design-system.md`
- **Source Requirements**: `REQ-007` | **Source Decisions**: `DEC-001`, `DEC-005`, `DEC-007` | **Traceability**: `INV-002`, `INV-003`, `NFR-002`, `ERR-001`

## 1. Outcome, Scope & Settled Decisions (Verbatim From `/grill-me` / DDR)
- **Demoable Outcome**: Automated tests lock down the new 21-skill catalog (`ui-ux-design` + negative trigger + references + WCAG 2.2 AA + visual critique + `AGENTS.md` pointer), and `CONTEXT.md`, `README.md`, and `docs/agents/skill-directory.md` reflect the full UI/UX capability accurately.
- **Out of Scope**: Keep version at `6.7.4` here (`#28` bumps atomically to `6.8.0`). Never loosen existing assertions.

## 2. User Flow & Ordered Execution Steps
- [x] Step 1: Update `tests/aac.test.mjs` (`P1-6` catalog list to 21 skills including `ui-ux-design`, add `ui-ux-design` negative trigger expectation, assert expanded brace-free `ui-and-dry.md` globs, add focused `ui-ux-design-system` contract test).
- [x] Step 2: Update `CONTEXT.md` (21 skills, `ui-ux-design` + §4 Design Brief note), `README.md` (21 skills, `ui-ux-design` workflow & anti-slop/visual critique highlights), and `docs/agents/skill-directory.md` (20 workflow skills + 1 hidden legacy, routing diagram & catalog row).
- [x] Step 3: Run `npm test && npm run pack:check && node .agents/skills/implement/scripts/audit-diff.mjs` and confirm exit `0`.

## 3. UI / UX & Anti-Slop Visual Spec
`N/A — tests & docs.`

## 4. Upstream Contracts, Reusable Assets & Exact File Touchpoints
- **Upstream Contracts Consumed**: `#26` (all updated skills & templates).
- **Reusable Codebase Assets**: `tests/aac.test.mjs` (`readFrontmatter`, `frontmatterValue`, `P1-6`, `P1-7`, `P1-8`).

### Exact File Touchpoints
| Action | File Path | Responsibility |
| :--- | :--- | :--- |
| `MODIFY` | `tests/aac.test.mjs` | 21-skill `P1-6` catalog + `ui-ux-design-system` contract test |
| `MODIFY` | `CONTEXT.md` | Living index parity (21 skills, §4 Design Brief) |
| `MODIFY` | `README.md` | Public workflow & skill count parity |
| `MODIFY` | `docs/agents/skill-directory.md` | Skill directory routing & catalog parity |

## 5. Contracts, Invariants & Error Matrix
- **Invariants**: `INV-002` (`<= 180` chars, `< 6,000` total), `INV-003` (`P1-7`/`P1-8`), `NFR-002`, `ERR-001`.

## 6. Do-Not-Invent Guards & Acceptance Criteria
- **Verification Command**: `npm test && npm run pack:check`
- [x] `AC-01`: **WHEN** `tests/aac.test.mjs` runs, `P1-6` **SHALL** validate all 21 skills (`<= 180` chars each, `< 6,000` total chars, negative triggers), `P1-7` **SHALL** find zero broken relative markdown links, and the new `ui-ux-design-system` contract test **SHALL** pass (exit `0`).
- [x] `AC-02`: **WHEN** `CONTEXT.md`, `README.md`, and `docs/agents/skill-directory.md` are checked, **ALL THREE** **SHALL** reflect 21 skills (20 workflow + 1 hidden legacy) including `ui-ux-design` and Design Brief §4.

## 7. Completion Proof & Downstream Contracts
- **Post-Ticket Review**: `APPROVE` (Tier 1 in-session `/code-review`) | **Commit SHA**: `uncommitted (awaiting user auth)`
- **Verification Output**: `npm test` (`task-618` `exit 0`, `23/23 pass`, `0 fail`, `18.2s`), `npm run pack:check` (`exit 0`, `92 files`, `172.6 kB`), `audit-diff.mjs` (`PASS: 21 files, 0 violations`), `VERSION_LOCKSTEP_STILL_6_7_4=OK`.
- **Downstream Contracts**: Green 21-skill suite & docs ready for `#28` (`6.8.0` bump). Fixed minor Wave 2 gap where `to-tickets/SKILL.md` and `ticket-template.md` omitted the literal phrase `Design Brief`.
- [x] Ran `node .agents/skills/to-tickets/scripts/validate-board.mjs .agents/memory/sprint/STATE.json --sync --check-locks`
