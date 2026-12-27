# Ticket #36: Add `aac doctor` Health & Doc-Gardening CLI Command

- **Wave**: `Wave 3` | **Size**: `M` | **Risk Tier**: `Tier 2` | **Quality Tier**: `production`
- **Status**: `done`
- **Blocked by**: `#29, #30` | **Unblocks**: `#37`
- **External blocker**: `None`
- **Spec / DDR**: `.agents/memory/specs/enterprise-harness-v7.md`, `.agents/memory/discovery/enterprise-harness-v7.md`
- **Source Requirements**: `REQ-008` | **Source Decisions**: `DEC-008` | **Traceability**: `INV-014`, `SEC-001`, `SEC-002`, `ERR-004`

## 1. Outcome, Scope & Settled Decisions (Verbatim From `/discover`)
- **Demoable Outcome**: Running `npx @rafaelghif/aac-core doctor [--target <dir>] [--strict] [--json] [--run-init]` performs a fast, read-only doc-gardening and harness health audit checking: (1) `.aac-manifest.json` SHA-256 integrity, (2) `CONTEXT.md` presence/placeholder, (3) `CODEMAP.md` freshness via `scan-repo.mjs --check-stale`, (4) `.agents/harness.json` v1/v2 validity, (5) broken relative markdown links in `docs/` & `.agents/memory/`, and (6) `initCommand` presence — executing `initCommand` **ONLY** when `--run-init` is explicitly passed.
- **Settled Decisions Carried Through (DO NOT DROP OR PARAPHRASE)**:
  - `DEC-008`: Implement `aac doctor [--target <dir>] [--strict] [--json] [--run-init]` directly in `bin/cli.mjs` (zero separate binary), never executing `initCommand` implicitly.
- **In Scope**:
  - Add `runDoctor()` and `doctor` command dispatch + usage text in `bin/cli.mjs` (keeping single canonical write path `INV-001`, zero runtime deps).
  - Read-only path-contained checks with structured JSON output (`{ ok, status, targetDir, checks: [{ id, status: "pass"|"warn"|"fail", message, remediation? }] }`).
  - Optional `--run-init` executes `harnessConfig.initCommand.command` via `spawnSync` (argv array, `shell: false`, bounded `timeoutMs`, redacted output) ONLY when explicitly passed.
  - Exit codes: `0` when all pass (or warnings only without `--strict`), `1` on any `fail` or on any `warn` when `--strict` is set.
- **Out of Scope / Do-Not-Touch**:
  - Do NOT modify existing `init`/`upgrade`/`uninstall` merge or backup semantics (`INV-001`, `INV-002`).
  - Do NOT execute `initCommand` automatically without `--run-init` (`INV-014`).
  - Do NOT follow symlinks escaping `targetDir` when scanning markdown links (`SEC-001`).

## 2. User Flow & Ordered Execution Steps
- **Happy Path Flow**: Team runs `node bin/cli.mjs doctor --target .` → sees concise pass/warn/fail table with remediation commands. In CI, team runs `node bin/cli.mjs doctor --strict --json` → deterministic JSON report exiting `1` if any index drift, broken link, or invalid config exists.
- **Edge & Failure Flows**: Missing `targetDir` exits `1`; malformed `.aac-manifest.json` or `harness.json` reports `fail` with remediation hint (never crashes with raw stack trace); symlinked markdown links escaping `targetDir` report `fail` (`SEC-001`); `initCommand` configured WITHOUT `--run-init` reports `pass`/`info` ("configured; pass --run-init to execute") and NEVER spawns a process!
- **Execution Checklist**:
  - [x] Step 1: Add `doctor` flag parsing (`--strict`, `--json`, `--run-init`), `runDoctor()`, and help text to `bin/cli.mjs`.
  - [x] Step 2: Implement bounded, symlink-safe checks: manifest integrity, `CONTEXT.md` presence/unindexed, `CODEMAP.md` drift (calling `scan-repo.mjs --check-stale` with `shell: false`), `harness.json` validation (via `harness-config.cjs`), broken relative markdown links in `docs/` & `.agents/memory/`, and `initCommand` status / explicit `--run-init`.
  - [x] Step 3: Add `v7 aac doctor` tests in `tests/aac.test.mjs` covering clean repo, missing/stale index (exit `0` warn vs exit `1` `--strict`), broken link, malformed `harness.json`, `--json` schema, symlink escape rejection, and proving `initCommand` NEVER runs without `--run-init` (and runs with `--run-init`).
  - [x] Step 4: Run Verification Command, `audit-diff.mjs`, and `/code-review`.

