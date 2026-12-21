# Industrial Code Review Rubric

Every `🔴` item is a blocking defect (`REQUEST CHANGES`):

1. **Specification Fidelity (`🔴 Blocking`)**: All ticket/spec requirements, UI states (`loading`/`empty`/`error`/`disabled`), and edge cases implemented; zero invented endpoints, fields, or assumptions.
2. **Security & Credential Hygiene (`🔴 Blocking`)**: Zero hardcoded secrets/keys/passwords in code/logs/URLs/client bundles; data-layer `tenant_id`/owner auth; strict boundary parsing; atomic updates & idempotency on mutations; SSRF/path guards where applicable.
3. **Configurability & Logging (`🔴 Blocking` / `🟡 Structural`)**: Runtime URLs, timeouts, limits, and flags from startup-validated config; structured logger with correlation ID and `<REDACTED>` secrets/PII; zero stray `print()`/`console.log()`.
4. **Performance & Lifecycle (`🔴 Blocking` / `🟡 Structural`)**: Zero N+1 queries, unbounded loads, O(n²) hot loops, main/UI-thread blocking, or missing `dispose()`/`close()`/`cancel()`; list virtualization and `const`/memoization in UI.
5. **Shared UI & DRY (`🔴 Blocking`)**: Reuses/extends existing primitives, theme tokens, formatters, and clients (`CONTEXT.md`); zero parallel component copies or hardcoded colors/spacing.
6. **Modularity & Maintainability (`🟡 Structural`)**: Deep modules with narrow I/O seams; sum types over boolean flag clusters; nesting depth ≤ 3; zero `TODO` stubs or dummy data.
7. **Test Integrity (`🔴 Blocking`)**: Real verification suite passed (`exit 0`); zero `.skip`/`skip: true`/SUT mocks/tautologies; covers happy path, `N-1`/`N`/`N+1`, auth, idempotency, and failure mode.

## Tier 2 lenses

- **Security & Concurrency**. Trace tenant/owner predicates through each read and mutation. Verify fail-closed error contracts, redaction, constant-time secret comparisons, strict schema and prototype-key rejection, locking/idempotency, SSRF allowlists/DNS pinning, and canonical path containment where applicable.
- **Architecture & Schema**. Verify caller compatibility and narrow I/O seams, migration and rollback safety via Expand-Migrate-Contract, bounded retries and timeouts, diagram fidelity, and documented architecture decisions where applicable.
