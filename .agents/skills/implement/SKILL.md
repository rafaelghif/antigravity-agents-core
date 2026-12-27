---
name: implement
description: Delivers one ticket or vertical slice with research, reuse, verification and risk-tiered review in one session. Don't use for review-only or slicing; use code-review or to-tickets.
---

# Implement (Research → Ambiguity Gate → Design → TDD → Single-Pass Review → Handover)

Deliver **one ticket or vertical slice** to simple, scalable, maintainable, secure production quality—zero stubs, hardcoded config/secrets, hallucinated APIs, or redundant reviews.

## Decision tree

1. **Pre-Code Understanding & Anti-Shortcut Check (`AGENTS.md` §1)?**
   Check before editing: *(a) exact user flow & edge cases, (b) exact auth/data/error behavior, (c) existing files/master tables/registries to reuse, (d) for UI: invoke `/ui-ux-design` to verify Design Brief, product archetype, visual direction, typography/tokens, density, natural ID/EN copy & all 6 states, (e) **Zero-Hardcoding / Long-Term Check**: does any requested list, category, role, fee, status, option, or rule belong in a DB master table or config registry instead of hardcoded code/band-aid?*
   - **Yes / Unsure** → **STOP immediately.** Read existing reality first, cite exact gaps (`ticket/DDR` vs `file:line`), and call `ask_question` with `(Recommended)` enterprise long-term options. **Never guess or ship hasty shortcuts/hardcoding.**
   - **No** → Step 2.
2. **Sprint ticket?** Reconcile the ticket with `.agents/memory/sprint/SPRINT.md`.
   - `blocked` → Report the blockers. `done` → Confirm authorization before reopening.
   - `in-review` → Reconcile evidence via `/handoff`, then resume Phase 3 at the first pending or stale check.
   - `in-progress` → Continue from the matching checkpoint via `/handoff`. `ready` or ad-hoc work → Start at step 3.
3. **`CONTEXT.md` / `.agents/memory/CODEMAP.md` missing, unindexed template, or stale vs current manifests?**
   - **Yes** → Run `node .agents/skills/index-project/scripts/scan-repo.mjs --check-stale` (exit `2` means stale/missing). Run `/index-project` (or `--write-codemap`) first to ground installed library versions, commands, exports, and shared assets. For greenfield repos missing `docs/`, run `/project-init` first.
   - **No** → Execute Phases 1–3.

## Phase 1: Research-First Grounding, Reuse & Simple Design

Trace callers using /codebase-design before extracting shared rules. State why local code or extending an existing owner suffices. Verify each adapter error and disposal path.

