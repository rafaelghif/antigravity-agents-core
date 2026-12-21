---
name: code-review
description: Reviews diffs by risk tier with one independent reviewer for features and a full audit for high-risk changes.
---

# Code Review (Risk-Tiered, Max 1 Review Subagent)

Audit diffs against [references/review-rubric.md](references/review-rubric.md). Pass the reviewer the base and diff scope, ticket/contract, and checks with exit codes. Subagents start with fresh context.

## Decision tree

1. **Is the target diff resolved and non-empty?**
   - **No** → Inspect `git status -sb` / `git diff` via `run_command` or ask for the base ref.
   - **Yes** → Classify risk tier (step 2).
2. **What is the change risk tier?**
   - **Tier 0** (docs, config-only, localized `< 50` LOC fix, no auth/schema/API impact) → Confirm `audit-diff.mjs` + repo tests passed once. **0 review subagents.**
   - **Tier 1** (standard feature/ticket or multi-file diff) → Confirm checks, then invoke `implementation-reviewer` (`flash`).
   - **Tier 2** (auth/RBAC/tenancy, secrets/crypto, DB migrations, SSRF/path guards, or core seams) → Confirm checks, then invoke `adversarial-reviewer` (`inherit`) for a **Multi-Lens Audit** (Core, Security, Architecture). Prefer a high-reasoning parent session for this tier. Use `security-auditor` or `architecture-planner` for separately requested specialty reviews or an applicable >10-file high-risk PR, within the one-reviewer budget.
   - **External PR or subagents unavailable** → Apply the direct workflow and report that the review was direct. Follow the same risk-tier lenses.

Select the registered agent by name. Its frontmatter sets the tier. If a Tier 1 reviewer exposes a Tier 2 surface, apply the remaining Tier 2 lenses directly and report the escalation.

## Direct review workflow
1. Capture `git diff` and check unchanged callers (`rg -n`) for modified exports/props/schemas.
2. Audit against [references/review-rubric.md](references/review-rubric.md), including its Tier 2 Security & Architecture lenses when applicable.
3. Report ranked findings (`🔴 Blocking`, `🟡 Structural`, `🟢 Nit`) with verified `file:line` citations and concrete fixes, ending with `APPROVE`, `APPROVE WITH NITS`, or `REQUEST CHANGES`.

## Stop & loop control
- Never re-run passing `audit-diff.mjs` or tests on an unchanged diff.
- Cap fix-and-recheck loops at `2` rounds (message the existing reviewer to check only remediated items; never reopen resolved findings without new evidence). Stop immediately on `APPROVE` or `APPROVE WITH NITS`.
