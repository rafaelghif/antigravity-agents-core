---
name: research
description: Pre-work primary-docs research gate for library versions, schemas, scaling, security, perf, and KISS design. Don't use for local fixes or PRD interviews; use discover.
---

# Technical Research & Pre-Work Grounding Gate

Ground every new feature, schema, library integration, security control, or scaling decision in **verified repo manifests + current primary documentation** before writing code—preventing hallucinated APIs, outdated patterns, and over-engineering.

## Decision tree

1. **Is this a pure local fix/refactor with zero new libraries, schemas, APIs, security seams, or scaling tradeoffs?**
   - **Yes** → Inspect locally (`CONTEXT.md`, `read_file`, `rg -n`). **Skip `search_web`.**
   - **No (new feature, DB schema, library/SDK usage, auth/security, performance/scaling architecture)** → Run the Pre-Work Research Workflow below **before** designing or editing code.
2. **Does the task require live browser DOM/CSS/runtime UI verification?**
   - **Yes** → Use `/browsing` (or `/browser`).

## Pre-Work Research Workflow

1. **Ground Installed Versions First**: Read `CONTEXT.md` (run `/index-project` if template or stale) and inspect exact installed dependency versions in repo manifests (`package.json`, `pubspec.yaml`, `go.mod`, `Cargo.toml`, `pyproject.toml`). Never guess versions or invent packages.
2. **Anchor Primary-Docs Queries**: Search for the installed version and open the upstream docs, changelog or release. Use today's date for advisory and product checks. Verify supported releases separately when considering an upgrade. Rank sources by authority, applicability and recency. Stop searching when the decision, supported contract and failure cases are established.
3. **Evaluate the 6 Engineering Dimensions**:
   - **Simplicity (KISS)**: What is the simplest idiomatic built-in or existing-dependency solution without adding unnecessary layers or dependencies?
   - **Schema & Data Access**: Optimal normalization/denormalization, composite indexes, constraints, and zero-downtime migration path.
   - **Scalability & Performance**: Bounded queries/pagination, O(1)/O(n) access, caching/streaming, non-blocking I/O, and resource disposal.
   - **Maintainability & Upgradability**: Narrow I/O seam isolating the library/SDK so future major upgrades touch one module.
   - **Security**: Secure defaults, tenant/owner scoping, boundary validation, secret hygiene, and threat mitigations.
   - **Codebase Fit**: Aligns with existing patterns, shared helpers, and conventions in `CONTEXT.md`.
4. **Synthesize & Record Pitfalls**: Record the decision, exact versions, date checked, direct primary links, local check, and unresolved gaps. Separate vendor results from local measurements. Link reusable evidence from the ticket/handoff and refresh it if the version, advisory or decision changes. Distill repeatable pitfalls via `/self-learn`.

## Dependency and CVE review

Use [the release audit](../../rules/release-audit.md#supply-chain-evidence) when dependencies, the base image, the runtime or CI execution changes, or when requested. Query the resolved inventory and upstream advisory for the affected version and conditions. Keep the audit in the current session and record its scope once.
