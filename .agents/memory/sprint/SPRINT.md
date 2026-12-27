# Sprint Board: Production quality

- **Feature**: production-quality | **Spec**: .agents/memory/specs/production-quality.md | **State**: .agents/memory/sprint/STATE.json
- **Sprint Goal**: Improve agent continuity, engineering decisions, UI quality and delivery evidence. Verify runtime guards and distribution before release.
- **Board Status**: `READY`
- **Verification Command**: `npm test && npm run eval:smoke && npm run pack:check`
- **Sync & Unblock**: `node .agents/skills/to-tickets/scripts/validate-board.mjs .agents/memory/sprint/STATE.json --sync --check-locks`
- **Quick Resume Query**: `node .agents/skills/to-tickets/scripts/validate-board.mjs .agents/memory/sprint/STATE.json --resume`
- **Ticket Brief Query**: `node .agents/skills/to-tickets/scripts/validate-board.mjs .agents/memory/sprint/STATE.json --brief=#47`
- **Previous Boards**: [Enterprise Harness v7, #29–38](archive/enterprise-harness-v7-SPRINT.md) and earlier boards in archive/.

## 1. Execution order

- Wave 1 — Agent continuity, tickets, design and behavioral TDD (#47, #48, #49, #50, #51)
- Wave 2 — Evidence, UI quality, performance and context measurement (#46, #52, #53, #54, #55)
- Wave 3 — Test integrity, lifecycle hooks, CI and package checks (#39, #40, #41, #42, #44, #45)
- Wave 4 — Discovery enforcement and paired output evaluation (#43, #56)

Use the canonical STATE.json queue one ticket at a time. Wave order is priority. Only #43 depends on #39 and #55 depends on #47. See the [active decisions](../discovery/production-quality.md).

## 2. Ticket Queue (DAG)

| Wave | Ticket | Title | Status | Blocked By | Notes / Owner |
|---|---|---|---|---|---|
| `Wave 1` | [`#47`](tickets/47-bounded-resume.md) | Resume the correct task with bounded context | `ready` | `None` | P1 · Tier 2 |
| `Wave 1` | [`#48`](tickets/48-memory-lifecycle.md) | Retire stale instructions and isolate session memory | `ready` | `None` | P1 · Tier 1 |
| `Wave 1` | [`#49`](tickets/49-ticket-quality.md) | Make tickets independently executable | `ready` | `None` | P1 · Tier 1 |
| `Wave 1` | [`#50`](tickets/50-simple-design.md) | Choose the smallest correct design using real callers | `ready` | `None` | P1 · Tier 1 |
| `Wave 1` | [`#51`](tickets/51-behavioral-tdd.md) | Test the strength of behavioral assertions | `ready` | `None` | P1 · Tier 1 |
| `Wave 2` | [`#46`](tickets/46-tdd-proof.md) | Make Red Green Refactor evidence reproducible | `ready` | `None` | Tier 2 |
| `Wave 2` | [`#52`](tickets/52-product-design.md) | Design around the primary task and real content | `ready` | `None` | P1 · Tier 1 |
| `Wave 2` | [`#53`](tickets/53-visual-evidence.md) | Distinguish rendered UX evidence from static review | `ready` | `None` | P1 · Tier 1 |
| `Wave 2` | [`#54`](tickets/54-performance-evidence.md) | Prove performance changes against representative work | `ready` | `None` | P2 · Tier 1 |
| `Wave 2` | [`#55`](tickets/55-context-budget.md) | Measure context cost without losing decisions | `blocked` | `#47` | P2 · Tier 1 |
| `Wave 3` | [`#39`](tickets/39-suite-integrity.md) | Restore tamper detection for the main suite | `ready` | `None` | Tier 2 |
| `Wave 3` | [`#40`](tickets/40-stop-budget.md) | Measure and reduce full-suite Stop latency | `ready` | `None` | Tier 2 |
| `Wave 3` | [`#41`](tickets/41-guard-errors.md) | Deny recoverable guard failures | `ready` | `None` | Tier 2 |
| `Wave 3` | [`#42`](tickets/42-idle-state.md) | Prevent premature Stop evidence | `ready` | `None` | Tier 2 |
| `Wave 3` | [`#44`](tickets/44-node-matrix.md) | Align runtime coverage and static checks | `ready` | `None` | Tier 2 |
| `Wave 3` | [`#45`](tickets/45-package-contract.md) | Verify the distributable CLI offline | `ready` | `None` | Tier 2 |
| `Wave 4` | [`#43`](tickets/43-test-discovery.md) | Discover tests and enforce zero unexpected skips | `blocked` | `#39` | Tier 2 |
| `Wave 4` | [`#56`](tickets/56-output-evaluation.md) | Evaluate actual agent work with paired cases | `ready` | `None` | P1 · Tier 1 |

## 3. Traceability Matrix

| Source ID | Outcome | Ticket(s) | Public seam | Check | Status |
|---|---|---|---|---|---|
| REQ-019 | Resume the correct task with bounded context | #47 | SessionStart and --brief | Call buildSessionStart on a temporary workspace at each byte boundary and compare the ID with validate-board.mjs --resume. Include a stale mirror, external blocker and subagent. | ready |
| REQ-020 | Retire stale instructions and isolate session memory | #48 | handoff and lesson lookup | Resume a paused #39 with a historical #38 release note, a promoted lesson and a changed branch. Confirm no release step or stale PASS survives. | ready |
| REQ-021 | Make tickets independently executable | #49 | ticket brief and authoring review | Give a cold reader only --brief=#39 and its named files. Require the exact repro and expected failure. Compare with a two-outcome ticket lacking a caller. | ready |
| REQ-022 | Choose the smallest correct design using real callers | #50 | design rationale and review | Compare two adapters sharing a quantity limit with two unrelated statuses spelled identically. Trace all callers and verify the public errors and disposal paths. | ready |
| REQ-023 | Test the strength of behavioral assertions | #51 | public behavior regression review | Use a disposable maximum quantity example. Accept N, reject N+1, catch an off-by-one variant, then rename an internal helper without breaking tests. | ready |
| REQ-018 | Make Red Green Refactor evidence reproducible | #46 | ticket and handoff templates | a behavior change is handed off → record the initial expected failure, passing rerun, refactor and full verification commands with exits | ready |
| INV-103 | Make Red Green Refactor evidence reproducible | #46 | ticket and handoff templates | proof is missing or a timeout occurs → mark evidence incomplete and leave acceptance unpassed | ready |
| REQ-024 | Design around the primary task and real content | #52 | design brief and screen critique | Review two briefs for the same orders. Operators must find urgent exceptions quickly. Customers must see one delivery status and a clear next action. Reject interchangeable output. | ready |
| REQ-025 | Distinguish rendered UX evidence from static review | #53 | visual critique and review evidence | Inspect a failed form at 1440×900 and 390×844, then test 320 CSS px reflow and keyboard traversal. Compare with a static-only review of that form. | ready |
| REQ-026 | Prove performance changes against representative work | #54 | performance review | Compare the same small and large input on a cold and warm cache. Include a stale cache and a slower p95 despite a faster median. Verify output parity first. | ready |
| REQ-027 | Measure context cost without losing decisions | #55 | cold start and compacted resume | Replay #39 on a fresh session and after /compact. Record input bytes and repeated reads. Compare exact locked criteria and stale evidence against the original brief. | blocked |
| REQ-011 | Restore tamper detection for the main suite | #39 | PreToolUse, audit-diff and Stop | a real skip is added beside inert skip text → flag the executable skip across all three checks while accepting the fixture | ready |
| SEC-101 | Restore tamper detection for the main suite | #39 | PreToolUse, audit-diff and Stop | a synthetic credential matches a protected pattern → report only the rule and location with redaction | ready |
| REQ-012 | Measure and reduce full-suite Stop latency | #40 | Stop JSON and npm test | an uncached full run completes within budget → report success only after every selected gate passes | ready |
| NFR-101 | Measure and reduce full-suite Stop latency | #40 | Stop JSON and npm test | a child exceeds the shared deadline or exits nonzero → return incomplete verification before host timeout, reap children and leave no success cache | ready |
| REQ-013 | Deny recoverable guard failures | #41 | both PreToolUse wrappers | input is malformed, oversized or the module cannot load → emit one valid deny JSON response, exit 0 and expose no input | ready |
| SEC-102 | Deny recoverable guard failures | #41 | both PreToolUse wrappers | a valid policy decision is returned → preserve normal allow, ask, force_ask and deny semantics | ready |
| REQ-014 | Prevent premature Stop evidence | #42 | Stop stdin and cache | fullyIdle is false during a delayed write → withhold success, invalidate stale evidence and request one bounded recheck | ready |
| INV-101 | Prevent premature Stop evidence | #42 | Stop stdin and cache | continuationActive is true or termination is user cancellation → avoid forced continuation and never manufacture a pass | ready |
| REQ-016 | Align runtime coverage and static checks | #44 | Verify workflow | a tracked CJS or MJS file has invalid syntax → fail verification with a file location | ready |
| INV-102 | Align runtime coverage and static checks | #44 | Verify workflow | the compatibility matrix runs → include Windows Node 22, retain existing jobs and document actual versions | ready |
| REQ-017 | Verify the distributable CLI offline | #45 | npm run pack:check | required CLI files exist and local configuration is absent → run the packed CLI help in an empty temporary directory and clean up | ready |
| SEC-103 | Verify the distributable CLI offline | #45 | npm run pack:check | a required file is absent or memory, credentials or workspace configuration are included → fail before execution and identify only the offending path | ready |
| REQ-015 | Discover tests and enforce zero unexpected skips | #43 | npm test and CI | a second nested *.test.mjs module is introduced → execute it once and propagate a failing assertion | blocked |
| ERR-101 | Discover tests and enforce zero unexpected skips | #43 | npm test and CI | a test is skipped or no tests are discovered → fail CI with a count and preserve genuine runner failures | blocked |
| REQ-028 | Evaluate actual agent work with paired cases | #56 | agent output evaluation report | Run matched tasks for a shared limit, failed form and stale handoff. Blind the reviewer to labels. Include a missing render and a false PASS as controls. | ready |

## 4. Lifecycle

Use --resume then --brief for the selected ticket. Sync after each transition. Record verification in the ticket and current handoff. Historical evidence is isolated in archive/.
