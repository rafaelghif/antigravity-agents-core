---
name: implement
description: Implement one verified change and check its public behavior. Don't use for review or slicing, use code-review or to-tickets.
---

# Implement

## Decision tree

1. Read the exact request, relevant `CONTEXT.md`, `CODEMAP.md`, manifests, and callers. Run `scan-repo.mjs --check-stale` when the index is relevant. Use `/index-project` for stale or missing context.
2. Read the active ticket or use `validate-board.mjs --brief=#<ID>`. Reconcile the Git base and follow the [on-demand context workflow](../handoff/SKILL.md#on-demand-context) when resuming or looking up a prior decision or fix. Return briefs with multiple outcomes to `/to-tickets`. If a product, permission, tenancy, storage, or compatibility decision is unresolved, use `ask_question` with the relevant code and concrete options.
3. For a ready ticket, set `in-progress` in `STATE.json` (canonical). Run `validate-board.mjs <STATE.json> --sync --check-locks` to update `SPRINT.md` and the corresponding `tickets/` headers. Untracked new boards can sync before their first baseline commit.

## Phase 1: Research-First Grounding, Reuse & Simple Design

- **Research-First Gate**: Verify primary docs for a new dependency, changed platform contract, security control, data model, or measured scaling issue. Use `/codebase-design` for consequential boundaries. Keep `initCommand` as readiness information until authorized. Use `/perf-audit` for hot paths and `/research` supply-chain evidence for dependency, runtime or CI changes.
- Search neighboring implementations and callers. Reuse → Extend → Compose → Create. Prefer the smallest complete change. Add a shared module when it owns an actual responsibility. Add a schema, configuration option, or dependency when current requirements justify it.
- Use Antigravity Terminal Sandbox and `Deny > Ask > Allow`. With Antigravity Orchestrator, re-plan after 2 consecutive test/review failures.

## Implementation

- Establish a focused reproduction or public-seam test for changed behavior. Use `/tdd` when useful. Record the failing assertion and passing rerun for each changed behavior. Cover the named caller, input boundaries, errors, and applicable compatibility, authorization or retry cases. Keep consumers blocked until their upstream contract passes.
- For UI changes, use `/ui-ux-design` and verify at 1440×900 and 390×844 when supported. Record static evidence if runtime visual verification is blocked.
- Run focused checks while iterating. Keep project-owned data and existing caller contracts consistent.

On failure, keep the command, exit code, short signature, and evidence path. Read the relevant redacted log excerpt. Change the diagnosis on the second identical failure and apply the repository circuit breaker on the third.

## Phase 3: Verification, Review, Learning & Handover

1. For a ticket, run `validate-board.mjs --check-scope`, set `in-review` and sync the board. Check the definite acceptance criteria before requesting completion.
2. Run `audit-diff.mjs` and the repository's applicable build, typecheck, lint and tests once on the final diff. Apply `/code-review` to the diff in this session. Report actual check outcomes and any verification gaps.
3. Record concrete evidence against locked criteria, sync to unblock dependents and update the handoff when work carries over. Preserve decision and acceptance text. Commit only with consent.
