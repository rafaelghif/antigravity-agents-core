# Project Context, Codebase Index & Domain Map

> **Living Codebase Index**: _[To be indexed by /index-project — run `/index-project` before making code changes so the agent grounds exact stack versions, shared UI/utils, config seams, and verification commands.]_

---

## 1. Stack, Tooling & Exact Verification Commands

- **Primary Purpose**: _[To be indexed from repository manifests & README]_
- **Languages, Runtimes & Package Manager**: _[To be indexed — exact versions from package.json / pubspec.yaml / go.mod / Cargo.toml / pyproject.toml]_
- **Frameworks & Core Libraries (Exact Installed Versions)**: _[To be indexed from lockfiles/manifests]_
- **UI Kit, Styling & Icon Library**: _[To be indexed or `N/A`]_
- **State, Validation & Data Layer**: _[To be indexed]_
- **Path Aliases & Import Style**: _[To be indexed]_
- **Verification Commands**:
  - Test: _[exact command from manifest]_
  - Typecheck / Static Analysis: _[exact command or `N/A`]_
  - Lint: _[exact command or `N/A`]_
  - Build: _[exact command or `N/A`]_

---

## 2. Configurability, Logging & Environment Contract

- **Configuration Entry Point**: _[To be indexed]_
- **Required Env / Build Variables** (names only, never values): _[To be indexed]_
- **Structured Logger & Redaction Seam**: _[To be indexed]_

---

## 3. Repository Topology & Documentation Separation

- **Application / System Docs**: `docs/` (100% owned by application/system documentation — API docs, architecture guides, runbooks; never mix agent workflow files here).
- **Agent Workspace & Memory**: `.agents/memory/` (`LESSONS.md`, `discovery/`, `specs/`, `sprint/`, `domains/`, `adr/` — project-owned, preserved across AAC upgrades).

| Directory / File | Responsibility | Key Entry Points / Exports | Notes |
| :--- | :--- | :--- | :--- |
| _[To be indexed]_ | _[To be indexed]_ | _[To be indexed]_ | _[To be indexed]_ |

---

## 4. Shared UI, Design System & Frontend Inventory

- **Design Tokens / Theme Entry**: _[To be indexed or `N/A`]_
- **Icon Library**: _[To be indexed or `N/A`]_
- **Design Brief** *(populated via `/ui-ux-design` for UI repos, or `N/A`)*:
  - **Product Archetype & Audience**: _[e.g., compact B2B operational tool / consumer mobile / editorial marketing]_
  - **Visual Direction & Density**: _[e.g., crisp neutral + 1 muted accent, compact / balanced / airy]_
  - **Typography Pairing & Scale**: _[display + body + mono, `tabular-nums` usage]_
  - **Palette / Token Strategy**: _[`oklch()` / CSS vars / Tailwind semantic tokens / Flutter `ColorScheme`, light/dark]_
  - **Language & Copy Tone**: _[e.g., natural Bahasa Indonesia / English — zero stiff AI clichés]_

| Component / Widget | File Path | Exported Symbols & Props/Variants | Reuse / Extend Guidance |
| :--- | :--- | :--- | :--- |
| _[To be indexed]_ | _[To be indexed]_ | _[To be indexed]_ | _[To be indexed]_ |

---

## 5. Shared Utilities, API Clients & Schemas

| Category | File Path | Exported Symbols / Commands | Purpose |
| :--- | :--- | :--- | :--- |
| _[To be indexed]_ | _[To be indexed]_ | _[To be indexed]_ | _[To be indexed]_ |

---

## 6. Module Boundaries, Invariants (`INV-###`) & State Machines (`ST-###`)

| ID | Term / Invariant | Canonical Definition & Falsifiable Rule | Source |
| :--- | :--- | :--- | :--- |
| _[Defined via /domain-modeling]_ | | | |

---

## 7. Quality Budgets (`NFR-###`) & Error Taxonomy (`ERR-###`)

| ID | Attribute / Condition | Target / Status Code | Measurement / Recovery Behavior | Source |
| :--- | :--- | :--- | :--- | :--- |
| _[Defined via /domain-modeling]_ | | | |
