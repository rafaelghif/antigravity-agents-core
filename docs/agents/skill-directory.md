# Master Skill Routing Directory

Trigger conditions and deliverables for the 21 workflow skills. [`/wave-execute`](../../.agents/skills/wave-execute/SKILL.md) is a deprecated compatibility skill hidden from the `/` menu via `disable-slash-command: true`.

Platform contract:
- Skills load from `.agents/skills/<skill-folder>/SKILL.md` (one level deep) and `~/.gemini/config/skills/` (or `~/.agents/skills/`).
- `name` and `description` frontmatter drive progressive disclosure; repo skill descriptions stay `<= 180` characters (total `< 6,000` chars across 22 skills, `INV-010`) with concise `"Don't use for..."` negative triggers on the 16 overlapping workflow skills. Subagent descriptions remain `<= 125` characters.
- Rules load progressively by `glob` or `model_decision` (including `release-audit.md`, converted from `manual` so it works identically in `agy` CLI, IDE, and App).

---

## 1. Core LLM Execution Invariants

1. **Anti-Yes-Man & Ambiguity Stop**: When a prompt, PRD, or ticket has missing behaviors, undefined UI states, unclear auth rules, or conflicts with existing code, stop and call `ask_question`. Never invent defaults.
2. **Index Before Coding**: Populate a missing or stale `CONTEXT.md` with `/index-project`. Load relevant sections and verify primitives, helpers, schemas and commands before editing.
3. **Zero Duplicate Code / Shared UI**: Always search existing directories first; follow `Reuse → Extend → Compose → Create`.
4. **Production-Grade by Default**: No mock stores, dummy tokens, fake data, or deferred `TODO`s in production paths.
5. **Closed-Loop Proof**: Run the real build/typecheck/lint/test suite via `run_command` after the final edit (`exit 0`) with zero test tampering.

---

## 2. Routing Flow

```text
User Request / PRD / Ticket
   │
   ├─ New app / lifecycle setup ───────────────────► project-init (docs/ PRD, Arch, Schema, OpenAPI starters)
   │
   ├─ Unindexed repo / stale CONTEXT.md/CODEMAP ───► index-project (populates CONTEXT.md + CODEMAP.md)
   │
   ├─ Ambiguous requirements / architecture ───────► discover (DDR: DEC / OQ / ASM; pairs with /grill-me)
   │                                                  ├─► domain-modeling (CONTEXT.md §6-7 + ADR)
   │                                                  └─► codebase-design (seams, Design It Twice)
   │
   ├─ Multi-session feature / PRD ─────────────────► to-spec (audits PRD/DDR -> .agents/memory/specs/<slug>.md)
   │                                                  └─► to-tickets -> implement (per ticket)
   │
   ├─ Ticket / single slice ───────────────────────► implement (Ambiguity Gate -> Reuse -> TDD -> Risk-Tiered Review)
   │
   ├─ Bug / regression ────────────────────────────► diagnosing-bugs -> tdd / safe-refactor
   │
   ├─ External API / current primary docs ─────────► research
   │
   ├─ Schema or API contract change ───────────────► database-migration
   │
   ├─ UI screen / redesign / component system ────► ui-ux-design (Design Brief -> UX Flow -> WCAG 2.2 AA -> critique)
   │
   ├─ Web automation / live UI verification ───────► browsing
   │
   ├─ Office doc / spreadsheet / PDF processing ───► office
   │
   ├─ Diff review ─────────────────────────────────► code-review
   │
   ├─ Session ending ──────────────────────────────► handoff
   │
   └─ Pull request ────────────────────────────────► pr
```

---

## 3. Skill Catalog

### Discovery, Indexing & Architecture

