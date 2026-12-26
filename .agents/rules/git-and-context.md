---
trigger: model_decision
description: "Apply when committing, managing branches/worktrees, updating CONTEXT.md or ADRs, turning /grill-me or audit findings into specs/tickets, or writing sprint handoffs."
---

# Git, CONTEXT.md, Docs Isolation & Handover Rules

1. **Conventional Commits (English Only)**: Use `feat:`, `fix:`, `refactor:`, `perf:`, `test:`, `docs:`, `chore:` with atomic scope (one ticket or pure refactor per commit).
2. **Explicit Consent**: Commit or push only when authorized in this session; otherwise leave a green working tree and propose the exact commit message and file list. Never push directly to protected branches without confirmation (`.agents/git-guard.cjs`).
3. **Secret & Ephemeral Exclusions**: Never commit `.env`, `.agents/mcp.env`, keys/certs, credentials, or `.scratch/` files.
4. **Living `CONTEXT.md`**: Update `CONTEXT.md` only when adding or changing installed libraries, shared primitives, config vars, verification commands, or module seams.
5. **Docs Isolation (`docs/` vs `.agents/memory/`)**:
   - Keep `docs/` **100% exclusive** to application/system documentation (API docs, system architecture guides, user manuals, runbooks).
   - Store all project-owned agent workflow & memory artifacts under `.agents/memory/` (`LESSONS.md`, `discovery/`, `specs/`, `sprint/`, `domains/`, `adr/`), which AAC CLI upgrades/uninstalls never overwrite or delete.
6. **Scoped Cross-Machine Handover**:
   - Use `/handoff` for tracked sprint checkpoints and local ad-hoc pauses. Verify its snapshot before reusing checks after a context boundary.
7. **ADRs & DDRs**: Write `.agents/memory/adr/NNNN-<slug>.md` only when a decision passes all 3 ADR gates; store DDRs in `.agents/memory/discovery/<feature-slug>.md`.
8. **Mandatory Spec & Ticket Chain (After `/grill-me`, `/discover`, or Audits)**: Whenever `/grill-me`, `/discover`, or an audit produces `> 1` actionable fix or slice, do **not** jump straight into code edits. First persist settled decisions verbatim in `.agents/memory/discovery/<slug>.md` (DDR), generate `.agents/memory/specs/<slug>.md` (`/to-spec`), and create `.agents/memory/sprint/STATE.json`, `SPRINT.md`, `PROGRESS.md`, and `tickets/<NN>-<slug>.md` (`/to-tickets`) before editing source files (skip only if the user explicitly declines tickets or requests a single inline fix).
9. **Live Ticket Status Transitions (Single-Source `STATE.json` + `--sync`)**: Keep source edits on an active sprint tied to an `in-progress`/`in-review` ticket. Edit `STATE.json` as the canonical source and run `validate-board.mjs .agents/memory/sprint/STATE.json --sync --check-locks` (drop `--check-locks` only during initial untracked bootstrap) so `SPRINT.md` and ticket `**Status**:` headers stay mirrored:
   - Before the first source edit: `ready` → **`in-progress`**, then `--sync --check-locks`.
   - As each checklist step finishes: tick `steps[].done: true` in `STATE.json` and `- [x]` in the ticket file.
   - Before running final verification/review: `in-progress` → **`in-review`**, then `--sync --check-locks`.
   - After passing verification, `/code-review`, and populating `STATE.json` (`steps[].done`, `acceptance[].passes` + `evidence`, `reviewVerdict`, `downstreamContracts`): mark `done`, run `validate-board.mjs .agents/memory/sprint/STATE.json --sync --check-locks` (auto-unblocks eligible `blocked` dependents to `ready`, recomputes `boardStatus`, and syncs `SPRINT.md` + ticket headers), append 1 row to `PROGRESS.md`, and refresh `HANDOFF.md`.
   - On any pause mid-ticket: update `steps[].done`, append `PROGRESS.md`, and write `HANDOFF.md` so the next session resumes instead of restarting.
