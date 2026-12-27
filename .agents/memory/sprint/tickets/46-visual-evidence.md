# Ticket #46: Distinguish rendered UX evidence from static review

- **Wave**: `Wave 2` | **Type**: chore | **Slice**: vertical | **Risk Tier**: Tier 1 | **Size**: M
- **Status**: `done`
- **Blocked by**: `None`
- **External blocker**: None
- **Spec / DDR**: .agents/memory/specs/production-quality.md, .agents/memory/discovery/production-quality.md
- **Source Requirements**: REQ-025 | **Source Decisions**: DEC-025

## 1. Outcome and settled decisions carried through
DEC-025 — Separate observed behavior, static inference and untested states for each relevant viewport. Rejected option — Calling a static checklist a rendered or accessibility pass.

Out of scope — release actions, unrelated rewrites, new production dependencies and live customer data.

## 2. User flow and ordered steps
Given visual critique and review evidence, when a rendered form has long Indonesian text, a sticky footer and a failed submission, then verify desktop and mobile task completion, visible keyboard focus, reflow, retained input and recovery with before and after evidence. When only source inspection is available, then label visual behavior unverified, list the missing states and give the exact follow-up without inventing screenshots.

- [x] Step 1 — Red — Inspect a failed form at 1440×900 and 390×844, then test 320 CSS px reflow and keyboard traversal. Compare with a static-only review of that form. Capture the baseline gap or mark it unverified.
- [x] Step 2 — Green — Separate observed behavior, static inference and untested states for each relevant viewport. Apply the change at .agents/skills/ui-ux-design/references/visual-critique-checklist.md:7–15.
- [x] Step 3 — Review — label visual behavior unverified, list the missing states and give the exact follow-up without inventing screenshots. Compare both outcomes and retain only the smallest effective guidance.

## 3. UI and UX
Review the rendered task, hierarchy, brand tokens, natural localized copy, focus order, loading, empty, validation, offline, in-flight and responsive behavior. Compare desktop and mobile. Distinguish inaccessible evidence from a pass. This ticket changes design guidance only.

## 4. Upstream contracts and Exact File Touchpoints
**Reusable Codebase Assets**: .agents/skills/ui-ux-design/references/visual-critique-checklist.md:7–15. Preserve the existing visual critique and review evidence contract.

- EDIT .agents/skills/ui-ux-design/references/visual-critique-checklist.md
- EDIT .agents/skills/code-review/SKILL.md
- EDIT .agents/skills/implement/SKILL.md
- EDIT .agents/skills/browsing/SKILL.md

## 5. Error matrix
only source inspection is available → label visual behavior unverified, list the missing states and give the exact follow-up without inventing screenshots. Missing artifacts remain unverified. Preserve existing safety and lock semantics.

## 6. Do-Not-Invent and acceptance
No inferred pass from matching prose. Inspect the actual artifact.
- [x] AC-01 WHEN a rendered form has long Indonesian text, a sticky footer and a failed submission, THE system SHALL verify desktop and mobile task completion, visible keyboard focus, reflow, retained input and recovery with before and after evidence
- [x] AC-02 WHEN only source inspection is available, THE system SHALL label visual behavior unverified, list the missing states and give the exact follow-up without inventing screenshots

## 7. Completion proof
Focused case — Inspect a failed form at 1440×900 and 390×844, then test 320 CSS px reflow and keyboard traversal. Compare with a static-only review of that form.

**Verification Command**: `npm test && npm run eval:smoke && npm run pack:check`

node .scratch/w2-ui.cjs (exit 0, local Playwright fixture). At 1440×900, 390×844 and 320×844 the first failed submission cleared the delivery note before the fix. Removing reset retained it and keyboard retry completed. Tab and Shift+Tab reached the field and submit button with visible focus, no footer occlusion or horizontal overflow. Inspected .scratch/form-{1440,390,320}-{before,after}.png.
Static-only control: the sticky footer and alert markup are source observations. Focus, reflow, retention and retry remain unverified without rendering. Replay the local fixture at all three widths, type “Titip di pos keamanan”, Tab, Enter, Shift+Tab, inspect the value, Tab and Enter to retry. Local scripted failure only. No network or accessibility certification.

**Downstream Contracts**: visual critique and review evidence.

**Verification Output**: npm test (35/35), npm run eval:smoke (5/5), npm run pack:check and node .agents/skills/implement/scripts/audit-diff.mjs each exited 0.

**Post-Ticket Review**: APPROVE. node .scratch/w2-ui.cjs (exit 0), screenshot and static review.
