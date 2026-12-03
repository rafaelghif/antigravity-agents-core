---
name: perf-audit
description: Audits NFR-### budgets via EXPLAIN ANALYZE, load benchmarks, bundle stats, memory leaks, and UI FPS.
---

# Performance Audit (`NFR-###` Profiling)

Validate latency, throughput, memory, query-plan, and UI budgets (`NFR-###`) with real measurements rather than guesses.

## Decision tree

1. **Are measurable `NFR-###` targets (`p95`/`p99` ms, RPS, bundle KB, FPS, memory) defined?**
   - **No** → Establish targets via `/discover` or `ask_question` before benchmarking.
   - **Yes** → Proceed to step 2.
2. **Which surface is under audit?**
   - **Database**: Run `EXPLAIN (ANALYZE, BUFFERS)` for N+1 counts, sequential scans, and composite index order (`(tenant_id, ...)`).
   - **HTTP / Worker / CLI**: Run bounded benchmarks (`k6`, `autocannon`, `hey`, `pytest-benchmark`, `go test -bench`) locally or on staging.
   - **Frontend / Mobile UI**: Measure build bundle stats, `lighthouse`, React/Vue re-render traces, or Flutter DevTools frame timing + `dispose()` cleanup.

## Workflow

1. **Inspect Hot Paths**: Locate nested O(n²) loops, unbounded loads, missing cursor pagination, sync CPU blocks, and per-item I/O loops.
2. **Measure Baseline**: Record exact command, dataset/concurrency, and observed metrics via `run_command` (or `/browsing` for live web timing).
3. **Remediate, Re-Measure & Stop**: Apply batching/joins, composite/covering indexes, cursor pagination, streaming backpressure, worker/`Isolate` offload, or list virtualization; re-run once, report before/after numbers + regression test, and stop.
