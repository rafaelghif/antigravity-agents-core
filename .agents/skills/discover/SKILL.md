---
name: discover
description: Researches primary docs and interviews the user to settle ambiguous PRDs into .agents/memory/discovery/<slug>.md.
---

# Discover (Live-Researched Ambiguity & Architecture Interview)

Eliminate behavior-changing product, architectural, security, performance, and UI ambiguities **before** specs or code exist. Record settled decisions in `.agents/memory/discovery/<feature-slug>.md` using [resources/discovery-record-template.md](resources/discovery-record-template.md) and [references/discovery-checklist.md](references/discovery-checklist.md). Pairs with built-in `/grill-me`.

## Decision tree

1. **Is the missing fact already answered in the repository (`CONTEXT.md`, manifests, code)?**
   - **Yes** → Read the file (or invoke `codebase-investigator`) and cite `path:line`; never ask what the repo already proves.
   - **No** → Proceed to step 2.
2. **Are you proposing an external library, auth pattern, DB design, or framework best practice?**
   - **Yes** → **Mandatory Live Research Gate**: Run `search_web` (or `/research`) anchored to current primary docs (`2026`) before proposing options.
   - **No** → Proceed to step 3.
3. **Does the premise violate security, scalability, maintainability, configurability, or YAGNI?**
   - **Yes** → Push back (`[Premise Flaw] -> [Production Failure Mode] -> [Concrete Alternative]`).
   - **No** → Proceed to step 4.
4. **Are any behavior-changing questions still open?**
   - **Yes** → Batch questions via `ask_question` with `(Recommended)` first (backed by live research or repo evidence) until blocking `OQ-###` items close.
   - **No** → Write `.agents/memory/discovery/<feature-slug>.md` and route downstream.

## Anti-hallucination & routing

- Record settled decisions as `DEC-###`, unknowns as `OQ-###` (`OPEN`), and user-approved assumptions as `ASM-###` with a validation check. Never route to `/to-spec` or `/to-tickets` with an open blocking `OQ-###`.
- **Route next**: invariants/ADRs → `/domain-modeling`; module seams → `/codebase-design`; multi-session spec → `/to-spec`; ready spec → `/to-tickets`; single slice → `/implement`.
