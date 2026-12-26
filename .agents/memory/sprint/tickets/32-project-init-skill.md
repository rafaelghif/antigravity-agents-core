# Ticket #32: Add `project-init` Router Skill & Non-Destructive `docs/` Enterprise Templates

- **Wave**: `Wave 2` | **Size**: `M` | **Risk Tier**: `Tier 1` | **Quality Tier**: `production`
- **Status**: `done`
- **Blocked by**: `#29, #31` | **Unblocks**: `#35, #37`
- **External blocker**: `None`
- **Spec / DDR**: `.agents/memory/specs/enterprise-harness-v7.md`, `.agents/memory/discovery/enterprise-harness-v7.md`
- **Source Requirements**: `REQ-004` | **Source Decisions**: `DEC-001`, `DEC-004` | **Traceability**: `INV-011`, `SEC-001`

## 1. Outcome, Scope & Settled Decisions (Verbatim From `/discover`)
- **Demoable Outcome**: A single lightweight skill `.agents/skills/project-init/` routes **Greenfield**, **Brownfield**, and **Bugfix/Single Slice** cleanly, providing non-destructive templates for `docs/PRD.md`, `docs/ARCHITECTURE.md`, `docs/SCHEMA.md`, and `docs/openapi.yaml` plus guidance for running `scan-repo.mjs --write-codemap` and optional `initCommand` readiness checks.
- **Settled Decisions Carried Through (DO NOT DROP OR PARAPHRASE)**:
  - `DEC-001`: App living docs in `docs/` (`docs/PRD.md`, `docs/ARCHITECTURE.md`, `docs/SCHEMA.md`, `docs/openapi.yaml`); agent workspace/index in `.agents/memory/`. Never overwrite existing user files without `--force`.
  - `DEC-004`: ONE lightweight router skill `.agents/skills/project-init/` (not 3 separate skills) to keep skill catalog compact (`22` skills, `< 6,000` total desc chars, each desc `<= 180` chars with negative triggers).
- **In Scope**:
  - `.agents/skills/project-init/SKILL.md` (frontmatter desc `<= 180` chars with negative triggers).
  - `.agents/skills/project-init/resources/prd-template.md`
  - `.agents/skills/project-init/resources/architecture-template.md` (C4, layer boundaries, forbidden imports, ADR refs, resilience)
  - `.agents/skills/project-init/resources/schema-template.md` (ERD, `PK`/`FK`, composite indexes, tenancy, Expand-Migrate-Contract notes)
  - `.agents/skills/project-init/resources/openapi-template.yaml` (OpenAPI 3.1 starter with error envelope, pagination, idempotency header, auth scheme)
  - Contract test verifying frontmatter, relative links, non-destructive rule text, and total skill budget (`22` skills).
- **Out of Scope / Do-Not-Touch**:
  - Do NOT overwrite this repo's own `docs/` directory.
  - Do NOT modify `tests/aac.test.mjs` `P1-6` skill count globally unless updating cleanly for `22` skills (keep `#37` for full docs/README/skill-directory parity — or pull forward ONLY the minimum `P1-6` count update if `stop-quality.cjs` requires it, noting it clearly in §7!).

## 2. User Flow & Ordered Execution Steps
- **Happy Path Flow**: New greenfield project → `/project-init` checks `docs/` → scaffolds missing `PRD.md`, `ARCHITECTURE.md`, `SCHEMA.md`, `openapi.yaml` (skipping existing) → links Design Brief (`/ui-ux-design`) → routes to `/discover` → `/to-spec` → `/to-tickets`. Brownfield project → `/project-init` routes straight to `/index-project` (`--write-codemap`) and `/discover`.
- **Edge & Failure Flows**: Existing `docs/PRD.md` is NEVER overwritten without explicit user confirmation; symlinks or `..` paths are rejected; non-API CLI projects mark `openapi.yaml` as `N/A — no HTTP API`.
- **Execution Checklist**:
  - [x] Step 1: Create `.agents/skills/project-init/SKILL.md` (clear Greenfield / Brownfield / Bugfix decision tree, human gates, negative triggers, desc `<= 180` chars).
  - [x] Step 2: Create the 4 templates in `.agents/skills/project-init/resources/` (`prd-template.md`, `architecture-template.md`, `schema-template.md`, `openapi-template.yaml`).
  - [x] Step 3: Check `tests/aac.test.mjs` `P1-6` for skill count/budget and update only the exact count guard if hardcoded to `21`; add `v7 project-init` test verifying all 5 files, links, and budget.
  - [x] Step 4: Run Verification Command, `audit-diff.mjs`, and `/code-review`.

## 3. UI / UX & Anti-Slop Visual Spec
`N/A — no UI`

