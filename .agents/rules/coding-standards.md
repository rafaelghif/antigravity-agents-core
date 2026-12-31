---
trigger: glob
globs: "*.ts, *.tsx, *.js, *.jsx, *.mjs, *.cjs, *.dart, *.py, *.go, *.rs, *.java, *.kt, *.kts, *.swift, *.rb, *.php, *.cs, *.c, *.cpp, *.ex, *.exs"
description: "Boundaries, data-driven design, logging, performance, and precision for source changes."
---

# Coding standards

## Zero Hardcoding & Data-Driven Design

- Keep credentials and deployment-specific values in validated runtime configuration. Keep stable protocol constants and bounded local defaults close to their code.
- **Master Data vs Code Constant Gate**. Reuse the existing source of truth. Store business values that operators actually maintain in the existing DB master/reference table or versioned configuration. Introduce storage only when the product requires mutable data.
- Prefer the smallest complete change. Search callers and shared code before creating abstractions. Use an interface to isolate a real boundary. Share an invariant when callers need to change together. Keep independent policies local even when their syntax matches.

## Structured Logging & Observability

Use the project's logger and correlation fields at relevant failures and state changes. Preserve the error cause. Redact credentials and sensitive data with `<REDACTED>`. Keep CLI stdout consistent with its output contract.

## Parse, Don't Validate

Parse input at the boundary into the types used by the rest of the application. Enforce the actual invariants and keep error states explicit. Reuse current data and handle existing formats during upgrades. Use exact representations for money and unambiguous timestamps.

## Performance and resource ownership

Bound workload by the input and caller requirements. Measure the hot path before adding caching, worker threads, queues, or concurrency. Close files, streams, subprocesses, and timers on all outcomes.
