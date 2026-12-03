---
trigger: manual
description: "Pre-release production readiness, supply-chain, security, and ops audit rubric."
---

# Release & Production Readiness Audit Rubric

> Activation: `trigger: manual` (`@`-mention in Antigravity App/IDE or explicit release audit request).

1. **Zero Production Fakes**: Confirm zero `mock*`, `fake*`, `dummy*`, or `TODO` stubs exist in production paths.
2. **DRY & Shared UI**: Confirm zero duplicate UI primitives, parallel formatters/fetchers, or hardcoded theme values.
3. **Migration Safety**: Confirm Expand-Migrate-Contract compliance, `CONCURRENTLY` indexes outside transactions, and verified rollbacks.
4. **Security & Tenancy**: Confirm strict boundary parsing, data-layer `tenant_id`/owner checks (BOLA/IDOR), and `<REDACTED>` secret hygiene.
5. **Concurrency & Idempotency**: Confirm mutating endpoints enforce idempotency keys and atomic DB locks/versions.
6. **Verification & Performance**: Confirm build, typecheck, lint, full tests (`exit 0`, zero tampering), and `NFR-###` targets (`/perf-audit`) pass.
7. **Supply Chain & Ops**: Confirm pinned lockfiles, SBOM/license & dependency audit (`npm audit --omit=dev` / `pip-audit` / `govulncheck`), CI `gitleaks` scan, updated `OpenAPI`/contract docs, and active Runbook + rollback SOP.
