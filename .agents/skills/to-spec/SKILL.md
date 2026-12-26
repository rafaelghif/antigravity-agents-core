---
name: to-spec
description: Converts a DDR or PRD into a validated .agents/memory/specs/<slug>.md with Mermaid diagrams and ops contracts. Don't use for PRD interviews or tickets; use discover or to-tickets.
---

# To Spec (Grounded Technical Specification)

Expand a confirmed Discovery Decision Record (`.agents/memory/discovery/<slug>.md`) or PRD into `.agents/memory/specs/<feature-slug>.md` using [resources/spec-template.md](resources/spec-template.md).

## Decision tree

1. **Does a confirmed DDR or clear PRD exist?**
   - **No** → Run `/discover` (or built-in `/grill-me`) first.
   - **Yes** → Proceed to step 2.
2. **Are any behavior-changing requirements, UI states, Design Brief / UX Flow, auth/tenancy rules, config keys, performance targets, or contracts ambiguous or conflicting with `CONTEXT.md`?**
   - **Yes** → **STOP (Anti-Yes-Man Gate).** Cite gaps (`PRD/DDR` vs `path:line`) and call `ask_question` (for UI without visual direction, offer 2–3 concrete product-appropriate directions via `/ui-ux-design`).
   - **No** → Proceed to step 3.
3. **Are reusable assets in `CONTEXT.md` and any unfamiliar external APIs (`search_web`) verified?**
   - **No** → Run `/index-project` or `/research` first.
   - **Yes** → Write `.agents/memory/specs/<feature-slug>.md` and validate once.

## Workflow

1. **Ground Against Repo**: Read DDR/PRD, `CONTEXT.md`, and `.agents/memory/CODEMAP.md` (refresh via `scan-repo.mjs --write-codemap` if `--check-stale` exits `2`). Link canonical living app docs (`docs/PRD.md`, `docs/ARCHITECTURE.md`, `docs/SCHEMA.md`, `docs/openapi.yaml`) instead of duplicating app-wide schemas/contracts inside every feature spec; cite verified `path:symbol` reusable assets, config loaders, and loggers.
2. **Classify Facts (`KNOWN` / `OPEN` / `ASSUMED` / `N/A`)**: Copy schemas, numbers, and commands verbatim; mark inapplicable sections `N/A — <reason>`.
3. **Specify Contracts**. Keep the smallest complete contract and include diagrams and operational details where the change applies.
   - Functional `REQ-###` (Given/When/Then), `INV-###`/`ST-###`, and (when UI applies) **UI/UX Brief & Flow** via `/ui-ux-design` (product archetype, primary JTBD flow, WCAG 2.2 AA targets, natural ID/EN microcopy, authentic sample data, and all 6 UI states).
   - **Mermaid Diagrams**: `C4Context`/`C4Container`, `erDiagram` (`PK`/`FK`), `sequenceDiagram`, and `stateDiagram-v2` (from `[*]`), or `N/A — <reason>`.
   - Security (`SEC-###`), startup-validated config (including `.agents/harness.json` v2 warn-first vs opt-in `strict` `enforcement` sensors when applicable), structured logging (`<REDACTED>`), API Contract (`docs/openapi.yaml` / `AsyncAPI`), Rollout/Canary & Rollback SOP, Observability SLI/SLO & Runbook, and measured performance or lifecycle budgets (`NFR-###`, `/perf-audit`).
   - Use §9 to map every declared `REQ`, `INV`, `NFR`, `SEC`, and `ERR` ID to a public seam and concrete verification. Put supporting IDs in the related column only when that same seam and verification cover them. Use the board as the source of ticket ownership once split.
   - **100% `/grill-me` / DDR Carry-Through**: Before setting `READY FOR TICKETS`, cross-check every `DEC-###` in the DDR and confirm its concrete decision, edge case, UI layout/copy choice, and rejection appears explicitly in the spec (never silently dropped or watered down).
4. **Readiness Self-Check**: Verify all required sections exist (`§1–§9`), every `REQ`/`NFR`/`SEC`/`INV`/`ERR` ID maps to a public seam and verification in `§9`, zero blocking `OQ-###` remain, `Verification Command` is exact, and Mermaid/API/Rollout/Observability fields are filled (or `N/A — <reason>`).

## Route next

- `READY FOR TICKETS` (multi-session) → `/to-tickets`; (single slice) → `/implement`; `NOT READY` → resolve via `ask_question` or `/discover`.
- Reference [resources/spec-example.md](resources/spec-example.md) for provenance shape only—never copy its domain facts.
