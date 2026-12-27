# Ticket #45: Design around the primary task and real content

- **Wave**: `Wave 2` | **Type**: chore | **Slice**: vertical | **Risk Tier**: Tier 1 | **Size**: M
- **Status**: `done`
- **Blocked by**: `None`
- **External blocker**: None
- **Spec / DDR**: .agents/memory/specs/production-quality.md, .agents/memory/discovery/production-quality.md
- **Source Requirements**: REQ-024 | **Source Decisions**: DEC-024

## 1. Outcome and settled decisions carried through
DEC-024 — Evaluate hierarchy, typography, spacing, copy and action placement against the actual workflow. Rejected option — Applying one visual recipe or a universal style blacklist.

Out of scope — release actions, unrelated rewrites, new production dependencies and live customer data.

## 2. User flow and ordered steps
Given design brief and screen critique, when the same data supports operator triage and customer self-service, then derive different reading order, primary action and density from each task using existing product primitives. When a generic hero, KPI card grid or decorative effect has no task rationale, then remove it or justify its role using real content, navigation and brand constraints.

- [x] Step 1 — Red — Review two briefs for the same orders. Operators must find urgent exceptions quickly. Customers must see one delivery status and a clear next action. Reject interchangeable output. Capture the baseline gap or mark it unverified.
- [x] Step 2 — Green — Evaluate hierarchy, typography, spacing, copy and action placement against the actual workflow. Apply the change at .agents/skills/ui-ux-design/SKILL.md:14–31.
- [x] Step 3 — Review — remove it or justify its role using real content, navigation and brand constraints. Compare both outcomes and retain only the smallest effective guidance.

## 3. UI and UX
Review the rendered task, hierarchy, brand tokens, natural localized copy, focus order, loading, empty, validation, offline, in-flight and responsive behavior. Compare desktop and mobile. Distinguish inaccessible evidence from a pass. This ticket changes design guidance only.

## 4. Upstream contracts and Exact File Touchpoints
**Reusable Codebase Assets**: .agents/skills/ui-ux-design/SKILL.md:14–31. Preserve the existing design brief and screen critique contract.

- EDIT .agents/skills/ui-ux-design/SKILL.md
- EDIT .agents/skills/ui-ux-design/resources/design-brief-template.md
- EDIT .agents/skills/ui-ux-design/references/visual-craft-and-tokens.md
- EDIT .agents/rules/ui-and-dry.md

## 5. Error matrix
a generic hero, KPI card grid or decorative effect has no task rationale → remove it or justify its role using real content, navigation and brand constraints. Missing artifacts remain unverified. Preserve existing safety and lock semantics.

## 6. Do-Not-Invent and acceptance
No inferred pass from matching prose. Inspect the actual artifact.
- [x] AC-01 WHEN the same data supports operator triage and customer self-service, THE system SHALL derive different reading order, primary action and density from each task using existing product primitives
- [x] AC-02 WHEN a generic hero, KPI card grid or decorative effect has no task rationale, THE system SHALL remove it or justify its role using real content, navigation and brand constraints

## 7. Completion proof
Focused case — Review two briefs for the same orders. Operators must find urgent exceptions quickly. Customers must see one delivery status and a clear next action. Reject interchangeable output.

**Verification Command**: `npm test && npm run eval:smoke && npm run pack:check`

Manual role swap on the same delayed shipment. Control: a totals hero with three order counts and “Detail” hides both the immediate deadline and the revised arrival date. Reject for both roles.
- Operator brief: queue → overdue cutoff at 14:00 → affected shipment → “Tinjau kendala” in the same compact row. Align times using tabular figures. Keep the action when moving secondary fields into mobile details.
- Customer brief: order details → “Pengiriman tertunda” → revised delivery on 29 December → “Lacak paket”. Reuse the status label and button with larger gaps and a link back to orders. No KPI grid. Swapping these designs would bury the exception or expose unrelated shipments. Brief review only, no production screen changed.

**Downstream Contracts**: design brief and screen critique.

**Verification Output**: npm test (35/35), npm run eval:smoke (5/5), npm run pack:check and node .agents/skills/implement/scripts/audit-diff.mjs each exited 0.

**Post-Ticket Review**: APPROVE. Manual order brief role swap.
