---
name: tdd
description: Drives Red-Green-Refactor at public module seams with complete production behavior and zero test tampering. Don't use for pure docs or live UI playtesting; use browsing.
---

# Test-Driven Development (Public Seams)

Execute **Red → Green → Refactor** at public module seams so tests validate observable contracts and survive internal refactoring. See [references/stack-test-patterns.md](references/stack-test-patterns.md) and [examples/tdd-seam-example.md](examples/tdd-seam-example.md).

## Decision tree

1. **Does the planned test access private methods, internal state, or internal helper call counts?**
   - **Yes** → Rewrite to invoke only the **public seam** (route, CLI, exported function/use-case, rendered widget/DOM role) and assert observable outputs/errors.
   - **No** → Proceed to step 2.
2. **Does the module mix pure domain rules with external I/O (DB, HTTP, storage, clock)?**
   - **Yes** → Test pure rules with zero mocks; test adapters separately with outer-boundary doubles only.
   - **No** → Run the cycle below.

## Cycle

For risky boundaries prove the oracle with a disposable wrong variant. Capture the actual assertion mismatch. Setup, import and timeout failures leave Red unverified. Rerun unchanged tests after a private rename and replace any private coupling with public observations.

1. **RED**: Write a failing test named after the observable behavior; run the focused test command and confirm it fails for the expected behavioral reason.
2. **GREEN**: Implement the smallest **complete production behavior** (real boundary parsing, auth, config/logging seams, error wrapping, disposal, optimal complexity—never happy-path stubs, `.skip`, `skip: true`, weakened assertions, or SUT mocks).
3. **REFACTOR**: Remove duplication, reuse shared UI/helpers, flatten nesting with guard clauses, and verify green once.

## Coverage floor

Happy path, `N-1`/`N`/`N+1` boundaries, empty/null/malformed inputs, unauthorized/cross-tenant (`401`/`403`/`404`), duplicate idempotency (if mutating), and external failure/timeout.

Record each public regression as it runs using ticket section 7. Pin the fixture and revision or diff per phase. Keep the same assertion through Green and Refactor. A final green snapshot cannot establish order. Missing proof, setup failure or timeout leaves proof incomplete and acceptance pending. Record interruptions as such and resume at the first unproven phase.
