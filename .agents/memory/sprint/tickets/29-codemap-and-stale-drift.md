# Ticket #29: Zero-LLM `CODEMAP.md` Generator & Missing/Stale Index Drift Detection

- **Wave**: `Wave 1` | **Size**: `M` | **Risk Tier**: `Tier 1` | **Quality Tier**: `production`
- **Status**: `done`
- **Blocked by**: `None` | **Unblocks**: `#32, #33, #35, #36`
- **External blocker**: `None`
- **Spec / DDR**: `.agents/memory/specs/enterprise-harness-v7.md`, `.agents/memory/discovery/enterprise-harness-v7.md`
- **Source Requirements**: `REQ-001`, `NFR-002`, `NFR-003` | **Source Decisions**: `DEC-001`, `DEC-005` | **Traceability**: `INV-011`, `INV-012`, `SEC-001`, `ERR-001`

## 1. Outcome, Scope & Settled Decisions (Verbatim From `/discover`)
- **Demoable Outcome**: Running `node .agents/skills/index-project/scripts/scan-repo.mjs --write-codemap` atomically writes a bounded (default `<= 18,000` B) `.agents/memory/CODEMAP.md` capturing exported symbols, routes, DB models/tables, env keys, `legacyPaths`, and SHA-256 drift metadata; `--check-stale` exits `0` fresh / `2` missing or stale / `1` invalid; and `session-start.cjs` warns in `< 50` ms when `CONTEXT.md` is **missing**, unindexed, or `CODEMAP.md` hash drifts.
- **Settled Decisions Carried Through (DO NOT DROP OR PARAPHRASE)**:
  - `DEC-001`: Agent index artifacts (`CODEMAP.md`) live in `.agents/memory/`, never `docs/`.
  - `DEC-005`: Zero-LLM, deterministic `CODEMAP.md` & drift hash engine directly inside `scan-repo.mjs` (`--codemap`, `--write-codemap`, `--check-stale`) with `indexedAtCommit`, `manifestHash`, `schemaHash`, `fileCount`, bounded to `codemap.maxBytes` (default `18,000` B). No AST binary, tree-sitter, or vector DB.
- **In Scope**:
  - Extend `scan-repo.mjs` with `--codemap`, `--write-codemap`, `--check-stale` (preserving existing default output and `--json`, `--root`, `--help`).
  - Extract lightweight regex summaries across JS/TS/Dart/Go/Py/Rust for: exported symbols, HTTP/framework routes, DB models/SQL tables/Prisma/Drizzle schemas, env keys read in code (`process.env.*`, `os.Getenv`, `os.environ`, `Platform.environment`, `String.fromEnvironment`), and `legacyPaths` (read optionally from `.agents/harness.json` `codemap.legacyPaths`, defaulting to `[]`).
  - Fix `.agents/session-start.cjs:126-127` to warn when `CONTEXT.md` is **missing**, unindexed placeholder, OR when `.agents/memory/CODEMAP.md` header `manifestHash` mismatches current manifest hash (fast header+manifest check `< 50` ms, no full tree walk).
  - Update `.agents/skills/index-project/SKILL.md` documenting `--write-codemap`, `--check-stale`, and mid-project re-indexing triggers.
- **Out of Scope / Do-Not-Touch**:
  - Do NOT modify `harness-config.cjs` (owned by `#30` — read `.agents/harness.json` `codemap` keys defensively with safe defaults if present).
  - Do NOT modify `post-edit.cjs` or `stop-quality.cjs` (owned by `#33`).
  - Do NOT add third-party npm dependencies.

## 2. User Flow & Ordered Execution Steps
- **Happy Path Flow**: Developer opens a brownfield repo → `SessionStart` flags missing/stale `CONTEXT.md` or `CODEMAP.md` → runs `scan-repo.mjs --write-codemap` → `.agents/memory/CODEMAP.md` written atomically with hash header → `scan-repo.mjs --check-stale` exits `0`.
- **Edge & Failure Flows**: Missing `CONTEXT.md` warns (no longer silent); symlinked source or target escaping `rootDir` is skipped/rejected (`SEC-001`); repos exceeding `maxBytes` truncate lower-priority entries cleanly and emit `<!-- truncated -->`; non-git directory uses `indexedAtCommit: "none"`; `--check-stale` exits `2` with exact remediation command when missing or drifted, exit `1` on invalid `--root`.
- **Execution Checklist**:
  - [x] Step 1: Extend `.agents/skills/index-project/scripts/scan-repo.mjs` with deterministic `computeDriftHashes`, lightweight polyglot extractors (symbols/routes/DB/env/`legacyPaths`), bounded `--codemap` renderer, atomic `--write-codemap`, and `--check-stale`.
  - [x] Step 2: Update `.agents/session-start.cjs` to detect missing `CONTEXT.md`, unindexed placeholder, and fast `CODEMAP.md` `manifestHash` mismatch (`< 50` ms, bounded reads, zero tree walk).
  - [x] Step 3: Update `.agents/skills/index-project/SKILL.md` with mid-project `--check-stale` / `--write-codemap` workflow and `CODEMAP.md` caveats (verify dynamic re-exports via `rg -n`).
  - [x] Step 4: Add public-seam tests in `tests/aac.test.mjs` covering `--write-codemap`, `--check-stale` (`0`/`2`/`1`), `maxBytes` truncation, symlink escape rejection, missing vs unindexed vs stale `SessionStart`, and `< 50` ms probe timing; run Verification Command + `audit-diff.mjs` + `/code-review`.

