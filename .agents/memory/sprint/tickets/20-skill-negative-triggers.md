# Ticket #20: Add Skill Negative Triggers & Tune `INV-010` Cap (`180` Chars)

- **Wave**: `Wave 2` | **Size**: `M` | **Risk Tier**: `Tier 1` | **Quality Tier**: `production`
- **Status**: `done`
- **Blocked by**: `#18` | **Unblocks**: `#21, #22`
- **External blocker**: `None`
- **Spec / DDR**: `.agents/memory/specs/antigravity-v2-alignment.md`, `.agents/memory/discovery/antigravity-v2-alignment.md`
- **Source Requirements**: `REQ-006` | **Source Decisions**: `DEC-006` | **Traceability**: `NFR-002`

## 1. Outcome, Scope & Settled Decisions (Verbatim From `/grill-me` / DDR)
- **Demoable Outcome**: All 14 overlapping repo skills carry concise negative triggers (`"Don't use for..."` naming the right sibling skill) per `docs/skills.md`, reducing mis-routing/over-triggering while keeping every skill description `<= 180` chars and total repo skill descriptions `< 6,000` chars (`< 1,500` est. tokens).
- **Settled Decisions Carried Through (DO NOT DROP OR PARAPHRASE)**:
  - `DEC-006`: Add crisp negative triggers (`"Don't use for..."` naming the right sibling skill) to 14 overlapping repo skills (`discover`, `to-spec`, `to-tickets`, `domain-modeling`, `codebase-design`, `research`, `implement`, `code-review`, `self-learn`, `browsing`, `handoff`, `safe-refactor`, `diagnosing-bugs`, `tdd`). Adjust `INV-010` skill description cap from `125` to `180` characters (keeping subagent descriptions `<= 125` chars; total repo skill desc budget `< 1,500` est. tokens / `< 6,000` chars). Keep `~/.agents/skills/` strictly untouched by package code and document manual workstation collision hygiene instead.
- **In Scope**:
  - Update ONLY the YAML `description` field of the 14 overlapping skills listed above.
  - Update `tests/aac.test.mjs` (`P1-6`): cap `125 → 180` for skills (subagents stay `<= 125`), add total length `< 6,000` chars assertion, and assert `/Don't use for/i` + sibling target on all 14 skills.
- **Out of Scope / Do-Not-Touch**:
  - Do NOT modify `~/.agents/skills/` or any file outside this repository.
  - Do NOT edit skill bodies here (`#21` updates `implement`/`to-tickets` bodies).
  - Do NOT insert unquoted `: ` inside any YAML description line (breaks YAML parser).

## 2. User Flow & Ordered Execution Steps
- **Happy Path Flow**: Agent receives prompt mentioning "design", "spec", "review", or "bug" → reads sharpened descriptions with negative triggers → routes accurately to the single right skill on the first try.
- **Suggested Exact Disambiguation Pairs** (keep every line `<= 180` chars, no unquoted `: `):
  - `discover`: don't use for writing specs or code (use `to-spec` or `implement`).
  - `to-spec`: don't use for open PRD interviews or tickets (use `discover` or `to-tickets`).
  - `to-tickets`: don't use for specs or code edits (use `to-spec` or `implement`).
  - `domain-modeling`: don't use for module/API design or specs (use `codebase-design` or `to-spec`).
  - `codebase-design`: don't use for domain invariants or refactors (use `domain-modeling` or `safe-refactor`).
  - `research`: don't use for pure local fixes or PRD interviews (use `discover` or inspect locally).
  - `implement`: don't use for review-only or multi-ticket slicing (use `code-review` or `to-tickets`).
  - `code-review`: don't use for implementing features or bugfixes (use `implement` or `diagnosing-bugs`).
  - `self-learn`: don't use for permanent rules/skills or WIP pauses (use `/learn` or `handoff`).
  - `browsing`: don't use for API/CLI tests or docs lookups (use `tdd` or `research`).
  - `handoff`: don't use for durable rules/lessons (use `self-learn` or `/learn`).
  - `safe-refactor`: don't use for behavior changes or bugfixes (use `implement` or `diagnosing-bugs`).
  - `diagnosing-bugs`: don't use for new features or behavior-preserving refactors (use `implement` or `safe-refactor`).
  - `tdd`: don't use for pure docs or UI playtesting (use `browsing` for live UI).
