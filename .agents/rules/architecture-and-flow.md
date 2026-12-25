---
trigger: model_decision
description: "Apply when designing or changing module boundaries, external I/O seams, resilience policies, or shared interfaces."
---

# Architecture, Module Seams & Resilience

1. **Respect Repo Topology**: Inspect manifests, `tsconfig.json`, and `CONTEXT.md` first. Never introduce unrequested monorepo orchestrators, scoped `@repo/*` packages, or `@/*` path aliases; default to relative imports (`./`, `../`) unless already configured or approved via `ask_question`.
2. **Deep Modules Over Shallow Wrappers**: Expose small, stable interfaces encapsulating validation, edge cases, and state coordination. Avoid 1:1 `IFoo` wrappers on pure domain logic; place abstract seams only at external I/O boundaries (DB, HTTP, filesystem, queue, clock).
3. **Resilience & Consistency**: Require explicit timeouts and bounded exponential backoff with jitter on external calls. Add circuit breakers only where failures can amplify on high-volume user-facing paths. Define fallback or fail-fast degradation; use single-DB transactions locally and Outbox/Saga across distributed boundaries.
4. **Traceability & Blast Radius**: Trace ingress parsing → domain transition → persistence → egress DTO (never leak internal entity fields). Before changing shared functions, props, types, or schemas, search all callers (`rg -n`) and keep sibling consumers compatible.
5. **Critical Thinking & Long-Term Architecture (Anti-Shortcut)**: Always inspect how the existing codebase handles adjacent problems (master tables, registries, config loaders, shared modules) before proposing a design. When a request or legacy code hardcodes mutable domain rules, duplicates a source of truth, or asks for a temporary band-aid, push back constructively before coding: *(a) current reality/gap (`file:line`), (b) long-term scaling/maintenance/integrity failure, (c) enterprise alternative (DB master/reference table, normalized schema, strategy/registry, or versioned config), (d) safe rollout path (Expand-Migrate-Contract).*
