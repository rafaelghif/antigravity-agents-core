---
name: diagnosing-bugs
description: Isolates bugs, flakes, and races via deterministic reproduction, hypothesis falsification, and root-cause fixes. Don't use for new features; use implement or safe-refactor.
---

# Diagnosing Bugs

Reproduce deterministically first, falsify competing hypotheses, and fix the shared root cause across callers without tampering with tests.

## Decision tree

1. **Do you have a single command that reproduces the bug reliably?**
   - **No** → Execute **Phase 1 (Reproduce)** before editing production code.
   - **Yes** → Proceed to step 2.
2. **Have you proven the exact `file:line` where actual behavior diverges?**
   - **No** → Execute **Phase 2 (Falsify Hypotheses)**.
   - **Yes** → Check sibling callers (`rg -n`), then execute **Phase 3 (Root-Cause Fix)**.

## Workflow

1. **Reproduce**: Build a fast (`< 5s`) failing test or command via `run_command` (repeat/run concurrently for races/flakes). Redact any secrets as `<REDACTED>`.
2. **Falsify Hypotheses**: Trace state backward and test 2–3 competing hypotheses with minimal diagnostics. **Circuit Breaker**: After 3 failed hypotheses, revert only temporary debug edits you introduced (via `edit_file`; never overwrite or stash pre-existing user changes) and escalate via `ask_question`.
3. **Root-Cause Fix, Learn & Stop**: Fix the root cause once in production code (updating affected callers), remove debug diagnostics, run the test suite once (`exit 0`), distill repeatable pitfalls to `.agents/memory/LESSONS.md` (`/self-learn`) or add a regression test, and stop. Never `.skip` or weaken tests.
