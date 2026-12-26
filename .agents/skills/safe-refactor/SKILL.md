---
name: safe-refactor
description: Restructures code in atomic behavior-preserving steps backed by characterization and regression tests. Don't use for behavior changes or bugfixes; use implement or diagnosing-bugs.
---

# Safe Refactor

Restructure internals and eliminate duplication while keeping 100% of observable external behavior identical.

## Decision tree

1. **Are you changing observable behavior and refactoring in the same step?**
   - **Yes** → Split into two passes/commits: land the behavior-preserving refactor first, then apply the behavioral change.
   - **No** → Proceed to step 2.
2. **Do passing public-seam tests cover the target code?**
   - **No** → Add characterization tests at the public seam and confirm green first.
   - **Yes** → Execute the workflow below.

## Workflow

1. **Baseline**: Check callers (`rg -n`) and confirm typecheck + tests pass once.
2. **Atomic Steps**: Consolidate duplicated UI/helpers, collapse shallow wrappers, or replace boolean flag clusters with sum types strictly within the requested scope.
3. **Verify & Stop**: Run focused checks per step; if a step fails, cleanly revert only your edit (via `edit_file`; never stash or discard pre-existing user changes). Run full verification once at the end (`exit 0`) and stop—no scope creep.
