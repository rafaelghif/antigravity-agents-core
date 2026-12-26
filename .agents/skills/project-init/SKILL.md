---
name: project-init
description: Routes greenfield/brownfield/bugfix setup and scaffolds docs/ PRD, architecture, schema, and OpenAPI templates. Don't use for specs or coding; use to-spec or implement.
---

# Project Init (Lifecycle Router & Enterprise `docs/` Starters)

Route **Greenfield**, **Brownfield**, and **Bugfix / Single Slice** work into the right lifecycle artifacts while keeping application documentation in `docs/` and agent workspace state in `.agents/memory/`.

## Decision tree

1. **What kind of project/change is this?**
   - **Greenfield (new app or major new service, missing `docs/PRD.md`)** → Run the **Greenfield setup** workflow below.
   - **Brownfield (existing repo with manifests such as `package.json`, `go.mod`, `Cargo.toml`, `pyproject.toml`, `pubspec.yaml`)** → Run `/index-project` first (`scan-repo.mjs --check-stale` and `--write-codemap`), then route to `/discover` (if multi-slice/ambiguous) or `/implement` (if single clear slice).
   - **Bugfix / single slice (clear repro or narrow scope)** → Verify `CONTEXT.md` and `.agents/memory/CODEMAP.md` exist and are fresh, then jump straight to `/diagnosing-bugs` or `/implement`.
2. **Does the project have a user-facing UI?**
   - **Yes** → Pair `docs/PRD.md` with `/ui-ux-design` to settle the Design Brief (archetype, layout density, typography, semantic tokens, WCAG 2.2 AA, and 6 states) before `/to-spec`.
   - **No (CLI, library, backend-only)** → Mark UI/Design Brief `N/A — no UI` and mark `docs/openapi.yaml` `N/A — no HTTP API` when there is no HTTP surface.
3. **Does any target file already exist under `docs/`?**
   - **Yes** → **Stop and preserve it.** Never overwrite an existing `docs/*` file without explicit user confirmation (`--force` intent via `ask_question`).
   - **No** → Scaffold only the missing template(s) after verifying the target path is contained inside the repo root (reject symlinks and `..` segments).

## Greenfield setup workflow

1. **Inspect existing docs & config (Read Before Cite)**: Check `docs/`, `CONTEXT.md`, `.agents/memory/CODEMAP.md`, and `.agents/harness.json`. If `.agents/harness.json` defines `initCommand`, display it as data and ask before running it (never execute `initCommand` implicitly).
2. **Scaffold missing enterprise docs in `docs/` (non-destructive)**:
   - [resources/prd-template.md](resources/prd-template.md) → `docs/PRD.md` (goals, personas, scope, non-goals, KPIs, UX brief link)
   - [resources/architecture-template.md](resources/architecture-template.md) → `docs/ARCHITECTURE.md` (C4 Mermaid, layer boundaries, forbidden imports, ADR links, resilience, security)
   - [resources/schema-template.md](resources/schema-template.md) → `docs/SCHEMA.md` (Mermaid ERD, PK/FK, composite indexes, tenancy isolation, Expand-Migrate-Contract notes)
   - [resources/openapi-template.yaml](resources/openapi-template.yaml) → `docs/openapi.yaml` (OpenAPI 3.1 starter with auth scheme, cursor pagination, error envelope, `Idempotency-Key`; skip or mark `N/A` for non-API projects)
   Fill placeholders with real project facts or confirm open questions with `ask_question` — do not invent requirements, auth schemes, or SLAs.
3. **Keep agent state separate in `.agents/memory/`**:
   - Store agent index and workflow artifacts exclusively under `.agents/memory/` (`CODEMAP.md`, `discovery/`, `specs/`, `sprint/`, `adr/`, `LESSONS.md`). Never commit agent scratch logs into `docs/`.
4. **Ground codebase & choose next step**:
   ```bash
   node .agents/skills/index-project/scripts/scan-repo.mjs --check-stale
   node .agents/skills/index-project/scripts/scan-repo.mjs --write-codemap
   ```
   Hand off cleanly to `/discover` → `/to-spec` → `/to-tickets` → `/implement` (or directly to `/implement` for a single small slice).

## Brownfield check

1. Run `scan-repo.mjs --check-stale` (exit `0` fresh, `2` missing/stale, `1` invalid path/symlink).
2. Run `scan-repo.mjs --write-codemap` to refresh `.agents/memory/CODEMAP.md` and run `/index-project` if `CONTEXT.md` is missing or drifted from manifests.
3. Adopt missing `docs/` artifacts incrementally only when approved by the user — do not backfill speculative specs.
