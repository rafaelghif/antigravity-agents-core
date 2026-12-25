# Industrial Code Review Rubric

Every `🔴` item is a blocking defect (`REQUEST CHANGES`):

1. **Specification Fidelity (`🔴 Blocking`)**: Every ticket/spec requirement, `locked: true` `DEC-###` decision, and EARS `acceptance[]` criterion in `STATE.json` (plus UI states `loading`/`empty`/`error`/`disabled`) is implemented verbatim with real evidence; zero dropped/softened decisions, invented endpoints, fields, or assumptions.
2. **Security & Credential Hygiene (`🔴 Blocking`)**: Zero hardcoded secrets/keys/passwords in code/logs/URLs/client bundles; data-layer `tenant_id`/owner auth; strict boundary parsing; atomic updates & idempotency on mutations; SSRF/path guards where applicable.
3. **Configurability & Logging (`🔴 Blocking` / `🟡 Structural`)**: Runtime URLs, timeouts, limits, and flags from startup-validated config; structured logger with correlation ID and `<REDACTED>` secrets/PII; zero stray `print()`/`console.log()`.
4. **Performance & Lifecycle (`🔴 Blocking` / `🟡 Structural`)**: Check N+1, unbounded work/buffers, hot loops and UI blocking. Identify who owns closing each handle, stream, process, listener, timer, temporary file or connection. Trace cleanup on success, error, timeout and cancellation. For cache reuse, verify exactly which inputs are covered and when evidence expires.
5. **Shared UI, DRY & Anti-Slop Craft (`🔴 Blocking` / `🟡 Structural`)**: Reuses/extends existing primitives, theme tokens, formatters, and clients (`CONTEXT.md`); zero parallel component copies or hardcoded colors/spacing. For UI changes, rejects AI-slop defaults (unprompted purple/neon gradients, card-in-card shadow nesting, decorative emojis, cliché filler copy, weak type/contrast hierarchy, missing primary CTA focus, or missing loading/empty/error/disabled states).
6. **Modularity & Maintainability (`🟡 Structural`)**: Deep modules with narrow I/O seams; sum types over boolean flag clusters; nesting depth ≤ 3; zero `TODO` stubs or dummy data.
7. **Test Integrity (`🔴 Blocking`)**: Real verification suite passed (`exit 0`); zero `.skip`/`skip: true`/SUT mocks/tautologies; covers happy path, `N-1`/`N`/`N+1`, auth, idempotency, and failure mode.

## Tier 2 lenses

- **Security & Concurrency**. Trace tenant/owner predicates through each read and mutation. Verify fail-closed error contracts, redaction, constant-time secret comparisons, strict schema and prototype-key rejection, locking/idempotency, SSRF allowlists/DNS pinning, and canonical path containment where applicable. For changed dependencies or runtimes, verify dated advisory evidence via `/research`.
- **Architecture & Schema**. Verify caller compatibility and narrow I/O seams, migration and rollback safety via Expand-Migrate-Contract, bounded retries and timeouts, diagram fidelity, and documented architecture decisions where applicable.
