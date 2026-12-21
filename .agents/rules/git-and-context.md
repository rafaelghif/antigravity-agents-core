---
trigger: model_decision
description: "Apply when committing, managing branches/worktrees, updating CONTEXT.md or ADRs, or writing sprint handoffs."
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
   - Use `/handoff` for tracked sprint checkpoints and local ad-hoc pauses. Reconcile refs and ticket status on resume. Keep board status in `SPRINT.md` and working-tree evidence in Git.
7. **ADRs & DDRs**: Write `.agents/memory/adr/NNNN-<slug>.md` only when a decision passes all 3 ADR gates; store DDRs in `.agents/memory/discovery/<feature-slug>.md`.
