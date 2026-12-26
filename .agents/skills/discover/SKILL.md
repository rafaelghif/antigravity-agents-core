---
name: discover
description: Researches primary docs and interviews the user to settle ambiguous PRDs into .agents/memory/discovery/<slug>.md. Don't use for specs or code; use to-spec or implement.
---

# Discover (Live-Researched Ambiguity & Architecture Interview)

Resolve behavior-changing gaps before editing. Use [the discovery checklist](references/discovery-checklist.md) for the affected surfaces. For an interactive one-question-at-a-time interview with recommended answers and plan approval, defer to Antigravity's built-in [`/grill-me`](https://antigravity.google/docs/commands/grill-me/) command — `/discover` handles **primary-docs research (`/research`), premise pushback, and durable DDR persistence** (`.agents/memory/discovery/<slug>.md`).

## Decision tree

1. **Is this a greenfield app or is the missing fact already answered in the repository (`CONTEXT.md`, `.agents/memory/CODEMAP.md`, `docs/`, manifests, code)?**
   - **Greenfield (missing `docs/` baseline)** → Run `/project-init` first to scaffold non-destructive `docs/PRD.md`, `docs/ARCHITECTURE.md`, `docs/SCHEMA.md`, and `docs/openapi.yaml` (keeping agent artifacts in `.agents/memory/`).
   - **Brownfield (answered in repo)** → Check `.agents/memory/CODEMAP.md` (run `node .agents/skills/index-project/scripts/scan-repo.mjs --check-stale` if stale) and read the smallest relevant section citing `path:line`.
   - **No** → Proceed to step 2.
2. **Are you proposing an external library, auth pattern, DB design, UI system, or framework best practice?**
   - **Yes** → **Mandatory Live Research Gate**: Use `/research` for the installed version and current primary docs before recommending an option. For UI/UX screens or redesigns, pair with `/ui-ux-design` to settle the **Design Brief** (product archetype, 2–3 concrete visual/layout directions via `ask_question`, typography pairing, information density, palette/tokens, ID/EN language & tone, and primary UX task flow).
   - **No** → Proceed to step 3.
3. **Does the premise violate security, scalability, maintainability, configurability, or YAGNI?**
   - **Yes** → Push back (`[Premise Flaw] -> [Production Failure Mode] -> [Concrete Alternative]`).
   - **No** → Proceed to step 4.
4. **Are any behavior-changing questions still open?**
   - **Yes** → Reuse answers from built-in `/grill-me` when already run. Otherwise recommend `/grill-me` for a deep branching interview, or ask independent blockers together via `ask_question` with a recommended option citing repo or primary-doc evidence. Pause only work that depends on the answer.
   - **No** → For multi-session work, write `.agents/memory/discovery/<feature-slug>.md` using [the template](resources/discovery-record-template.md). A clear single slice can keep the settled criteria in the request or active ticket.

## Anti-hallucination, verbatim carry-through & routing

- **Zero Summarization Loss**: Record **every** settled answer from `/grill-me` or `ask_question` individually as `DEC-###` with the **exact user decision, rejected option(s), and edge/UI/copy specifics** (including Design Brief, WCAG 2.2 AA expectations, and natural ID/EN microcopy when UI applies)—never collapse multiple answers into one vague summary sentence.
- Track blocking unknowns as `OQ-###` (`OPEN`), and user-approved assumptions as `ASM-###` with a validation check. Reuse answers from an approved native `/grill-me` plan. Move non-blocking unknowns to follow-ups with an owner or trigger. Start the spec or ticket only when its blocking questions are closed.
- **Route next**: After `/grill-me`, `/discover`, or any multi-item audit (`> 1` slice), **immediately** persist `.agents/memory/discovery/<slug>.md` (DDR) and run `/to-spec` → `/to-tickets` (`STATE.json` + `SPRINT.md` + `PROGRESS.md` + `tickets/`) before editing code (skip only if the user explicitly requests a single inline edit or declines tickets). Invariants/ADRs → `/domain-modeling`; module seams → `/codebase-design`; single slice → `/implement`.
