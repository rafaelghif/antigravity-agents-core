---
name: project-init
description: Choose a setup workflow and scaffold only the engineering documents the project needs. Don't use for specifications or coding, use to-spec or implement.
---

# Project Setup

## Decision tree

- **Brownfield**: Use `/index-project`. Route a clear slice to `/implement`, and multi-slice or ambiguous work to `/discover`.
- **Bugfix**: Read existing context and route to `/diagnosing-bugs` or `/implement`.
- **Greenfield**: Establish the verified user goals, runtime, external interfaces and storage needs. Route new UI work to `/ui-ux-design`. Resolve material choices with `ask_question`.

## Greenfield artifacts

Inspect existing documents and reuse them. Create only missing documents that serve a verified requirement. Reject unsafe target paths and preserve existing documents unless the user authorizes changes.

| Artifact | Create when |
| --- | --- |
| [PRD](resources/prd-template.md) → `docs/PRD.md` | Product goals, user flows, or scope need a durable record |
| [Architecture](resources/architecture-template.md) → `docs/ARCHITECTURE.md` | Multiple components or external boundaries need a shared design |
| [Schema](resources/schema-template.md) → `docs/SCHEMA.md` | Persistent data needs a documented contract |
| [OpenAPI](resources/openapi-template.yaml) → `docs/openapi.yaml` | The project exposes an HTTP API with verified operations |

Treat `initCommand` as readiness information until authorized. Use exact project facts for contracts, and leave unresolved product decisions in discovery. Store agent state in `.agents/memory/`.

Use `scan-repo.mjs --check-stale` to check the repository index and `--write-codemap` to generate it when needed. Route a multi-slice feature through `/discover`, `/to-spec`, and `/to-tickets`. A small grounded slice can go to `/implement`.