## 3. UI / UX & Anti-Slop Visual Spec
`N/A — no UI`

## 4. Upstream Contracts, Reusable Assets & Exact File Touchpoints
- **Upstream Contracts Consumed**: `None` (Wave 1).
- **Reusable Codebase Assets (`path:symbol`)**:
  - `.agents/skills/index-project/scripts/scan-repo.mjs` (`walkTree`, `detectManifests`, `IGNORE_DIRS`, `MAX_DEPTH`, `MAX_DIRS_VISITED`)
  - `.agents/session-start.cjs` (`buildSessionStart`, `readHeader`)
- **Config & Structured Logger Seams**: Optional `.agents/harness.json` `codemap.{maxBytes,legacyPaths,excludeGlobs}` (defensive read; default `maxBytes = 18000`); `session-start.cjs` emits JSON `{ injectSteps }`.
- **Callers Checked (`rg -n`)**: `tests/aac.test.mjs`, `.agents/hooks.json`, `.agents/skills/index-project/SKILL.md`.

### Exact File Touchpoints
| Action | File Path | Symbols / Exports | Responsibility |
| :--- | :--- | :--- | :--- |
| `MODIFY` | `.agents/skills/index-project/scripts/scan-repo.mjs` | `--codemap`, `--write-codemap`, `--check-stale` | Zero-LLM bounded `CODEMAP.md` builder & drift checker |
| `MODIFY` | `.agents/session-start.cjs` | `buildSessionStart`, `checkIndexDrift` | `< 50` ms missing/unindexed/stale `CONTEXT.md` & `CODEMAP.md` notice |
| `MODIFY` | `.agents/skills/index-project/SKILL.md` | Workflow instructions | Document `--write-codemap` / `--check-stale` |
| `MODIFY` | `tests/aac.test.mjs` | `v7 codemap/drift` test | Contract, boundary, symlink, and timing assertions |

## 5. Contracts, Invariants & Error Matrix
- **Public Seam**: `node .agents/skills/index-project/scripts/scan-repo.mjs [--root <dir>] [--json] [--codemap] [--write-codemap] [--check-stale]` and `session-start.cjs` `buildSessionStart(event)`.
- **Invariants**: `INV-011` (writes only `.agents/memory/CODEMAP.md`), `INV-012` (header keys + `<= codemap.maxBytes` + exit codes `0`/`2`/`1`), `NFR-002` (`< 3,000` ms), `NFR-003` (`< 50` ms).

| Surface / Field | Type, Bounds & Format | Error Condition (`ERR-###`) | Status / Exit Code & Recovery |
| :--- | :--- | :--- | :--- |
| `--root <dir>` | existing directory path | missing/unreadable | exit `1` (`FAIL: Root directory not found`) |
| `--check-stale` | flag | `CODEMAP.md` missing or hash mismatch | exit `2` + exact `--write-codemap` remediation hint |
| `CODEMAP.md` write path | `.agents/memory/CODEMAP.md` inside `rootDir` | symlink or root escape | reject with exit `1` (`SEC-001`) |
| `codemap.maxBytes` | integer `4096..65536` (default `18000`) | output larger than cap | truncate cleanly + append `<!-- truncated -->` |

## 6. Do-Not-Invent Guards & Acceptance Criteria
- **Do-Not-Invent**: Do NOT add runtime npm deps, external parsers, or edit `CONTEXT.md` automatically inside `--write-codemap`. Do NOT modify `harness-config.cjs` or `post-edit.cjs`.
- **Verification Command**: `npm test`
- [x] `AC-01`: **WHEN** `scan-repo.mjs --write-codemap` runs on a fixture repo, **THE** script **SHALL** atomically write `.agents/memory/CODEMAP.md` containing `indexedAtCommit`, `manifestHash`, `schemaHash`, `fileCount`, exports/routes/DB/env sections, and byte length `<= codemap.maxBytes` (`REQ-001`, `DEC-005`, `INV-012`).
- [x] `AC-02`: **WHEN** a manifest or schema file changes after `--write-codemap`, **THE** `scan-repo.mjs --check-stale` command **SHALL** exit `2` with the `--write-codemap` remediation command, and exit `0` immediately after regenerating (`REQ-001`, `ERR-001`).
- [x] `AC-03` (**Edge / Security**): **IF** `CONTEXT.md` is missing, contains template placeholders, or `CODEMAP.md` `manifestHash` mismatches, **THE** `session-start.cjs` hook **SHALL** emit a non-empty `[AAC SessionStart]` warning within `50` ms, while skipping symlink escapes in `scan-repo.mjs` (`REQ-001`, `NFR-003`, `SEC-001`).

## 7. Completion Proof & Downstream Contracts
- **Post-Ticket Review**: `Tier 1 APPROVE` | **Commit SHA**: `pending (uncommitted)`
- **Verification Output**: `npm test && npm run pack:check && audit-diff.mjs` -> `exit 0` (`26/26 pass`, `98` tarball files, zero violations)
- **Downstream Contracts**: `scan-repo.mjs --codemap / --write-codemap / --check-stale` (exit `0`/`2`/`1`), `.agents/memory/CODEMAP.md` header (`aac-codemap` + `aac-manifests`), and `session-start.cjs` `checkIndexDrift` / `computeManifestHash`.
- [x] Ran `node .agents/skills/to-tickets/scripts/validate-board.mjs .agents/memory/sprint/STATE.json --sync --check-locks`
