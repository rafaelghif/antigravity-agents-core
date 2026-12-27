---
trigger: glob
globs: "*.ts, *.tsx, *.js, *.jsx, *.mjs, *.cjs, *.dart, *.py, *.go, *.rs, *.java, *.kt, *.kts, *.swift, *.rb, *.php, *.cs, *.c, *.cpp, *.ex, *.exs"
description: "Multi-language coding standards: startup config, structured logging, performance, boundary parsing, and precision."
---

# Industrial Coding Standards (Multi-Language)

## 1. Zero Hardcoding & Data-Driven Design (Enterprise Long-Term)

- **Runtime Config**: Load URLs, ports, timeouts, retry limits, page caps, cache TTLs, feature flags, and credentials from typed, startup-validated config (`process.env`/Zod, `--dart-define`/config class, `os.Getenv`/struct, `pydantic-settings`). Fail fast at boot on missing required config; never fall back to hardcoded localhost URLs, dummy secrets, or magic defaults.
- **Master Data vs Code Constant Gate** (apply before writing any array, map, `enum`, or `switch`):
  - *True protocol/math invariants* (e.g., HTTP status, ISO/RFC spec, crypto algorithms) → typed constant or sum type.
  - *Mutable business/domain data* (categories, statuses/workflows, roles/permissions, plans/pricing/fees/taxes, dropdown options, approval/routing rules, notification templates, magic IDs) → **DB master/reference table** (e.g., `code`, `label`, `is_active`, `sort_order`, `tenant_id` if multi-tenant, audit timestamps, seeded via migration) or **config-driven registry**—never hardcoded literals or `if`/`switch` chains.
- **No Quick Band-Aids**: Read how the existing repo models adjacent data before editing. Never patch symptoms with special-case `if (id === ...)`, duplicated truth, or temporary workarounds; propose the long-term enterprise solution (and migration path) via `ask_question` first.

## 2. Structured Logging & Observability

- Use the repo's structured logger (`traceId`/`requestId`/`userId` or `tenantId`), never stray `console.log`/`print`/`debugPrint` in production code.
- Log lifecycle transitions, boundary rejections, external call durations, and failures with preserved causes (`{ cause: err }`, `%w`, `Error.throwWithStackTrace`).
- Redact passwords, API keys, JWTs, auth headers, cookies, and raw PII with `<REDACTED>`.

## 3. Performance & Resource Discipline

- **Complexity & Memory**: Prefer `Set`/`Map` O(1) lookups over O(n²) nested `.find()`/`.any()` loops; stream large files/exports with backpressure; cap list queries with cursor/keyset pagination.
- **I/O & Concurrency**: Batch/join DB queries (zero N+1); parallelize independent I/O (`Promise.all`, `Future.wait`, `errgroup`, `asyncio.gather`) with bounded concurrency and explicit connect/read timeouts.
- **Cleanup & Non-Blocking Hot Paths**: Always close/dispose connections, streams, handles, timers, and controllers (`try/finally`, `defer`, `use`, `dispose()`). Offload heavy sync CPU work (large JSON, hashing, compression, imaging) to worker threads / Isolates.

## 4. Type-Driven Correctness & Maintainability

- **Parse, Don't Validate**: Parse untrusted ingress payloads (HTTP, webhook, CLI, deep links, storage) at the boundary into strict domain types; reject unknown fields.
- **Unrepresentable Illegal States**: Use discriminated unions / `sealed class` / `enum` sum types instead of conflicting boolean flags.
- **Guard Clauses & Comments**: Return/throw early (max nesting ≤ 3). Comment only non-obvious invariants or `// ponytail: <ceiling + upgrade path>`. Never emit placeholder snippets (`// ...`) or `TODO` stubs.

## 5. Data Precision

- **Timestamps**: Compute/store in UTC (`epoch ms` or ISO-8601 `Z`), one canonical format per API; localize only at presentation.
- **Currency**: Use integer minor units (`int`/`int64`/`BigInt`) or fixed-point `Decimal`—never IEEE-754 floats. Never pass raw `BigInt` directly to `JSON.stringify`.

Share a domain invariant when callers must change together. Keep independent policies local even if the syntax matches. Explain the smallest viable extension before adding an abstraction.
