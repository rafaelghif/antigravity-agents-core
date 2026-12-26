---
name: index-project
description: Indexes repo into CONTEXT.md with verified library versions, commands, config/logging seams, and shared code.
---

# Index Project (Codebase Reconnaissance)

Populate `CONTEXT.md` strictly with verified file paths, exact installed library versions, exported symbols, config/logging seams, and manifest commands so downstream work never hallucinates imports, versions, or helpers.

## Decision tree

1. **Does `CONTEXT.md` already have verified, non-template entries matching current manifests (`package.json`, `pubspec.yaml`, `go.mod`, `Cargo.toml`, `pyproject.toml`)?**
   - **Yes (no structural or dependency drift)** → Read `CONTEXT.md` and spot-check only the directories relevant to the current task. **Stop.**
   - **No (template placeholders, stale paths, or new dependencies/workspaces)** → Run the indexing workflow below.
2. **Does the repo have `> 100` source files?**
   - **Yes** → Run `scan-repo.mjs` first, then delegate broad symbol mapping to `codebase-investigator` (`flash`), and verify key files with `read_file`.
   - **No** → Run `scan-repo.mjs` and read key manifests/primitives directly.

## Indexing workflow

1. **Run the Scanner**:
   ```bash
   node .agents/skills/index-project/scripts/scan-repo.mjs
   ```
   *(Pass `--help` only if inspecting flags like `--root` or `--json`. Use `rg -n` and `read_file` directly for targeted symbol lookup.)*
2. **Verify Manifests, Installed Versions, Config & Logging**: Read detected manifests (record exact framework/library versions), startup config loader, and structured logger helper.
3. **Inspect Shared UI & Utilities (or mark `N/A`)**: Record exact file paths, exports, and key props/variants from shared UI, theme/token (`oklch`/CSS vars/Tailwind/Flutter `ColorScheme`), icon, typography, API client, schema, and helper folders; capture existing **Design Brief** facts in `CONTEXT.md` §4 (or mark unset for `/ui-ux-design` to settle).
4. **Write `CONTEXT.md` (and Hub+Spoke Domain Files if Monorepo)**:
   - Follow [resources/context-template.md](resources/context-template.md) structure; populate Sections 1–5 with observed facts only and preserve domain invariants in Sections 6–7.
   - Keep `docs/` 100% exclusive to application/system documentation. When `scan-repo.mjs` reports `layoutMode: hub-and-spoke` (`> 1` workspace or `> 100` files), keep `CONTEXT.md` concise as the Hub linking `.agents/memory/domains/<domain>.md`. Single-package repos stay `single-context`.
   - Verify every cited path exists on disk and stop.
