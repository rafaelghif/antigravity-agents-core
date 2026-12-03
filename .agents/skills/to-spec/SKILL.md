---
name: to-spec
description: Converts a DDR or PRD into a validated .agents/memory/specs/<slug>.md with Mermaid diagrams and ops contracts.
---

# To Spec (Grounded Technical Specification)

Expand a confirmed Discovery Decision Record (`.agents/memory/discovery/<slug>.md`) or PRD into `.agents/memory/specs/<feature-slug>.md` using [resources/spec-template.md](resources/spec-template.md).

## Decision tree

1. **Does a confirmed DDR or clear PRD exist?**
   - **No** → Run `/discover` (or built-in `/grill-me`) first.
   - **Yes** → Proceed to step 2.
2. **Are any behavior-changing requirements, UI states, auth/tenancy rules, config keys, performance targets, or contracts ambiguous or conflicting with `CONTEXT.md`?**
   - **Yes** → **STOP (Anti-Yes-Man Gate).** Cite gaps (`PRD/DDR` vs `path:line`) and call `ask_question`.
   - **No** → Proceed to step 3.
3. **Are reusable assets in `CONTEXT.md` and any unfamiliar external APIs (`search_web`) verified?**
   - **No** → Run `/index-project` or `/research` first.
   - **Yes** → Write `.agents/memory/specs/<feature-slug>.md` and validate once.

## Workflow

1. **Ground Against Repo**: Read DDR/PRD and `CONTEXT.md` once; cite verified `path:symbol` reusable assets, config loaders, and loggers.
2. **Classify Facts (`KNOWN` / `OPEN` / `ASSUMED` / `N/A`)**: Copy schemas, numbers, and commands verbatim; mark inapplicable sections `N/A — <reason>`.
3. **Specify Contracts**:
   - Functional `REQ-###` (Given/When/Then), `INV-###`/`ST-###`, and UI state matrix.
   - **Mermaid Diagrams**: `C4Context`/`C4Container`, `erDiagram` (`PK`/`FK`), `sequenceDiagram`, and `stateDiagram-v2` (from `[*]`), or `N/A — <reason>`.
   - Security (`SEC-###`), startup-validated config, structured logging (`<REDACTED>`), API Contract (`OpenAPI`/`AsyncAPI`), Rollout/Canary & Rollback SOP, Observability SLI/SLO & Runbook, performance budgets (`NFR-###`, `/perf-audit`), and §9 Traceability Matrix covering 100% of IDs.
4. **Validate**:
   ```bash
   node .agents/skills/to-spec/scripts/validate-spec.mjs .agents/memory/specs/<feature-slug>.md
   ```
   *(Pass `--help` only if inspecting options.)*

## Route next

- `READY FOR TICKETS` (multi-session) → `/to-tickets`; (single slice) → `/implement`; `NOT READY` → resolve via `ask_question` or `/discover`.
- Reference [resources/spec-example.md](resources/spec-example.md) for provenance shape only—never copy its domain facts.
