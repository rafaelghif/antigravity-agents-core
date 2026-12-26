---
name: domain-modeling
description: Reconciles domain invariants (INV/ST), sum types, Mermaid ERD/state diagrams, and 3-gate ADRs in CONTEXT.md. Don't use for API design or specs; use codebase-design or to-spec.
---

# Domain Modeling (Invariants, State Machines & 3-Gate ADRs)

Keep domain terminology, invariants, and state transitions falsifiable across specs, tickets, code, and tests. Consult [references/modeling-checklist.md](references/modeling-checklist.md) and [examples/domain-invariant-example.md](examples/domain-invariant-example.md).

## Decision tree

1. **Does a term, invariant, or state machine conflict with `CONTEXT.md`, a DDR (`DEC-###`), a spec, an ADR, or code?**
   - **Yes** → **STOP.** Cite both statements (`path:line` / ID) and production consequences, then resolve via `ask_question`.
   - **No** → Proceed to step 2.
2. **Did a domain term, invariant, ownership rule, or state transition change?**
   - **Yes** → Update `CONTEXT.md` §6–7 (`INV-###`, `ST-###`, `NFR-###`, `ERR-###`), then propagate via `rg -n` to affected `.agents/memory/specs/`, `.agents/memory/sprint/`, and `.agents/memory/adr/`.
   - **No** → Proceed to step 3.
3. **Does an architectural decision pass all 3 ADR Gates?**
   - Gate 1: **Costly to reverse** | Gate 2: **Non-obvious without context** | Gate 3: **Genuine trade-off** among viable alternatives.
   - **All 3 hold** → Write `.agents/memory/adr/NNNN-<slug>.md` using [resources/adr-template.md](resources/adr-template.md).
   - **Any missing** → Skip ADR; keep rationale in DDR or `CONTEXT.md`.

## Modeling protocol

1. Read relevant upstream artifacts (`CONTEXT.md`, DDR, spec, ADRs, domain models) once.
2. Replace overloaded nouns (`item`, `data`, `status`) with bounded domain types; collapse conflicting boolean flags into sum types (`union` / `sealed class` / `enum`).
3. Visualize transitions with Mermaid `stateDiagram-v2` (from `[*]`) and scoped bounded-context `erDiagram` (`PK`/`FK`) when entities/schemas change.
4. Make every `INV-###` falsifiable (forbidden state + test that fails if broken). Never infer authorization semantics from property names (`isAdmin`)—inspect enforcement code (`path:line`).
5. Emit a concise propagation table (`Changed ID`, `Affected File`, `Action`, `Status`) and stop.