## 4. Upstream Contracts, Reusable Assets & Exact File Touchpoints
- **Upstream Contracts Consumed**: `#29` (`scan-repo.mjs --write-codemap` / `--check-stale`), `#31` (`AGENTS.md` routing to `/project-init`).
- **Reusable Codebase Assets (`path:symbol`)**: `.agents/skills/index-project/SKILL.md`, `.agents/skills/ui-ux-design/SKILL.md` (design brief link).
- **Config & Structured Logger Seams**: `N/A — markdown/YAML templates`.
- **Callers Checked (`rg -n`)**: `AGENTS.md`, `tests/aac.test.mjs` (`P1-6`, `P1-7`).

### Exact File Touchpoints
| Action | File Path | Symbols / Exports | Responsibility |
| :--- | :--- | :--- | :--- |
| `CREATE` | `.agents/skills/project-init/SKILL.md` | `project-init` skill | Greenfield/Brownfield/Bugfix lifecycle router |
| `CREATE` | `.agents/skills/project-init/resources/prd-template.md` | PRD template | Goals, personas, scope, metrics, non-goals |
| `CREATE` | `.agents/skills/project-init/resources/architecture-template.md` | Architecture template | C4, layer rules, forbidden imports, NFR/security |
| `CREATE` | `.agents/skills/project-init/resources/schema-template.md` | Schema/ERD template | Mermaid ERD, constraints, indexes, tenancy |
| `CREATE` | `.agents/skills/project-init/resources/openapi-template.yaml` | OpenAPI 3.1 template | Auth, cursor pagination, errors, idempotency |
| `MODIFY` | `tests/aac.test.mjs` | `v7 project-init` + `P1-6` | Skill count/budget/links verification |

## 5. Contracts, Invariants & Error Matrix
- **Public Seam**: `.agents/skills/project-init/SKILL.md` and `resources/*`.
- **Invariants**: `INV-011` (`docs/` app docs, non-destructive), `INV-010` (desc `<= 180`, total `< 6,000`), `SEC-001` (zero traversal/secret examples).

| Surface / Field | Type, Bounds & Format | Error Condition (`ERR-###`) | Status / Exit Code & Recovery |
| :--- | :--- | :--- | :--- |
| `SKILL.md` `description` | `<= 180` chars + negative triggers | missing/too long | `tests/aac.test.mjs` `P1-6` fails |
| `docs/*` target | existing file | overwrite attempted | Skip & preserve existing file (`INV-011`) |

## 6. Do-Not-Invent Guards & Acceptance Criteria
- **Do-Not-Invent**: Do NOT create separate `prd`, `architecture`, or `schema` skills (`DEC-004`). Do NOT embed real API keys or fake production endpoints in `openapi-template.yaml` (use RFC 2606 `api.example.com`).
- **Verification Command**: `npm test`
- [x] `AC-01`: **WHEN** `tests/aac.test.mjs` scans `.agents/skills/project-init/`, **THE** skill **SHALL** have valid frontmatter (`description <= 180` chars, negative triggers), valid relative links, and all 4 resource templates (`prd`, `architecture`, `schema`, `openapi`) (`REQ-004`, `NFR-001`).
- [x] `AC-02`: **WHEN** `/project-init` routes Greenfield vs Brownfield vs Bugfix, **THE** skill **SHALL** specify non-destructive `docs/` placement (`INV-011`), `CODEMAP.md` grounding via `scan-repo.mjs --write-codemap`, and Design Brief pairing with `/ui-ux-design` (`REQ-004`, `DEC-001`, `DEC-004`).
- [x] `AC-03` (**Security**): **IF** templates include sample URLs or tokens, **THE** templates **SHALL** use RFC placeholders only and pass `audit-diff.mjs` with zero secret findings (`SEC-001`).

## 7. Completion Proof & Downstream Contracts
- **Post-Ticket Review**: `Tier 1 APPROVE` | **Commit SHA**: `pending (uncommitted)`
- **Verification Output**: `npm test && npm run pack:check && audit-diff.mjs && validate-board.mjs --check-scope` -> `exit 0` (`29/29 pass`, `103` tarball files, zero violations). Note: `tests/aac.test.mjs` `P1-6` catalog updated `21` -> `22` (minimum pull-forward from `#37` so `npm test`/`stop-quality.cjs` stay green).
- **Downstream Contracts**: `.agents/skills/project-init/SKILL.md` (`168`-char desc, negative trigger) and 4 templates in `.agents/skills/project-init/resources/{prd-template.md,architecture-template.md,schema-template.md,openapi-template.yaml}`.
- [x] Ran `node .agents/skills/to-tickets/scripts/validate-board.mjs .agents/memory/sprint/STATE.json --sync --check-locks`
