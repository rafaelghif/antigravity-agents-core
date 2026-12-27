---
trigger: model_decision
description: "Apply for pre-release, production-readiness, supply-chain, or CVE/SBOM audits."
---

# Release & Production Readiness Audit Rubric

> Activation: `trigger: model_decision` (works in Antigravity App, IDE, and `agy` CLI).

1. **Zero Production Fakes**: Confirm zero `mock*`, `fake*`, `dummy*`, or `TODO` stubs exist in production paths.
2. **DRY & Shared UI**: Confirm zero duplicate UI primitives, parallel formatters/fetchers, or hardcoded theme values.
3. **Migration Safety**: Confirm Expand-Migrate-Contract compliance, `CONCURRENTLY` indexes outside transactions, and verified rollbacks.
4. **Security & Tenancy**: Confirm strict boundary parsing, data-layer `tenant_id`/owner checks (BOLA/IDOR), and `<REDACTED>` secret hygiene.
5. **Concurrency & Idempotency**: Confirm mutating endpoints enforce idempotency keys and atomic DB locks/versions.
6. **Verification & Performance**: Confirm build, typecheck, lint, full tests (`exit 0`, zero tampering), and `NFR-###` targets (`/perf-audit`) pass.
7. **Supply Chain & Ops**: Apply the evidence checklist below. Verify secret scanning, contract docs, runbook and rollback where applicable.

## Supply chain evidence

- Inventory exact resolved versions in lockfiles, deployed images or SBOMs. Separate runtime, dev/build, CI actions, base images, language runtimes and native binaries. Verify CI pins against upstream commits. If an ecosystem has no dependencies, record the empty inventory and still audit the runtime and CI.
- Use the repo's existing scanner or the ecosystem's supported check. Examples include `npm audit --omit=dev --json` for a locked production tree, separate full-graph npm audit for dev/CI, OSV-Scanner for supported lockfiles/SBOMs, `pip-audit` for Python, and `govulncheck` for reachable Go advisories. Check registry and data-sharing boundaries before submitting a private dependency graph.
- Record date, versions, scope and command status. Treat missing inventories, scanner/network failures, and unsupported targets as gaps. For hits, link the vendor or CNA advisory, fixed version and local reachability evidence. Record the narrowest verified update or an existing owner and expiry for any accepted exception. Use a clean install and check the application after upgrades. Automatic forced upgrades require a separately reviewed change.
- For a React Native, Flutter, container, browser or native release, include any bundled runtime and platform-specific binaries actually shipped. Retain the report in the ticket or research note. Hook reports carry only bounded summaries.

For claims about agent quality, require paired artifact reviews under matching conditions. Report coverage gaps and every critical false success separately. Withhold the claim when a required run is unavailable or a critical failure remains. A green smoke suite cannot establish agent performance.
