---
name: discover
description: Researches primary docs and interviews the user to settle ambiguous PRDs into .agents/memory/discovery/<slug>.md.
---

# Discover (Live-Researched Ambiguity & Architecture Interview)

Resolve behavior-changing gaps before editing. Use [the discovery checklist](references/discovery-checklist.md) for the affected surfaces. Use the built-in [`/grill-me`](https://antigravity.google/docs/commands/grill-me/) for a branching interview when requested. It asks one question per turn, then waits for approval of its implementation plan.

## Decision tree

1. **Is the missing fact already answered in the repository (`CONTEXT.md`, manifests, code)?**
   - **Yes** → Read the smallest relevant section and cite `path:line`.
   - **No** → Proceed to step 2.
2. **Are you proposing an external library, auth pattern, DB design, or framework best practice?**
   - **Yes** → **Mandatory Live Research Gate**: Use `/research` for the installed version and current primary docs before recommending an option.
   - **No** → Proceed to step 3.
3. **Does the premise violate security, scalability, maintainability, configurability, or YAGNI?**
   - **Yes** → Push back (`[Premise Flaw] -> [Production Failure Mode] -> [Concrete Alternative]`).
   - **No** → Proceed to step 4.
4. **Are any behavior-changing questions still open?**
   - **Yes** → Ask the highest-impact question first when its answer changes later questions. Batch independent blockers with `ask_question`. Give a recommended option and the consequence, citing repo or current primary evidence. Pause only work that depends on the answer.
   - **No** → For multi-session work, write `.agents/memory/discovery/<feature-slug>.md` using [the template](resources/discovery-record-template.md). A clear single slice can keep the settled criteria in the request or active ticket.

## Anti-hallucination & routing

- Record settled decisions as `DEC-###`, blocking unknowns as `OQ-###` (`OPEN`), and user-approved assumptions as `ASM-###` with a validation check. Reuse answers from an approved native `/grill-me` plan. Move non-blocking unknowns to follow-ups with an owner or trigger. Start the spec or ticket only when its blocking questions are closed.
- **Route next**: invariants/ADRs → `/domain-modeling`; module seams → `/codebase-design`; multi-session spec → `/to-spec`; ready spec → `/to-tickets`; single slice → `/implement`.
