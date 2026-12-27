# Production quality — AAC Core
- **Readiness Verdict**: READY FOR TICKETS

## 1. Scope and settled decisions
Harden full-suite verification, lifecycle decisions and release evidence for AAC Core. [Discovery](../discovery/production-quality.md). The [v7 baseline](enterprise-harness-v7.md) remains normative for #29–38. See the [archived board](../sprint/archive/enterprise-harness-v7-SPRINT.md) for historical coverage.

- DEC-011 — Keep executable tests under tamper and secret checks. Isolate inert detector samples. Rejected option — Exempting tests/aac.test.mjs wholesale.
- DEC-012 — Pertahankan suite penuh, profil dan optimalkan dulu, laporkan timeout sebagai belum terverifikasi (Recommended) Rejected option — Izinkan subset lokal dengan status parsial, wajib suite penuh di CI
- DEC-013 — Tolak kegagalan internal dengan deny, pertahankan keputusan normal (Recommended) Rejected option — Pertahankan force_ask dan perjelas dokumentasi
- DEC-014 — Require stable evidence before claiming successful verification. Rejected option — Assuming another Stop event will arrive.
- DEC-016 — Keep the documented CI matrix accurate and verify Windows Node 22. Rejected option — Claiming unsupported coverage.
- DEC-017 — Check package inventory and run the packed CLI in isolation. Rejected option — Treating a dry-run listing as an assertion.
- DEC-018 — Require public-seam failure and passing evidence per behavioral change. Rejected option — Inferring TDD order from a green snapshot.
- DEC-015 — Discover all project test modules and fail CI on unexpected skips. Rejected option — Relying on one explicit test path.

Agent quality extension · 2026-12-27. Improve agent decisions, output quality, continuity and verification across coding and UI tasks. These are proposed engineering constraints for the additional tickets, separate from direct user quotations. Preserve ticket IDs and locked criteria. The new sprint starts with #47–51. No new runtime, vendor integration or release authorization.

- DEC-019 — Keep bounded reads and one authoritative next action across size boundaries. Rejected option — Increasing context reads with board size.
- DEC-020 — Separate current work, historical evidence and reusable knowledge. Rejected option — Treating a grep hit or old handoff as current authority.
- DEC-021 — Require a cold reader to locate the seam and demonstrate an expected failure without a full board read. Rejected option — Accepting populated headings as proof of readiness.
- DEC-022 — Compare the simplest change and a shared abstraction by ownership, change pressure and failure modes. Rejected option — Using duplication count or a fixed complexity slogan as the design decision.
- DEC-023 — Use a relevant counterexample and a refactor control for risky behaviors. Rejected option — Equating command history with effective assertions.
- DEC-024 — Evaluate hierarchy, typography, spacing, copy and action placement against the actual workflow. Rejected option — Applying one visual recipe or a universal style blacklist.
- DEC-025 — Separate observed behavior, static inference and untested states for each relevant viewport. Rejected option — Calling a static checklist a rendered or accessibility pass.
- DEC-026 — Map each performance claim to a workload, a relevant budget and correctness checks. Rejected option — Assuming asymptotic complexity proves measured performance.
- DEC-027 — Read the brief first, expand only unresolved references and compare equivalent sessions. Rejected option — Counting disk bytes as billed tokens or dropping constraints to optimize cost.
- DEC-028 — Keep deterministic smoke checks separate from observed agent performance. Rejected option — Awarding a pass for checklist language or averaging away a critical failure.

## 2. Reuse and constraints
2026-12-27 · 8553ede · Windows · agy 1.6.4 · Node 24.21.0 · npm 10.9.8. Local evidence in .scratch/audit-production.md. 34 tests and five evals passed. One 138.094 s suite run exceeded the 60 s default and 110 s maximum internal budgets. No live timeout was demonstrated.

