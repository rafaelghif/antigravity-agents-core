# Ticket #25: Upgrade `ui-and-dry.md` Rule & Add `/ui-ux-design` Pointer in `AGENTS.md`

- **Wave**: `Wave 1` | **Size**: `S` | **Risk Tier**: `Tier 1` | **Quality Tier**: `production`
- **Status**: `done`
- **Blocked by**: `None` | **Unblocks**: `#26`
- **External blocker**: `None`
- **Spec / DDR**: `.agents/memory/specs/ui-ux-design-system.md`, `.agents/memory/discovery/ui-ux-design-system.md`
- **Source Requirements**: `REQ-004` | **Source Decisions**: `DEC-001`, `DEC-002`, `DEC-005`, `DEC-006`, `DEC-008` | **Traceability**: `INV-001`, `INV-002`, `NFR-001`, `NFR-003`

## 1. Outcome, Scope & Settled Decisions (Verbatim From `/grill-me` / DDR)
- **Demoable Outcome**: `.agents/rules/ui-and-dry.md` activates automatically on CSS/SCSS/Tailwind/theme/`app/**` files too, reinforces WCAG 2.2 AA, Nielsen usability, contextual typography, semantic tokens, natural ID/EN microcopy, and points to `/ui-ux-design`; `AGENTS.md` stays strictly `< 3,500 B` with zero dropped rules and links to `/ui-ux-design`.
- **Settled Decisions Carried Through**:
  - `DEC-005`: Tighten minor wording in `AGENTS.md` without dropping any governance rule so it remains `< 3,500 B` while adding 1 brief pointer to `/ui-ux-design`. Expand `ui-and-dry.md` `globs` (adding `*.scss`, `*.css`, `app/**`, `tailwind.config.*`, `theme.*` — zero brace `{}` syntax).
  - `DEC-006`, `DEC-008`: Contextual anti-slop typography, universal default-slop bans, natural ID/EN microcopy & authentic data.
- **Out of Scope**: Do NOT raise the `3,500 B` cap in `tests/aac.test.mjs`. Do NOT drop any phrase asserted by `P1-6` or `v6.7.2`.

## 2. User Flow & Ordered Execution Steps
- [x] Step 1: Expand `.agents/rules/ui-and-dry.md` `globs` (brace-free) and upgrade §§1–4 with WCAG 2.2 AA (`24x24`/`44x44` targets, Focus Not Obscured, Dragging alt, Redundant Entry, persistent labels, `aria-describedby`), Nielsen heuristics (Undo vs confirm modal, inline validation on blur, progressive disclosure), contextual typography, `oklch`/semantic tokens, natural ID/EN microcopy, and visual self-critique pointer to `/ui-ux-design`. Keep file `< 24,000 B`.
- [x] Step 2: Trim redundant wording in `AGENTS.md` (currently `3,483 B`) and add a brief `/ui-ux-design` pointer, keeping UTF-8 byte count strictly `< 3,500 B` and preserving EVERY regex checked by `P1-6` and `v6.7.2`.
- [x] Step 3: Verify `wc -c AGENTS.md < 3500`, `ui-and-dry.md < 24000`, zero `{}` in globs, and `npm test` passes (before `#27` updates catalog).

## 3. UI / UX & Anti-Slop Visual Spec
`N/A — rule & constitution markdown.`

## 4. Upstream Contracts, Reusable Assets & Exact File Touchpoints
- **Upstream Contracts Consumed**: `None` (`Wave 1`).
- **Reusable Codebase Assets**: `.agents/rules/ui-and-dry.md`, `AGENTS.md`.
- **Callers Checked**: `tests/aac.test.mjs` (`P1-6` lines `950–1015`, `v6.7.2` lines `2390–2410`).

### Exact File Touchpoints
| Action | File Path | Responsibility |
| :--- | :--- | :--- |
| `MODIFY` | `.agents/rules/ui-and-dry.md` | Expanded brace-free globs, WCAG 2.2 AA, Nielsen, contextual craft, ID/EN copy |
| `MODIFY` | `AGENTS.md` | Add `/ui-ux-design` pointer while staying `< 3,500 B` |

## 5. Contracts, Invariants & Error Matrix
- **Invariants**: `INV-001` (`AGENTS.md < 3,500 B`), `INV-002` (brace-free globs, rule `< 24,000 B`), `NFR-001`, `NFR-003`.

## 6. Do-Not-Invent Guards & Acceptance Criteria
- **Verification Command**: `npm test && npm run pack:check`
- [x] `AC-01`: **WHEN** `.agents/rules/ui-and-dry.md` is parsed, **IT** **SHALL** use trigger `'glob'`, include brace-free globs covering `*.tsx`/`*.dart`/`*.css`/`*.scss`/`app/**`/`tailwind.config.*`/`theme.*`, stay `< 24,000 B`, and include WCAG 2.2 AA, Nielsen heuristics, contextual typography, natural ID/EN microcopy, and `/ui-ux-design` pointer.
- [x] `AC-02`: **WHEN** `AGENTS.md` is measured, **IT** **SHALL** remain strictly `< 3,500` UTF-8 bytes, retain every invariant tested by `P1-6` and `v6.7.2`, and reference `/ui-ux-design`.

## 7. Completion Proof & Downstream Contracts
- **Post-Ticket Review**: `APPROVE` (Tier 1 in-session `/code-review`) | **Commit SHA**: `pending Wave 1 commit`
- **Verification Output**: Inline Node check (`exit 0`: `agentsBytes=3470 < 3500`, `ruleBytes=6102 < 24000`, `braces=false`, `globsCovers=true`), `npm test` (`task-496` `exit 0`, `22/22 pass`, `0 fail`), `audit-diff.mjs` (`PASS: 13 files, 0 violations`).
- **Downstream Contracts**: Updated `ui-and-dry.md` & `AGENTS.md` ready for `#26` & `#27`. Minimal `P1-6` catalog sync (`20 -> 21` + `negativeTriggerExpectations`) pulled forward to `tests/aac.test.mjs` to satisfy `stop-quality.cjs`; `#27` still owns contract test, glob assertions, and docs.
- [x] Ran `node .agents/skills/to-tickets/scripts/validate-board.mjs .agents/memory/sprint/STATE.json --sync --check-locks`
