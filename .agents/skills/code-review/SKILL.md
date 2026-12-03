---
name: code-review
description: Runs risk-tiered, single-subagent multi-lens review (Tier 0 none, Tier 1 flash, Tier 2 inherit) via review-rubric.
---

# Code Review (Risk-Tiered, Max 1 Review Subagent)

Audit diffs against [references/review-rubric.md](references/review-rubric.md) using **at most 1 independent review subagent** by default—eliminating 3× cold-start token waste while keeping multi-lens high-severity recall.

## Decision tree

1. **Is the target diff resolved and non-empty?**
   - **No** → Inspect `git status -sb` / `git diff` via `run_command` or ask for the base ref.
   - **Yes** → Classify risk tier (step 2).
2. **What is the change risk tier?**
   - **Tier 0** (docs, config-only, localized `< 50` LOC fix, no auth/schema/API impact) → Confirm `audit-diff.mjs` + repo tests passed once. **0 review subagents.**
   - **Tier 1** (standard feature/ticket or multi-file diff) → Confirm `audit-diff.mjs` + tests passed once, then invoke **1** read-only `adversarial-reviewer` (`Model: "flash"`, Lens 1: Spec, DRY, Production & Test Integrity). Pass verification output so it skips re-running tests.
   - **Tier 2** (auth/RBAC/tenancy, secrets/crypto, DB migrations, SSRF/path guards, or core seams) → Invoke **1** read-only `adversarial-reviewer` (`Model: "inherit"`) explicitly requesting **Multi-Lens Audit** (Lens 1 Core + Lens 2 Security + Lens 3 Architecture in one context window). Only add `security-auditor` or `architecture-planner` if explicitly requested or PR spans `> 10` cross-cutting high-risk files.
   - **External PR review** → Execute the direct workflow below without spawning subagents unless diff spans `> 10` high-risk files.

## Direct review workflow
1. Capture `git diff` and check unchanged callers (`rg -n`) for modified exports/props/schemas.
2. Audit against [references/review-rubric.md](references/review-rubric.md) (applying Security & Architecture lenses when touched).
3. Report ranked findings (`🔴 Blocking`, `🟡 Structural`, `🟢 Nit`) with verified `file:line` citations and concrete fixes, ending with `APPROVE`, `APPROVE WITH NITS`, or `REQUEST CHANGES`.

## Stop & loop control
- Never re-run passing `audit-diff.mjs` or tests on an unchanged diff.
- Cap fix-and-recheck loops at `2` rounds (message the existing reviewer to check only remediated items; never reopen resolved findings without new evidence). Stop immediately on `APPROVE` or `APPROVE WITH NITS`.