| Skill | Use when | Primary artifact |
| :--- | :--- | :--- |
| [`project-init`](../../.agents/skills/project-init/SKILL.md) | Starting a greenfield app or routing brownfield/bugfix setup into `docs/` vs `.agents/memory/` | Non-destructive `docs/{PRD,ARCHITECTURE,SCHEMA}.md` & `docs/openapi.yaml` starters |
| [`index-project`](../../.agents/skills/index-project/SKILL.md) | Repo is unindexed, `CONTEXT.md` is still a template, or `CODEMAP.md` is stale | Grounded `CONTEXT.md` & zero-LLM `.agents/memory/CODEMAP.md` |
| [`discover`](../../.agents/skills/discover/SKILL.md) | Requirements, PRDs, UI states, or architecture are incomplete or need stress-testing (pairs with built-in `/grill-me`) | Confirmed `.agents/memory/discovery/<slug>.md` with `DEC/OQ/ASM` IDs |
| [`domain-modeling`](../../.agents/skills/domain-modeling/SKILL.md) | Domain terms, invariants, state machines, or 3-Gate ADRs need recording/reconciliation | `CONTEXT.md` §6–7, `.agents/memory/adr/NNNN-*.md` |
| [`codebase-design`](../../.agents/skills/codebase-design/SKILL.md) | Module interfaces, depth, or public test seams need design | Design-It-Twice comparison |
| [`research`](../../.agents/skills/research/SKILL.md) | Pre-work primary-docs verification for library versions, schemas, scaling, security, perf, and KISS design | Verified primary-source synthesis |
| [`to-spec`](../../.agents/skills/to-spec/SKILL.md) | Confirmed DDR or PRD must become an unambiguous, repo-grounded spec | `.agents/memory/specs/<slug>.md` with readiness verdict |

### Execution

| Skill | Use when | Primary artifact |
| :--- | :--- | :--- |
| [`to-tickets`](../../.agents/skills/to-tickets/SKILL.md) | Ready spec needs implementation slices ordered by dependency | `.agents/memory/sprint/SPRINT.md`, `.agents/memory/sprint/tickets/<NN>-<slug>.md` |
| [`implement`](../../.agents/skills/implement/SKILL.md) | Ticket or feature slice is ready for ambiguity audit, reuse mapping, TDD, and delivery | Tested production code, synced ticket/board |
| [`tdd`](../../.agents/skills/tdd/SKILL.md) | Behavioral increment built test-first at a public seam | Failing test → complete production code → refactor |
| [`safe-refactor`](../../.agents/skills/safe-refactor/SKILL.md) | Deduplicating or restructuring code without changing behavior | Characterization tests + atomic steps |
| [`database-migration`](../../.agents/skills/database-migration/SKILL.md) | Zero-downtime schema, index, or contract migrations | Expand → Migrate → Contract with rollback check |
| [`ui-ux-design`](../../.agents/skills/ui-ux-design/SKILL.md) | New Web/Flutter screens, redesigns, component systems, or visual polish | Design Brief, UX flow, WCAG 2.2 AA craft, `1440×900` + `390×844` critique |
| [`office`](../../.agents/skills/office/SKILL.md) | Processing or generating `.docx`, `.xlsx`, `.pptx`, or `.pdf` | Extracted dataset / formatted document |

### Verification & Continuity

| Skill | Use when | Primary artifact |
| :--- | :--- | :--- |
| [`browsing`](../../.agents/skills/browsing/SKILL.md) | Live UI verification, E2E journeys, or visual layout checks | Browser runner script + screenshot/video proof |
| [`perf-audit`](../../.agents/skills/perf-audit/SKILL.md) | Verifying `NFR-###` latency, `EXPLAIN ANALYZE`, load, bundle, or UI FPS budgets | Measured benchmark + optimization proof |
| [`code-review`](../../.agents/skills/code-review/SKILL.md) | Diff, branch, or PR audit (spec fidelity, shared UI/DRY, security, test integrity) | Ranked findings + verdict |
| [`pr`](../../.agents/skills/pr/SKILL.md) | Writing a structured pull request description | Visual summary, door reversibility, test evidence |
| [`diagnosing-bugs`](../../.agents/skills/diagnosing-bugs/SKILL.md) | Reproducing bugs/regressions and isolating shared root cause | Reproduction loop + root-cause fix |
| [`handoff`](../../.agents/skills/handoff/SKILL.md) | Checkpointing unfinished work before context loss or resuming it | Scoped handoff, synced board for sprint work and Git snapshot validity |
| [`self-learn`](../../.agents/skills/self-learn/SKILL.md) | Closed-loop distillation of repeatable lessons from feedback, research, reviews, or failures | Verified rules in `.agents/memory/LESSONS.md` or promoted tests/hooks |
