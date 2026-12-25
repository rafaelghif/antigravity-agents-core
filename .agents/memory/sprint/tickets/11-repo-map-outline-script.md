# Ticket #11: Zero-Dep On-Demand Polyglot Symbol Outline (`repo-map.mjs`)

- **Size**: `M` | **Risk Tier**: `Tier 1` | **Quality Tier**: `production`
- **Status**: `done`
- **Blocked by**: `None`
- **Spec / DDR**: `.agents/memory/specs/polyglot-token-harness.md`, `.agents/memory/discovery/polyglot-token-harness.md`
- **Source Requirements**: `REQ-003` | **Source Decisions**: `DEC-006` | **Traceability**: `NFR-003`, `ERR-003`

## 1. Outcome & Scope
- **Demoable Outcome**: Running `node .agents/skills/index-project/scripts/repo-map.mjs` produces a deterministic, budget-capped (`<= 6,000` chars default) symbol outline across major languages without adding bytes to `SessionStart` or `AGENTS.md`.
- **Scope**: Add `.agents/skills/index-project/scripts/repo-map.mjs` supporting `--root`, `--scope`, `--budget-chars`, `--json`, and `--help`, plus a brief on-demand mention in `.agents/skills/index-project/SKILL.md`.

## 2. Reusable Codebase Assets & Touchpoints
- **Reuse (`path:symbol`)**: `.agents/bounded-file.cjs:readBounded`, `IGNORE_DIRS` convention from `.agents/skills/index-project/scripts/scan-repo.mjs`.
- **Callers Checked (`rg -n`)**: `.agents/skills/index-project/SKILL.md` (optional step for large codebases).

### Exact File Touchpoints
| Action | File Path | Symbols / Exports | Responsibility |
| :--- | :--- | :--- | :--- |
| `CREATE` | `.agents/skills/index-project/scripts/repo-map.mjs` | CLI `--root/--scope/--budget-chars/--json/--help` | Bounded polyglot symbol outline (optional `ctags` + built-in extractors) |
| `MODIFY` | `.agents/skills/index-project/SKILL.md` | Indexing workflow note | Document optional on-demand `repo-map.mjs` usage |

## 3. Contracts, Invariants & Data, Schema & Error Matrix
- **Invariants & Rules**: `NFR-003` (`< 2,000` ms, output strictly `<= budgetChars`), prune `IGNORE_DIRS`, cap depth `5`, max files `2,000`, reject `--scope` traversal outside `--root`.
- **Public Seam**: `node .agents/skills/index-project/scripts/repo-map.mjs [--root <dir>] [--scope <rel>] [--budget-chars <n>] [--json] [--help]`

| Surface / Field | Type, Bounds & Format | Error Condition (`ERR-003`) | Status / Code & Recovery |
| :--- | :--- | :--- | :--- |
| `--root` / `--scope` | Existing dir; `--scope` inside `--root` | Missing dir or traversal escape | Exit `1`, `FAIL:` on `stderr` |
| `--budget-chars` | Integer `500..50000`, default `6000` | Invalid integer | Exit `1`, `FAIL:` on `stderr` |

## 4. Do-Not-Invent Guards & Acceptance Criteria
- **Do-Not-Invent**: Never wire `repo-map.mjs` into `SessionStart`. Zero native bindings or npm dependencies.
- **Verification Command**: `npm test && npm run pack:check`
- [x] **Given** a temp polyglot repo (`.ts`, `.py`, `.go`, `.rs`, `.dart`, `.java`), **when** `repo-map.mjs --json` runs, **then** exported classes/functions/types appear deterministically sorted (`REQ-003`).
- [x] **Given** `--budget-chars 600` on a multi-file repo, **when** `repo-map.mjs` runs, **then** stdout length `<= 600` chars and completes `< 2,000` ms (`NFR-003`).
- [x] **Given** missing `--root` or `--scope ../escape`, **when** `repo-map.mjs` runs, **then** it exits `1` with `FAIL:` on `stderr` (`ERR-003`).

## 5. Completion Proof & Downstream Delta
- **Post-Ticket Self-Check & Review**: `Tier 1 APPROVE` | **Commit SHA**: `uncommitted`
- **Verification Output**: `npm test && npm run pack:check && audit-diff.mjs -> exit 0 (17/17 pass)`
