# Ticket #26: Integrate UI/UX Flow, Templates & Visual Critique Across Workflow Skills

- **Wave**: `Wave 2` | **Size**: `M` | **Risk Tier**: `Tier 1` | **Quality Tier**: `production`
- **Status**: `done`
- **Blocked by**: `#24, #25` | **Unblocks**: `#27`
- **External blocker**: `None`
- **Spec / DDR**: `.agents/memory/specs/ui-ux-design-system.md`, `.agents/memory/discovery/ui-ux-design-system.md`
- **Source Requirements**: `REQ-005`, `REQ-006` | **Source Decisions**: `DEC-001`, `DEC-003`, `DEC-004`, `DEC-008` | **Traceability**: `INV-003`, `SEC-002`, `ERR-001`

## 1. Outcome, Scope & Settled Decisions (Verbatim From `/grill-me` / DDR)
- **Demoable Outcome**: Every step in the AAC lifecycle — `index-project` → `discover` → `to-spec` → `to-tickets` → `implement` → `browsing` → `code-review` — carries the UI/UX Design Brief, UX Flow, WCAG 2.2 AA, realistic bilingual copy, and desktop+mobile visual self-critique seamlessly.
- **Settled Decisions Carried Through**:
  - `DEC-001`: Upgrade `discover`, `to-spec`, `to-tickets`, `implement`, `code-review`, `review-rubric.md`, `index-project`, `browsing`, and `CONTEXT.md` template.
  - `DEC-003`: STOP and offer 2–3 product-appropriate visual directions via `ask_question` when missing.
  - `DEC-004`: Mandatory `/browser` or Playwright desktop+mobile visual self-critique during `/implement` & `/code-review` when available; else static audit + honest blocker note in evidence.
  - `DEC-008`: Natural ID/EN microcopy & domain-authentic sample data.
- **Out of Scope**: Do NOT mention `invoke_subagent` or `wave-execute` in `implement/SKILL.md` (`P1-8`). Keep all YAML descriptions `<= 180` chars with zero unquoted `: `.

## 2. User Flow & Ordered Execution Steps
- [x] Step 1: Update `discover/SKILL.md`, `to-spec/SKILL.md`, `to-tickets/SKILL.md`, `index-project/SKILL.md`, `index-project/resources/context-template.md` (§4 Design Brief fields), `to-spec/resources/spec-template.md` (UI/UX Flow + WCAG 2.2 AA + states), and `to-tickets/resources/ticket-template.md` (§3 bilingual copy + layout/archetype + WCAG 2.2 AA + visual critique check).
- [x] Step 2: Update `implement/SKILL.md` (invoke `/ui-ux-design` before UI edits; visual self-critique in Phase 3; NO `invoke_subagent`/`wave-execute`), `code-review/SKILL.md`, `code-review/references/review-rubric.md` (expand item #5 with UX heuristics, WCAG 2.2 AA, bilingual copy, visual critique evidence or honest blocker note), and `browsing/SKILL.md` (add visual self-critique mode referencing `ui-ux-design/references/visual-critique-checklist.md`, keeping domain allowlist intact `SEC-002`).
- [x] Step 3: Verify all `/slash` refs resolve, descriptions `<= 180` chars, zero unquoted `: `, and all `P1-8` phrases preserved.

## 3. UI / UX & Anti-Slop Visual Spec
`N/A — workflow markdown & templates.`

## 4. Upstream Contracts, Reusable Assets & Exact File Touchpoints
- **Upstream Contracts Consumed**: `#24` (`.agents/skills/ui-ux-design/**`), `#25` (updated `ui-and-dry.md` & `AGENTS.md`).
- **Reusable Codebase Assets**: `.agents/skills/ui-ux-design/SKILL.md`, `.agents/skills/ui-ux-design/resources/design-brief-template.md`, `.agents/skills/ui-ux-design/references/visual-critique-checklist.md`.

### Exact File Touchpoints
| Action | File Path | Responsibility |
| :--- | :--- | :--- |
| `MODIFY` | `.agents/skills/{discover,to-spec,to-tickets,index-project}/SKILL.md` | Route UI work through `/ui-ux-design` Design Brief & UX Flow |
| `MODIFY` | `.agents/skills/{implement,code-review,browsing}/SKILL.md` | Enforce visual self-critique / static fallback |
| `MODIFY` | `.agents/skills/code-review/references/review-rubric.md` | Expand anti-slop, UX, WCAG 2.2 AA & critique rubric |
| `MODIFY` | `.agents/skills/index-project/resources/context-template.md` | Add §4 Design Brief fields |
| `MODIFY` | `.agents/skills/to-spec/resources/spec-template.md` | Add UX Flow, WCAG 2.2 AA & bilingual copy notes |
| `MODIFY` | `.agents/skills/to-tickets/resources/ticket-template.md` | Add archetype, WCAG 2.2 AA, natural copy & critique check |

## 5. Contracts, Invariants & Error Matrix
- **Invariants**: `INV-003` (`P1-7`/`P1-8`), `SEC-002` (`browsing` allowlist intact), `ERR-001`.

## 6. Do-Not-Invent Guards & Acceptance Criteria
- **Verification Command**: `npm test && npm run pack:check`
- [x] `AC-01`: **WHEN** `discover`, `to-spec`, `to-tickets`, `index-project`, and their 3 templates are read, **EACH** **SHALL** integrate Design Brief / UX Flow / real copy / WCAG 2.2 AA while preserving all `P1-8` contract phrases.
- [x] `AC-02`: **WHEN** `implement`, `code-review`, `review-rubric.md`, and `browsing` are read, **EACH** **SHALL** enforce visual self-critique via `/browser` or Playwright desktop+mobile screenshots (or static audit + honest blocker note), with `implement/SKILL.md` free of `invoke_subagent`/`wave-execute`.

## 7. Completion Proof & Downstream Contracts
- **Post-Ticket Review**: `APPROVE` (Tier 1 in-session `/code-review`) | **Commit SHA**: `uncommitted (awaiting user auth)`
- **Verification Output**: `npm test` (`task-567` `exit 0`, `22/22 pass`, `0 fail`, `18.5s`), `npm run pack:check` (`exit 0`, `92 files`, `172.4 kB`), `audit-diff.mjs` (`PASS: 14 files, 0 violations`), inline Node check (`badDesc=[]`, `badSlash=[]`, `implHasForbidden=false`, `implHasUiCritique=true`, `browseHasAllowlist=true`, `rubricHasLink=true`).
- **Downstream Contracts**: All 11 workflow skills, rubric, and templates updated and ready for `#27`.
- [x] Ran `node .agents/skills/to-tickets/scripts/validate-board.mjs .agents/memory/sprint/STATE.json --sync --check-locks`