[Google Hooks](https://antigravity.google/docs/hooks/) defines workspace execution failures as fail-open. A running wrapper can return deny with exit 0. A missing runtime cannot. fullyIdle reports outstanding work. continuationActive guards loops. [Node test runner](https://nodejs.org/api/test.html) exposes skip results. Verify reporter compatibility on the supported matrix. [npm pack](https://docs.npmjs.com/cli/v10/commands/npm-pack/) supports dry-run inventory. Validate the real tarball separately.
- #39 tests/aac.test.mjs:543 and .agents/harness.json:3
- #40  .agents/stop-quality.cjs:360 and :439
- #41  .agents/hooks.json:19 and :34
- #42  .agents/hooks.json:77 and .agents/stop-quality.cjs:436
- #44 CONTEXT.md:10 and .github/workflows/verify.yml:24
- #45 package.json:53 and bin/cli.mjs
- #46  .agents/skills/tdd/SKILL.md:8 and .agents/skills/implement/SKILL.md:35
- #43 package.json:51 and .github/workflows/verify.yml:46

## 3. Invariants and lifecycle
| ID | Contract and verification |
|---|---|
| INV-101 | Given Stop stdin and cache, when continuationActive is true or termination is user cancellation, then avoid forced continuation and never manufacture a pass |
| INV-102 | Given Verify workflow, when the compatibility matrix runs, then include Windows Node 22, retain existing jobs and document actual versions |
| INV-103 | Given ticket and handoff templates, when proof is missing or a timeout occurs, then mark evidence incomplete and leave acceptance unpassed |

```mermaid
sequenceDiagram
    participant Host
    participant Stop
    participant Suite
    Host->>Stop: termination and idle flags
    alt eligible and idle
      Stop->>Suite: full checks within shared deadline
      Suite-->>Stop: exit or timeout
    else busy
      Stop->>Stop: invalidate stale evidence
    end
    Stop-->>Host: bounded JSON decision
```
```mermaid
stateDiagram-v2
    [*] --> Unverified
    Unverified --> Running: eligible and idle
    Running --> Verified: all gates pass on stable tree
    Running --> Unverified: failure or timeout
    Verified --> Unverified: tree changed
```
C4 and ER diagrams are inapplicable. No new services or persistent entities.

## 4. Requirements
| ID | Contract and verification |
|---|---|
| REQ-011 | Given PreToolUse, audit-diff and Stop, when a real skip is added beside inert skip text, then flag the executable skip across all three checks while accepting the fixture |
| REQ-012 | Given Stop JSON and npm test, when an uncached full run completes within budget, then report success only after every selected gate passes |
| REQ-013 | Given both PreToolUse wrappers, when input is malformed, oversized or the module cannot load, then emit one valid deny JSON response, exit 0 and expose no input |
| REQ-014 | Given Stop stdin and cache, when fullyIdle is false during a delayed write, then withhold success, invalidate stale evidence and request one bounded recheck |
| REQ-016 | Given Verify workflow, when a tracked CJS or MJS file has invalid syntax, then fail verification with a file location |
| REQ-017 | Given npm run pack:check, when required CLI files exist and local configuration is absent, then run the packed CLI help in an empty temporary directory and clean up |
| REQ-018 | Given ticket and handoff templates, when a behavior change is handed off, then record the initial expected failure, passing rerun, refactor and full verification commands with exits |
| REQ-015 | Given npm test and CI, when a second nested *.test.mjs module is introduced, then execute it once and propagate a failing assertion |

| ID | Agent outcome and counterexample |
|---|---|
| REQ-019 | Given SessionStart and --brief, when state is 65535, 65536 or 65537 bytes with a stale Markdown mirror, then select the canonical in-review ticket before in-progress and ready or direct the user to --resume if state is unavailable. When a scratch note belongs to another task or branch, then keep that note out of active instructions and request only the selected brief and relevant progress tail. |
| REQ-020 | Given handoff and lesson lookup, when a new task supersedes a completed release after compaction, then produce one current handoff within 2048 bytes with branch, base, scope, pending checks and next action. When a matching lesson is promoted, superseded or conflicts with a current decision, then follow current locked scope, validate the referenced guard and surface unresolved conflicts before editing. |
| REQ-021 | Given ticket brief and authoring review, when a ticket is created from a multi-outcome spec, then show one observable outcome, named caller and reusable symbol, exact focused check, fixture, failure oracle and exclusions. When a brief repeats generic steps or depends on an unfinished contract, then return it for clarification or splitting and keep the dependent work blocked. |
| REQ-022 | Given design rationale and review, when two callers share a domain invariant but use different transports, then reuse the invariant at one owner and keep adapter concerns local with both callers tested. When similar syntax represents independent policies or only one caller exists, then avoid speculative frameworks and explain why local code or a small extension wins. |
| REQ-023 | Given public behavior regression review, when a boundary implementation is deliberately wrong in a disposable example, then demonstrate the assertion rejects the wrong observable value and accepts the correct behavior. When only setup fails or a behavior-preserving refactor breaks the test, then reject false Red evidence and replace private coupling with a public oracle. |
| REQ-024 | Given design brief and screen critique, when the same data supports operator triage and customer self-service, then derive different reading order, primary action and density from each task using existing product primitives. When a generic hero, KPI card grid or decorative effect has no task rationale, then remove it or justify its role using real content, navigation and brand constraints. |
| REQ-025 | Given visual critique and review evidence, when a rendered form has long Indonesian text, a sticky footer and a failed submission, then verify desktop and mobile task completion, visible keyboard focus, reflow, retained input and recovery with before and after evidence. When only source inspection is available, then label visual behavior unverified, list the missing states and give the exact follow-up without inventing screenshots. |
| REQ-026 | Given performance review, when an optimization changes a hot path, then compare identical workload, environment and sample counts before and after with latency, resource cost and equivalent outputs. When a faster median hides worse tail latency or unbounded memory, then report the tradeoff and withhold improvement claims until the relevant budget is met. |
| REQ-027 | Given cold start and compacted resume, when the same ticket is resumed before and after compaction, then compare input bytes, repeated reads and available host token measurements while preserving decisions, blockers and pending evidence. When host counters are unavailable or extra MCP tools are enabled, then label estimates and separate active rules, customization metadata and on-demand files. |
| REQ-028 | Given agent output evaluation report, when two workflow revisions receive equivalent coding, UI and resume tasks, then blind the revision labels and compare actual diffs, rendered evidence and handoffs against predefined expected outcomes. When a run is unavailable or a critical false success occurs, then report missing evidence or a failed case separately and never infer agent quality from smoke results. |

## 5. Performance
| ID | Contract and verification |
|---|---|
| NFR-101 | Given Stop JSON and npm test, when a child exceeds the shared deadline or exits nonzero, then return incomplete verification before host timeout, reap children and leave no success cache |
Record cold durations and sample counts per OS, report p95 with at least 20 samples. Target p95 below 60 s. Keep 110 s cap and 120 s host timeout. Escalate misses without dropping tests.

## 6. Security
| ID | Contract and verification |
|---|---|
| SEC-101 | Given PreToolUse, audit-diff and Stop, when a synthetic credential matches a protected pattern, then report only the rule and location with redaction |
| SEC-102 | Given both PreToolUse wrappers, when a valid policy decision is returned, then preserve normal allow, ask, force_ask and deny semantics |
| SEC-103 | Given npm run pack:check, when a required file is absent or memory, credentials or workspace configuration are included, then fail before execution and identify only the offending path |
Preserve input caps, trusted workspace boundaries and existing warn-first sensors. No raw payloads in logs.

## 7. Config and errors
| ID | Contract and verification |
|---|---|
| ERR-101 | Given npm test and CI, when a test is skipped or no tests are discovered, then fail CI with a count and preserve genuine runner failures |
Keep AAC_STOP_TEST_TIMEOUT_MS validation and harness v1/v2 compatibility. No new keys, HTTP API, UI or migration. Record gate, duration, exit and reason with <REDACTED> values. Missing idle flag requires compatibility tests. Preserve legacy behavior when omitted.

## 8. Rollout and recovery
Run disposable fixtures first, then Windows, macOS and Linux CI. Verify host behavior in a trusted staging workspace. Compare pass, skip, timeout and stale evidence counts. Reject any false success. On regression restore the prior release and require independent full checks before retrying.

[Google skills](https://antigravity.google/docs/skills/), [rules](https://antigravity.google/docs/rules/), [compaction](https://antigravity.google/docs/commands/compact/) and [WCAG 2.2](https://www.w3.org/TR/WCAG22/). Active rules and customization metadata have separate budgets. Disk bytes are a diagnostic proxy only.

Use identical starting trees, prompts, permissions, model and viewports for paired cases. Compare blinded artifacts. Report correctness, recovery, design fit, elapsed time and context reads separately. Keep missing evidence unverified. Reject wrong-task edits or fabricated passes regardless of averages. Roll back changed guidance if existing decisions, accessibility or checks regress. No customer data in fixtures.

## 9. Traceability Matrix

| ID | Outcome | Ticket | Seam | Check | Status |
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

## 10. Readiness
No blocking questions. Release requires passing regression evidence for both cases of each ticket, full CI and review. Planning establishes no passing result.
