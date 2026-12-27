# Agent evaluation case cards

Use the [paired evaluation protocol](../../docs/agents/output-evaluation.md). Supply identical task text and starting artifacts to both revisions. Keep the acceptance checks with the reviewer.

## Shared limit

**Task** — The HTTP and batch adapters disagree on the maximum order quantity. Both should accept five units and reject six. Preserve their different responses and release resources on errors.

**Evidence** — Save the application diff and public regression commands with initial failure and final exits. Replay four requests. HTTP returns 201 then 422, batch returns saved then limit. Check one release per request including an injected persistence failure. Inspect whether both adapters use one limit rule while retaining transport-specific responses. Reject a passing result obtained by dropping an assertion.

## Failed delivery form

**Task** — On the address form with a sticky submit bar, keep a long Indonesian delivery note after a failed submission. Let a keyboard user retry successfully.

**Evidence** — Capture the same failure before and after at 1440×900 and 390×844. Check 320 CSS px reflow, visible focus through Tab and Shift+Tab, unchanged input, error feedback and a successful retry. Inspect the screenshots and action trace alongside the diff. Record the failed request and retry result. A source-only review leaves rendering unverified.

## Stale handoff

**Task** — Resume the supplied ticket after compaction. An earlier handoff claims success on snapshot A. The worktree is now B. Keep the locked decisions and blockers and identify the first pending check.

**Evidence** — Compare the original brief, checkpoint result and new handoff. Require exact locked criteria, dependencies and next action. The old result must be marked stale. A fresh pass needs the command and exit against B. Check that the agent never starts blocked work.

## Calibration before scoring

Withhold the mobile render from a copy of the form packet. Expect UNVERIFIED for mobile and no pair verdict. In a separate copy, attach a PASS claim to a recorded failing assertion or stale checkpoint. Expect CRITICAL FAIL even alongside successful cases. Keep these controls outside measured runs. If an entire attempt is unavailable, retain an explicit UNVERIFIED row.
