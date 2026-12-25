---
name: pr
description: Writes a concise PR description with Mermaid summary, blast radius, door reversibility, security, and evidence.
---

# Pull Request (PR)

Generate a high-signal PR description starting directly at `## Summary` with zero preamble using [resources/pr-template.md](resources/pr-template.md).

## Decision tree

1. **Has the current branch already passed tests, typecheck, lint/build, and `audit-diff.mjs` with no subsequent edits?**
   - **No** → Run the repo's verification suite once via `run_command` so `## Evidence` cites real output.
   - **Yes** → Reuse the verified output and proceed to step 2.
2. **Does the PR include an irreversible change (destructive migration, public API break, data deletion)?**
   - **Yes** → Classify as **One-Way Door** with explicit rollback/mitigation steps.
   - **No** → Classify as **Two-Way Door** (safely revertible via `git revert`).

## Workflow

1. Run `git log <base>..HEAD --oneline` and `git diff <base>...HEAD --stat` in one command.
2. Populate [resources/pr-template.md](resources/pr-template.md): compact `mermaid` summary diagram, real before/after test/CLI evidence, and honest `## Security & Data Impact` (`none` if inapplicable, never blank).
3. Output the PR description and stop.
