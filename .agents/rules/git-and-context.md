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
   - Completed sprint checkpoints live in git-tracked `.agents/memory/sprint/HANDOFF.md` + `.agents/memory/sprint/SPRINT.md`.
   - Use `.scratch/handoff.md` strictly for uncommitted mid-ticket WIP pauses (avoid duplicating completed checkpoints).
7. **ADRs & DDRs**: Write `.agents/memory/adr/NNNN-<slug>.md` only when a decision passes all 3 ADR gates; store DDRs in `.agents/memory/discovery/<feature-slug>.md`.
