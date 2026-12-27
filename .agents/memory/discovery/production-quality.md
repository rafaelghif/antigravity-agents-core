# Discovery — Production quality

## 1. Goal and boundaries
Harden full-suite verification, lifecycle decisions and release evidence for AAC Core. Maintainers and agent users need trustworthy completion signals. No release, dependency migration or client changes.

## 2. Evidence and reuse
2026-12-27 · 8553ede · Windows · agy 1.6.4 · Node 24.21.0 · npm 10.9.8. Local evidence in .scratch/audit-production.md. 34 tests and five evals passed. One 138.094 s suite run exceeded the 60 s default and 110 s maximum internal budgets. No live timeout was demonstrated.

[Google Hooks](https://antigravity.google/docs/hooks/) defines workspace execution failures as fail-open. A running wrapper can return deny with exit 0. A missing runtime cannot. fullyIdle reports outstanding work. continuationActive guards loops. [Node test runner](https://nodejs.org/api/test.html) exposes skip results. Verify reporter compatibility on the supported matrix. [npm pack](https://docs.npmjs.com/cli/v10/commands/npm-pack/) supports dry-run inventory. Validate the real tarball separately.

- #44  .agents/skills/tdd/SKILL.md:8 and .agents/skills/implement/SKILL.md:35 → ticket and handoff templates
- #49 tests/aac.test.mjs:543 and .agents/harness.json:3 → PreToolUse, audit-diff and Stop
- #50  .agents/stop-quality.cjs:360 and :439 → Stop JSON and npm test
- #51  .agents/hooks.json:19 and :34 → both PreToolUse wrappers
- #52  .agents/hooks.json:77 and .agents/stop-quality.cjs:436 → Stop stdin and cache
- #53 CONTEXT.md:10 and .github/workflows/verify.yml:24 → Verify workflow
- #54 package.json:53 and bin/cli.mjs → npm run pack:check
- #55 package.json:51 and .github/workflows/verify.yml:46 → npm test and CI

## 3. Decisions
User direction verbatim — “+saya follow semua rekomendasimu research dulu”. Indonesian selections below preserve the recommended options. Other entries operationalize audit recommendations. Prior locked decisions remain in enterprise-harness-v7.md.

- DEC-011 — Keep executable tests under tamper and secret checks. Isolate inert detector samples. Rejected option — Exempting tests/aac.test.mjs wholesale.
- DEC-012 — Pertahankan suite penuh, profil dan optimalkan dulu, laporkan timeout sebagai belum terverifikasi (Recommended) Rejected option — Izinkan subset lokal dengan status parsial, wajib suite penuh di CI
- DEC-013 — Tolak kegagalan internal dengan deny, pertahankan keputusan normal (Recommended) Rejected option — Pertahankan force_ask dan perjelas dokumentasi
- DEC-014 — Require stable evidence before claiming successful verification. Rejected option — Assuming another Stop event will arrive.
- DEC-016 — Keep the documented CI matrix accurate and verify Windows Node 22. Rejected option — Claiming unsupported coverage.
- DEC-017 — Check package inventory and run the packed CLI in isolation. Rejected option — Treating a dry-run listing as an assertion.
- DEC-018 — Require public-seam failure and passing evidence per behavioral change. Rejected option — Inferring TDD order from a green snapshot.
- DEC-015 — Discover all project test modules and fail CI on unexpected skips. Rejected option — Relying on one explicit test path.

## 4. Invariants
A green suite cannot establish Red provenance. No stale tree or incomplete run authorizes a success claim. UI, tenancy and database changes are inapplicable to these local CLI controls.

## 5. Contracts and validation
Keep JSON protocol compatibility, bounded subprocesses and redacted diagnostics. Measure elapsed time separately from deterministic correctness tests. Retain existing escalation and cancellation limits.

## 6. Follow-up
No blocking questions. #50 owns cold measurements. #52 must observe host scheduling before relying on another event. Historical #30 is complete, so retain its scope warning without rewriting evidence.

## 7. Completeness
Confirmed for specification. No implementation authorized by this planning step.

## 8. Agent quality extension

Agent quality extension · 2026-12-27. Improve agent decisions, output quality, continuity and verification across coding and UI tasks. These are proposed engineering constraints for the additional tickets, separate from direct user quotations. Preserve locked criteria. Wave 1 covers #39–43. No new runtime, vendor integration or release authorization.

[Google skills](https://antigravity.google/docs/skills/), [rules](https://antigravity.google/docs/rules/), [compaction](https://antigravity.google/docs/commands/compact/) and [WCAG 2.2](https://www.w3.org/TR/WCAG22/). Active rules and customization metadata have separate budgets. Disk bytes are a diagnostic proxy only.

Before expansion, the suite integrity brief (now #49) measured 1,440 bytes versus 61,616 bytes for state and progress. The handoff exceeded 2 KB. Existing smoke cases inspect tools only. No live agent quality result is inferred.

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

No blocking product UI choice. The UI cases assess agent design behavior using existing guidance.

## 9. Sprint sequencing

User direction verbatim — “karna kamu rekomendasikan 47 - 51 dulu, ya sekalian sorting la ticketnya”. The quoted numbers refer to the previous board. The subsequent renumbering keeps the same work first under #39–43 and continues from archived #38.

- Wave 1 — Agent continuity, tickets, design and behavioral TDD (#39, #40, #41, #42, #43)
- Wave 2 — Evidence, UI quality, performance and context measurement (#44, #45, #46, #47, #48)
- Wave 3 — Test integrity, lifecycle hooks, CI and package checks (#49, #50, #51, #52, #53, #54)
- Wave 4 — Discovery enforcement and paired output evaluation (#55, #56)
