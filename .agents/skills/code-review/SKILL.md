---
name: code-review
description: Audits the diff against a shared rubric, adding security and architecture lenses for high-risk changes. Don't use for implementing or bugfixes; use implement or diagnosing-bugs.
---

# Code Review

Review the diff in the current session. Use [the shared rubric](references/review-rubric.md).

## Decision tree

1. **Is the target diff resolved and non-empty?**
   - **No** → Inspect `git status -sb` / `git diff` via `run_command` or ask for the base ref.
   - **Yes** → Classify risk tier (step 2).
2. **What is the change risk tier?**
   - **Tier 0** (docs/config or localized `< 50` LOC fix with zero auth/schema/API impact) → Confirm required checks passed.
   - **Tier 1** (standard feature/ticket or multi-file diff) → Apply the core rubric.
   - **Tier 2** (auth/RBAC/tenancy, secrets, DB migrations, SSRF/path guards, or core seams) → Apply the core rubric and both security and architecture lenses. Prefer high reasoning for this tier.

If explicitly asked for independent review, use at most one read-only reviewer (`implementation-reviewer` for Tier 1, `adversarial-reviewer` for Tier 2, or the requested specialist). For high-stakes Tier 2 diffs when explicitly requested, you may also pair a cross-model `@verifier` via `/swarm` (single-agent in-session review remains the default). Pass the base ref, exact diff scope, acceptance criteria and checks with exit codes. Ask for evidence only. The main agent owns all changes and the final verdict.

## Direct review workflow

For recurring issues apply /self-learn scope retrieval. Reject evidence carried across task or base changes and check the promoted guard against the current failure case.
1. Inspect the requested base and changed paths first, including staged and relevant untracked files. Read diff hunks and unchanged callers for changed contracts. Reuse evidence from the same snapshot.
2. Trace acceptance criteria to implementation and verification. Verify scope drift (`validate-board.mjs .agents/memory/sprint/STATE.json --check-scope`), `CODEMAP.md` freshness (`scan-repo.mjs --check-stale`) when manifests/schemas changed, `contractRefs`/`adrRefs` parity against `docs/` canonical specs, and v7 sensor findings (`sqlGuard`, `prodConsole`, `localhostUrl`, `staleIndex` — warn-first by default, opt-in `strict` via `.agents/harness.json`). For UI changes, verify `/ui-ux-design` visual self-critique evidence (desktop `1440×900` + mobile `390×844` via `/browser` or Playwright, or static-audit checklist with an honest blocker note when unavailable). Reject rendered or accessibility claims based solely on static inspection. Require per-state observations, missing viewports and reproducible follow-up from the visual checklist. For Tier 2 or recurring subsystems, check `.agents/memory/LESSONS.md` (`rg -i '<scope>'`). For each applicable lens, try to falsify the implementation with concrete boundary and failure cases. Upgrade to Tier 2 if the diff exposes a high-risk seam.
3. Report ranked findings (`🔴 Blocking`, `🟡 Structural`, `🟢 Nit`) with verified `file:line` citations and concrete fixes, ending with `APPROVE`, `APPROVE WITH NITS`, or `REQUEST CHANGES`.

## Stop & loop control
- Never re-run passing `audit-diff.mjs` or tests on an unchanged diff.
- Cap fix-and-recheck loops at `2` rounds. Recheck only remediated items and affected callers. Stop on `APPROVE` or `APPROVE WITH NITS`.

## Comparing agent workflows

Use the project's paired evaluation protocol when available (AAC repository: docs/agents/output-evaluation.md). Freeze expectations, hide revision labels and inspect actual diffs, renders and handoffs before unblinding. Separate missing evidence from false success. Smoke checks establish harness behavior only.