## 3. UI / UX & Anti-Slop Visual Spec
`N/A — no UI`

## 4. Upstream Contracts, Reusable Assets & Exact File Touchpoints
- **Upstream Contracts Consumed**: `#29` (`scan-repo.mjs --check-stale` exit `0`/`2`/`1`), `#30` (`harness-config.cjs` `loadHarnessConfig`, `initCommand`).
- **Reusable Codebase Assets (`path:symbol`)**: `bin/cli.mjs` (`resolveManagedPath`, `cmd`, `usage`), `.agents/harness-config.cjs` (`loadHarnessConfig`), `.agents/skills/index-project/scripts/scan-repo.mjs`.
- **Config & Structured Logger Seams**: CLI `stdout` (human or `--json`) / `stderr`.
- **Callers Checked (`rg -n`)**: `bin/cli.mjs`, `tests/aac.test.mjs`.

### Exact File Touchpoints
| Action | File Path | Symbols / Exports | Responsibility |
| :--- | :--- | :--- | :--- |
| `MODIFY` | `bin/cli.mjs` | `runDoctor`, `doctor` CLI command | Doc-gardening, manifest, drift, config & optional `--run-init` |
| `MODIFY` | `tests/aac.test.mjs` | `v7 aac doctor` test | Clean/warn/strict/JSON/security/`--run-init` tests |

## 5. Contracts, Invariants & Error Matrix
- **Public Seam**: `node bin/cli.mjs doctor [--target <dir>] [--strict] [--json] [--run-init]`.
- **Invariants**: `INV-001` (lives in `bin/cli.mjs`), `INV-014` (never executes `initCommand` without `--run-init`), `SEC-001` (path containment), `SEC-002` (argv array, `shell: false`).

| Surface / Field | Type, Bounds & Format | Error Condition (`ERR-###`) | Status / Exit Code & Recovery |
| :--- | :--- | :--- | :--- |
| `--target <dir>` | existing dir | missing/invalid | exit `1` |
| `warn` finding | missing/stale `CONTEXT.md` or `CODEMAP.md` | default vs `--strict` | exit `0` default; exit `1` `--strict` (`ERR-004`) |
| `fail` finding | corrupt `harness.json` / broken link / manifest mismatch | always | exit `1` + remediation hint (`ERR-004`) |
| `initCommand` | argv array | without `--run-init` | NEVER executed (`INV-014`) |

## 6. Do-Not-Invent Guards & Acceptance Criteria
- **Do-Not-Invent**: Do NOT pass `shell: true` anywhere in `runDoctor`. Do NOT mutate user files during `doctor`.
- **Verification Command**: `npm test`
- [x] `AC-01`: **WHEN** `bin/cli.mjs doctor --json` runs on healthy vs stale/broken fixture repos, **THE** command **SHALL** emit valid JSON reporting manifest, `CONTEXT.md`, `CODEMAP.md`, `harness.json`, markdown links, and `initCommand` status with concrete remediation hints (`REQ-008`, `ERR-004`).
- [x] `AC-02`: **WHEN** a repo has warnings only, **THE** `doctor` command **SHALL** exit `0` by default and exit `1` with `--strict` (`REQ-008`, `INV-013`).
- [x] `AC-03` (**Security**): **IF** `harness.json` defines an `initCommand` that writes a sentinel file, **THE** `doctor` command **SHALL NOT** create the sentinel without `--run-init`, and **SHALL** execute safely via argv array (`shell: false`) when `--run-init` is explicitly passed (`INV-014`, `SEC-002`).

## 7. Completion Proof & Downstream Contracts
- **Post-Ticket Review**: `APPROVE WITH NITS` (Tier 2; 🟢 unclosed code-fence regex heuristic in `checkDoctorMarkdownLinks`, document manifest-mismatch vs `.aac-new` nuance in `#38`) | **Commit SHA**: `uncommitted`
- **Verification Output**: `task-1112` (`exit 0`): `npm test` `31/31 pass, 0 fail, 0 skipped`; `npm run pack:check` (`103` files); `audit-diff.mjs` PASS (12 files); live `node bin/cli.mjs doctor --target . --json` (`ok: true, status: "warn"`, `73` md files scanned, `0` broken links).
- **Downstream Contracts**: `bin/cli.mjs doctor [--target <dir>] [--strict] [--json] [--run-init]` (`{ ok, status, targetDir, checks[] }`, 6 symlink-safe checks, `shell: false`, explicit `--run-init` only, `<REDACTED>` output).
- [x] Ran `node .agents/skills/to-tickets/scripts/validate-board.mjs .agents/memory/sprint/STATE.json --sync --check-locks`