Before editing, reconcile the task and Git base via /handoff. Follow its [on-demand context](../handoff/SKILL.md#on-demand-context) workflow when resuming or looking up a missing decision or prior fix. Return generic or multi-outcome briefs to /to-tickets for splitting. Require a named caller, owner, fixture and focused failure check. Keep consumers blocked until the upstream contract is delivered.
1. **Sprint Status Flip (ready tickets only — BEFORE first source edit)**: Update `.agents/memory/sprint/STATE.json` to `in-progress` (canonical source) and run `node .agents/skills/to-tickets/scripts/validate-board.mjs .agents/memory/sprint/STATE.json --sync --check-locks` to mirror `SPRINT.md` and `tickets/<NN>-<slug>.md` headers (drop `--check-locks` only during initial untracked bootstrap; `post-edit.cjs` and `stop-quality.cjs` enforce live status).
2. **Execution Posture (Orchestrator & Sandbox)**: When running under **Antigravity Orchestrator**, let the read-only planner (Neon/Carbon) map contracts and hand implementation/verification to the executor (Helium); after 2 consecutive test/review failures, re-plan before retrying. Rely on native **Terminal Sandbox + `Deny > Ask > Allow`** ahead of `.agents/` regex hooks.
3. **Research-First Gate (new features, schemas, libraries/APIs, security, or scaling/perf)**:
   - Verify exact installed library versions in manifests (`CONTEXT.md` + lockfile/manifest).
   - Run `/research` (`search_web` against primary docs) to confirm non-deprecated APIs, optimal schema/indexes, security defaults, scalability/perf, upgradable module seams, and simplest idiomatic code (KISS). Skip web search on pure local fixes.
   - For dependency, runtime or CI changes, use the supply-chain evidence checklist in `/research` and retain its dated result with the check evidence.
4. **Reuse, Lessons, `initCommand` & Callers**: Read the assigned ticket (or run `validate-board.mjs .agents/memory/sprint/STATE.json --brief=#<NN>` on resume to pull locked decisions, Ticketing v2 fields `type`/`sliceType`/`contractRefs`/`migrationRef`/`adrRefs`, optional `initCommand`, EARS acceptance, upstream `Downstream Contracts`, and `nextPendingStep`) and relevant index/canonical `docs/` sections. Treat `initCommand` as **readiness info only** — never execute it automatically (confirm with the user or run explicitly via `aac doctor --run-init`). For high-risk or recurring changes, check `.agents/memory/LESSONS.md` (`rg -i '<scope>'`). Search shared assets and callers once (**Reuse → Extend → Compose → Create**). Keep searches scoped and output bounded. Checkpoint via `/handoff` (and run native `/compact` when `/context` feels crowded) if work spans context windows.
   For context comparisons, use /handoff before expanding unresolved references. For hot path changes, apply /perf-audit before editing and repeat on the final diff.
5. **Design Check** (invoke `/codebase-design` for non-trivial modules/seams): simple code (no premature wrappers), narrow DI seam for external I/O/SDK upgradability, O(n)/O(1) + zero N+1, disposal, typed config, `<REDACTED>` structured logs.

## Phase 2: TDD Execution
1. Follow `/tdd`: write failing public-seam tests (happy path, boundaries, invalid/empty, auth/tenancy, idempotency, failure mode).
2. Implement complete production logic (zero stubs, production mocks, hardcoded secrets/URLs, or stray `console.log`/`print`). Tick `steps[].done: true` in `STATE.json` and `- [x]` in the ticket file as each step finishes.
3. Run focused tests while iterating; run the full suite once after the final edit.

When a check fails, retain the command, exit code, short failure signature and evidence path. Read only the relevant excerpt of the current log, using the hook's redacted log pointer when supplied. On the second identical failure, check any prior fix against the current code and change the diagnosis before retrying. Follow the repository's circuit breaker on the third failure.

## Phase 3: Verification, Review, Learning & Handover
1. **Deterministic Gate (Once After Final Edit)**:
   - Run `node .agents/skills/to-tickets/scripts/validate-board.mjs .agents/memory/sprint/STATE.json --check-scope` before `in-review` (warn exit `0` by default; pass `--strict` when CI/repo enforces `scopeDrift: "strict"`).
   - Update `STATE.json` to `in-review` and run `validate-board.mjs .agents/memory/sprint/STATE.json --sync --check-locks` (mirrors `SPRINT.md` and ticket header) before running final verification and `/code-review`. If review may span sessions, capture the `/handoff` snapshot before checks and append a pause row to `PROGRESS.md`.
   - Confirm all acceptance criteria and edge cases are met. For UI edits, run visual self-critique via `/browser` or Playwright desktop (`1440×900`) + mobile (`390×844`) screenshots using `/ui-ux-design` (`references/visual-critique-checklist.md`); if no dev server or browser exists, run the static-audit checklist and record missing states and exact follow-up in review evidence. Keep unobserved visual criteria pending.
   - Run `node .agents/skills/implement/scripts/audit-diff.mjs` + repo's real test, typecheck, lint, and build commands (`exit 0`). Do not re-run passing checks unless files change.
2. **Risk-Tiered Review**. Apply `/code-review` to the diff in this session. Refresh the checkpoint if review will resume later.
3. **Closed-Loop Self-Learning**: If user feedback, `🔴`/`🟡` review findings, research pitfalls, or bug root causes uncovered a repeatable rule, distill `<= 2` lines to `.agents/memory/LESSONS.md` (`/self-learn`) or promote it into a deterministic test/hook.
4. **Completion & Compact Handover**:
   - **Sprint tickets (Fresh-Context-Per-Ticket Default)**:
     - **Never** modify, delete, or soften any `locked: true` entry in `STATE.json` (`decisions[]` or `acceptance[].ears`). Only flip `steps[].done: true`, `acceptance[].passes: true` (with exact command + exit code in `evidence`), `reviewVerdict`, and `downstreamContracts`.
     - Run `node .agents/skills/to-tickets/scripts/validate-board.mjs .agents/memory/sprint/STATE.json --sync --check-locks` (when tracked in Git; drop `--check-locks` before baseline commit) — this verifies zero lock tampering, **automatically unblocks every `blocked` dependent whose `blockedBy` tickets are all `done`** (unless `externalBlocker` is set), recomputes `boardStatus`, and syncs `SPRINT.md` + ticket `**Status**:` lines.
     - Populate ticket §7 (`Downstream Contracts`, `Verification Output`, `Post-Ticket Review`), append 1 short row to `PROGRESS.md`, and refresh `/handoff`.
     - If pausing mid-ticket before `done`, update `steps[].done` in `STATE.json`, append 1 short pause row to `PROGRESS.md`, and write `HANDOFF.md` so the next session resumes at `nextPendingStep` instead of restarting.
     - Set the board `DONE` only after sprint-wide acceptance passes. Otherwise **stop cleanly after 1 verified ticket** (max 2 tiny `S` tickets) and recommend opening a **fresh session** (or `/compact` naming the next ticket ID) so context never rots.
   - **Ad-hoc tasks**: Skip sprint bookkeeping. Commit only when authorized (Conventional Commits) and stop.
