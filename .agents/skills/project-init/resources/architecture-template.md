# System Architecture: <System Name>

- **Status**: `DRAFT` | `APPROVED`
- **Updated**: `<YYYY-MM-DD>`
- **Related Docs**: `docs/PRD.md` · `docs/SCHEMA.md` · `docs/openapi.yaml`
- **ADR Index**: `.agents/memory/adr/`

## 1. Context & Container Diagram (C4)
```mermaid
flowchart LR
  User["User / Client"] --> Web["Web / Mobile App"]
  Web --> API["API Service"]
  API --> DB[("Primary Database")]
  API --> Cache[("Cache / Queue")]
  API --> Ext["External Provider"]
```

## 2. Module Boundaries & Layer Rules
| Layer / Module | Path | Allowed Imports | Forbidden Imports | Responsibility |
| :--- | :--- | :--- | :--- | :--- |
| `ingress / routes` | `<src/routes>` | `domain`, `validators`, `dto` | direct DB driver | Parse input, enforce auth, serialize DTO |
| `domain / services` | `<src/domain>` | `ports`, `errors`, `utils` | HTTP framework, raw SQL | Business rules and state transitions |
| `adapters / repos` | `<src/infra>` | `domain/ports`, DB/SDK | route handlers | Persistence, external APIs, retries |

## 3. External I/O Seams & Resilience Policy
- **Timeouts**: `<explicit connect/read timeout per dependency>`
- **Retries**: `<bounded exponential backoff + jitter on idempotent calls only>`
- **Idempotency**: `<Idempotency-Key / unique constraint strategy>`
- **Consistency**: `<single-DB transaction locally; Outbox/Saga across services>`
- **Graceful Shutdown & Disposal**: `<drain in-flight requests, close pools/timers>`

## 4. Security, AuthN/AuthZ & Tenancy Boundaries
- **Authentication**: `<OIDC / JWT / Session cookie strategy>`
- **Authorization & Tenancy**: `<tenant_id scoping enforced inside repository queries>`
- **Secrets & Config**: `<validated startup env schema; zero hardcoded secrets>`
- **Outbound Network Guards**: `<allowlisted HTTPS hosts, SSRF/redirect defense>`

## 5. Observability & Operations
- **Structured Logging**: `<JSON logger helper, correlation/request ID, <REDACTED> PII/secrets>`
- **Metrics & Tracing**: `<latency p50/p95/p99, error rate, queue lag>`
- **Deployment / Rollback**: `<migration ordering, feature flags, health/readiness probes>`

## 6. Architecture Decision Records (ADRs)
| ADR | Decision Summary | Status |
| :--- | :--- | :--- |
| `0001` | `<Title>` | `<Accepted / Proposed>` |
