# Product Requirements Document (PRD): <Product Name>

- **Status**: `DRAFT` | `REVIEW` | `APPROVED`
- **Owner**: `<Team / Owner>` | **Updated**: `<YYYY-MM-DD>`
- **Related Docs**: `docs/ARCHITECTURE.md` · `docs/SCHEMA.md` · `docs/openapi.yaml`
- **UX Design Brief**: `<Link or section settled via /ui-ux-design, or N/A — no UI>`

## 1. Problem Statement & Goals
- **Problem**: <Observable user/business pain with baseline metric if known>
- **Primary Goals**:
  1. <Measurable outcome 1>
  2. <Measurable outcome 2>
- **Success Metrics (KPIs)**:

| Metric | Baseline | Target | Measurement Window / Source |
| :--- | :--- | :--- | :--- |
| `<e.g., Task completion rate>` | `<value>` | `<value>` | `<analytics / query>` |

## 2. Target Personas & Roles
| Persona / Role | Primary Goal | Permissions / Tenancy Scope | Key Constraints |
| :--- | :--- | :--- | :--- |
| `<Role name>` | `<What they accomplish>` | `<tenant_id / RBAC scope>` | `<device / accessibility / latency>` |

## 3. Scope & Non-Goals
- **In Scope (v1)**:
  - `<Capability 1>`
  - `<Capability 2>`
- **Out of Scope / Non-Goals**:
  - `<Explicitly deferred capability and why>`

## 4. Core User Flows & Edge Cases
1. **Happy Path**: `<Step 1 -> Step 2 -> observable result>`
2. **Empty / First-Run State**: `<What user sees before data exists + primary CTA>`
3. **Validation / Auth / Failure Paths**: `<Invalid input, 401/403, timeout/retry expectations>`

## 5. Non-Functional Requirements & Compliance
- **Availability / Latency**: `<SLO target>`
- **Security & Privacy**: `<AuthN/AuthZ, PII retention, audit logging, regulatory needs>`
- **Accessibility / Localization**: `<WCAG 2.2 AA, languages (e.g., ID/EN)>`

## 6. Dependencies, Risks & Open Questions
- **Open Questions** (resolve via `/discover` before `/to-spec`):
  - `OQ-01`: `<Question, owner, blocking impact>`