- **Execution Checklist**:
  - [x] Step 1: Edit YAML `description` line in all 14 listed `SKILL.md` files (wrap in quotes if needed? No — avoid `: ` altogether and keep plain third-person text + `"Don't use for ..."` so `frontmatterValue()` matches cleanly without extra quote stripping). Verify every description is `<= 180` chars and total across all 20 skills is `< 6,000` chars.
  - [x] Step 2: Update `tests/aac.test.mjs` (`P1-6` line 1035): change `125` → `180` for skills (keep `125` for subagents), assert total repo skill description chars `< 6,000`, and assert all 14 overlapping skills include `/Don't use for/i`.
  - [x] Step 3: Run `npm test && node .agents/skills/implement/scripts/audit-diff.mjs` and inspect printed description lengths.

## 3. UI / UX & Anti-Slop Visual Spec
`N/A — no UI`.

## 4. Upstream Contracts, Reusable Assets & Exact File Touchpoints
- **Upstream Contracts Consumed**: `#18` (`wave-execute` frontmatter settled).
- **Reusable Codebase Assets (`path:symbol`)**: `tests/aac.test.mjs:readFrontmatter,frontmatterValue`.
- **Config & Structured Logger Seams**: `N/A — YAML frontmatter`.
- **Callers Checked (`rg -n`)**: `tests/aac.test.mjs` (`P1-6` lines 1020–1048).

### Exact File Touchpoints
| Action | File Path | Symbols / Exports | Responsibility |
| :--- | :--- | :--- | :--- |
| `MODIFY` | `.agents/skills/{discover,to-spec,to-tickets,domain-modeling,codebase-design,research,implement,code-review,self-learn,browsing,handoff,safe-refactor,diagnosing-bugs,tdd}/SKILL.md` | YAML `description` | Add 1-clause negative trigger (`<= 180` chars) |
| `MODIFY` | `tests/aac.test.mjs` | `P1-6` | Tune cap `180`, assert `< 6,000` total chars & negative triggers |

## 5. Contracts, Invariants & Error Matrix
- **Public Seam**: Skill YAML frontmatter (`description`).
- **Invariants**: `NFR-002` (`<= 180` chars each, `< 6,000` chars total; subagents stay `<= 125` chars), zero unquoted colon-space.

| Surface / Field | Type, Bounds & Format | Error Condition | Status / Exit Code & Recovery |
| :--- | :--- | :--- | :--- |
| Skill `description` | `21..180` chars, no unquoted `: ` | `> 180` chars or YAML colon | Caught by `P1-6` (`exit 1`) |
| 14 overlapping skills | Contains `Don't use for` | Missing negative trigger | Caught by `P1-6` (`exit 1`) |
| Total 20 repo skill desc | `< 6,000` chars | Budget bloat | Caught by `P1-6` (`exit 1`) |

## 6. Do-Not-Invent Guards & Acceptance Criteria
- **Do-Not-Invent**: Do not modify `~/.agents/skills/`. Do not exceed `180` chars on any skill description.
- **Verification Command**: `npm test && npm run pack:check`
- [x] `AC-01`: **WHEN** all 14 overlapping repo skills are validated, **EACH** description **SHALL** contain a negative trigger clause (`Don't use for`) naming the right sibling skill without unquoted YAML colon-space (`REQ-006`, `DEC-006`).
- [x] `AC-02`: **WHEN** `tests/aac.test.mjs` measures all 20 repo skill descriptions, **EVERY** description **SHALL** be `<= 180` chars, total description length **SHALL** be `< 6,000` chars, and every subagent description **SHALL** remain `<= 125` chars (`NFR-002`, `DEC-006`).

## 7. Completion Proof & Downstream Contracts
- **Post-Ticket Review**: `APPROVE` (Tier 1 in-session; 2 `🟢` nits on `research`/`tdd` first-branch wording, 0 `🔴`/`🟡`) | **Commit SHA**: `uncommitted`
- **Verification Output**: `npm test -> exit 0 (21/21 pass, 0 fail, 0 skipped); npm run pack:check -> exit 0 (86 files); audit-diff.mjs -> exit 0 (18 files audited); MAX=180 chars, TOTAL=3,057 chars (< 6,000), colon=false on all 20 skills`
- **Downstream Contracts**: Updated `INV-010` skill cap (`180` chars, total `3,057 / 6,000` chars, subagents `<= 125` chars) enforced in `tests/aac.test.mjs` (`P1-6`) and ready to document in `#22`.
- [x] Ran `node .agents/skills/to-tickets/scripts/validate-board.mjs .agents/memory/sprint/STATE.json --sync --check-locks`
