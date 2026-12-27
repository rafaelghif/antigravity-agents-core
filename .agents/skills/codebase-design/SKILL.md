---
name: codebase-design
description: Designs deep modules, narrow I/O seams, Mermaid C4/sequence diagrams, and perf/config plans via Design It Twice. Don't use for invariants; use domain-modeling or safe-refactor.
---

# Codebase Design (Deep Modules & Pre-Code Design)

Design modularity, scaling, configurability, security, and performance *before* editing code. Consult [references/architecture-checklist.md](references/architecture-checklist.md) and [examples/design-it-twice-example.md](examples/design-it-twice-example.md).

## Decision tree

1. **Is the repo layout already established or confirmed?**
   - **No** → Read `CONTEXT.md` and manifests first; if undecided, call `ask_question` recommending the simplest layout.
   - **Yes** → Proceed to step 2.
2. **Can this behavior live cleanly inside an existing module without widening its public interface?**
   - **Yes** → Extend the existing module internally instead of creating a new file or wrapper.
   - **No** → Proceed to step 3.
3. **Does the module cross an external I/O, storage, network, or device boundary?**
   - **Yes** → Define a narrow dependency-inversion seam (`interface` / `abstract interface class` / function type) for swappability and hermetic testing.
   - **No (pure domain logic)** → Export pure functions/classes/types directly; avoid 1:1 `IFoo` wrappers.
4. **Is the module non-trivial, performance-sensitive, or shared across callers?**
   - **Yes** → Execute the compact workflow below; otherwise proceed directly to implementation.

## Design workflow

1. **Design It Twice, Research & Diagram Boundaries**: For new libraries/schemas/scaling patterns, ground in primary docs (`/research`) first. Compare **Design A** (simplest minimal extension, KISS) vs **Design B** (deep module hiding validation, config, retry/timeout, concurrency, and SDK upgrade isolation behind a narrow interface). For multi-module or external I/O flows, draw a Mermaid `C4Container` and/or `sequenceDiagram`.
2. **Pre-Code Performance & Resource Audit**: Verify O(n)/O(1) data structures, zero N+1, cursor pagination / `ListView.builder`, worker/Isolate offload for heavy CPU, explicit timeouts, and deterministic `dispose()`/`close()`.
3. **Configurability & Logging Seam**: Inject startup-validated typed config and `<REDACTED>` structured logging at boundary/error transitions.
4. **Blast-Radius Check**: Search callers (`rg -n`) to confirm future rule/SDK changes stay isolated in one module, then stop designing and move to implementation.

## Decide where a rule belongs

Trace public callers to the decision that changes together. For HTTP and batch quantity limits, extend one domain predicate and keep parsing, error mapping and cleanup in each adapter. Exercise both success and rejection through both callers. Identical status strings with separate transition rules stay local. With a single caller prefer a local function. Record the change trigger that would justify extraction.
