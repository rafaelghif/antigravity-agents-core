---
name: perf-audit
description: Measures performance and lifecycle budgets for queries, UI, workers, CLIs, hooks, and resource leaks.
---

# Performance Audit (`NFR-###` Profiling)

Validate latency, throughput, memory, query-plan, and UI budgets (`NFR-###`) with real measurements rather than guesses.

## Decision tree

1. **Are measurable `NFR-###` targets (`p95`/`p99` ms, RPS, bundle KB, FPS, memory) defined?**
   - **No** → Measure the baseline first. Ask only when a missing acceptance budget changes a production or release decision.
   - **Yes** → Proceed to step 2.
2. **Which surface is under audit?**
   - **Database**: Compare query counts and use `EXPLAIN ANALYZE` on representative data to inspect actual rows and index use. On PostgreSQL, `EXPLAIN (ANALYZE, BUFFERS)` also measures buffer I/O. Use a safe environment for statements with side effects.
   - **HTTP / Worker / CLI**: Run bounded benchmarks (`k6`, `autocannon`, `hey`, `pytest-benchmark`, `go test -bench`) locally or on staging.
   - **Frontend / Mobile UI**: Measure build bundle stats, `lighthouse`, React/Vue re-render traces, or Flutter DevTools frame timing + `dispose()` cleanup.
   - **Resource lifecycle**: Warm up, then repeat the same workload and sample after idle. Compare heap, RSS and external/native memory, active timers/listeners, file descriptors, sockets/pools, child processes, and temporary files. Cover success, failure, timeout, cancellation and retry. Capture heap snapshots in an isolated run and control access to traces and dumps.

## Workflow

1. **Inspect Hot Paths**: Locate nested O(n²) loops, unbounded loads, missing cursor pagination, sync CPU blocks, and per-item I/O loops.
2. **Measure Baseline**: Record exact command, versions, workload size/concurrency, repetitions and observed metrics. For hooks measure clean, dirty and unchanged states; count subprocesses and check that they terminate. For Antigravity context tests pin task, model, thinking level and workspace, then record correctness, tool calls, input/output tokens and quota gaps.
3. **Remediate and re-measure**: Set deadlines, cap buffers and concurrency, and make one owner dispose each resource. Repeat the same workload, check idle recovery, and report measured deltas with the regression check and coverage limits.
