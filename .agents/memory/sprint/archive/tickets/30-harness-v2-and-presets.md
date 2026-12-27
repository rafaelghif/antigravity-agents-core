# Ticket #30: `harness.json` v2 Backward-Compatible Schema & 6 Enterprise Stack Presets

- **Wave**: `Wave 1` | **Size**: `M` | **Risk Tier**: `Tier 2` | **Quality Tier**: `production`
- **Status**: `done`
- **Blocked by**: `None` | **Unblocks**: `#33, #34, #36`
- **External blocker**: `None`
- **Spec / DDR**: `.agents/memory/specs/enterprise-harness-v7.md`, `.agents/memory/discovery/enterprise-harness-v7.md`
- **Source Requirements**: `REQ-002` | **Source Decisions**: `DEC-002`, `DEC-006` | **Traceability**: `INV-013`, `INV-014`, `SEC-002`, `ERR-002`

## 1. Outcome, Scope & Settled Decisions (Verbatim From `/discover`)
- **Demoable Outcome**: `.agents/harness-config.cjs` validates both `version: 1` (backward-compatible) and `version: 2` `.agents/harness.json` fail-closed (with normalized default `warn` enforcement, prototype-key rejection, argv-array command checks, and remediation error messages); 6 ready-to-use presets live in `.agents/harness-presets/`; and `bin/cli.mjs` manages `.agents/harness-presets/` under SHA-256 manifest lifecycle.
- **Settled Decisions Carried Through (DO NOT DROP OR PARAPHRASE)**:
  - `DEC-002`: Default enforcement for `staleIndex`, `scopeDrift`, `sqlGuard`, `prodConsole`, and `localhostUrl` is `"warn"`; valid values are `"warn" | "strict" | "off"`.
  - `DEC-006`: Backward-compatible `harness.json` accepting `version: 1 | 2` with optional `enforcement`, `codemap`, `sqlGuard`, `ticketScope`, and `initCommand` sections + 6 enterprise stack presets under `.agents/harness-presets/` (`node-ts.json`, `flutter.json`, `go.json`, `python-fastapi.json`, `rust.json`, `jvm.json`).
  - `ASM-002`: Add `.agents/harness-presets/` to `bin/cli.mjs` `MANAGED_PREFIXES` and install/upgrade/uninstall loop.
- **In Scope**:
  - Extend `.agents/harness-config.cjs` (`ALLOWED_TOP_KEYS`, `defaultHarnessConfig`, `validateHarnessConfig`).
  - Expand `.agents/harness.example.json` to showcase `version: 2` cleanly.
  - Create 6 presets in `.agents/harness-presets/`: `node-ts.json`, `flutter.json`, `go.json`, `python-fastapi.json`, `rust.json`, `jvm.json` (each strictly valid under `validateHarnessConfig`).
  - Add `.agents/harness-presets/` to `bin/cli.mjs` `MANAGED_PREFIXES` (`bin/cli.mjs:60`) and copy loop (`bin/cli.mjs:186`).
- **Out of Scope / Do-Not-Touch**:
  - Do NOT modify `policy-rules.cjs`, `post-edit.cjs`, or `stop-quality.cjs` (owned by `#33`).
  - Do NOT implement `aac doctor` yet (owned by `#36`).
  - Do NOT modify `.agents/harness.json` in this repo unless required (keep existing repo config valid under `version: 1`).

## 2. User Flow & Ordered Execution Steps
- **Happy Path Flow**: Existing consumer with `version: 1` `harness.json` upgrades cleanly with zero errors → new enterprise team copies a preset from `.agents/harness-presets/node-ts.json` into `.agents/harness.json` and flips desired enforcement flags to `"strict"`.
- **Edge & Failure Flows**: Unknown keys, invalid mode strings, `maxBytes` out of `4096..65536`, `maxTouchpoints` out of `1..32`, `timeoutMs` out of `1000..60000`, shell strings in `initCommand`, Windows shell metacharacters, or `__proto__`/`constructor`/`prototype` throw descriptive fail-closed errors containing remediation hints (`ERR-002`).
- **Execution Checklist**:
  - [x] Step 1: Extend `.agents/harness-config.cjs` for `version: 1 | 2` with `enforcement`, `codemap`, `sqlGuard`, `ticketScope`, and `initCommand` (preserving all existing defaults and exports).
  - [x] Step 2: Update `.agents/harness.example.json` to `version: 2` and author all 6 valid stack presets under `.agents/harness-presets/`.
  - [x] Step 3: Add `.agents/harness-presets/` to `bin/cli.mjs` `MANAGED_PREFIXES` and `['rules', 'skills', 'agents', 'sidecars', 'harness-presets']` copy loop.
  - [x] Step 4: Add `v7 harness v2 & presets` tests in `tests/aac.test.mjs` covering v1 compat, v2 normalization, all 6 presets, prototype pollution, metacharacters, and CLI install/upgrade/uninstall of presets; run Verification Command + `audit-diff.mjs` + `/code-review`.

## 3. UI / UX & Anti-Slop Visual Spec
`N/A — no UI`

## 4. Upstream Contracts, Reusable Assets & Exact File Touchpoints
- **Upstream Contracts Consumed**: `None` (Wave 1).
- **Reusable Codebase Assets (`path:symbol`)**:
  - `.agents/harness-config.cjs` (`validateCommandArray`, `assertNoForbiddenKeys`, `normalizeRelPath`, `defaultHarnessConfig`, `validateHarnessConfig`, `loadHarnessConfig`)
  - `bin/cli.mjs` (`MANAGED_PREFIXES`, `runInstallOrUpgrade`)
- **Config & Structured Logger Seams**: `.agents/harness.json` (`<= 64 KB`).
- **Callers Checked (`rg -n`)**: `.agents/policy-rules.cjs`, `.agents/post-edit.cjs`, `.agents/stop-quality.cjs`, `tests/aac.test.mjs`.

### Exact File Touchpoints
| Action | File Path | Symbols / Exports | Responsibility |
| :--- | :--- | :--- | :--- |
| `MODIFY` | `.agents/harness-config.cjs` | `defaultHarnessConfig`, `validateHarnessConfig`, `loadHarnessConfig` | Backward-compatible v1/v2 config schema validator |
| `MODIFY` | `.agents/harness.example.json` | v2 template | Example enterprise v2 config |
| `CREATE` | `.agents/harness-presets/node-ts.json` | preset config | Node/TS enterprise gates, arch hint & defaults |
| `CREATE` | `.agents/harness-presets/flutter.json` | preset config | Flutter/Dart enterprise gates & defaults |
| `CREATE` | `.agents/harness-presets/go.json` | preset config | Go enterprise gates & defaults |
| `CREATE` | `.agents/harness-presets/python-fastapi.json` | preset config | Python/FastAPI enterprise gates & defaults |
| `CREATE` | `.agents/harness-presets/rust.json` | preset config | Rust enterprise gates & defaults |
| `CREATE` | `.agents/harness-presets/jvm.json` | preset config | JVM/Gradle/Maven enterprise gates & defaults |
| `MODIFY` | `bin/cli.mjs` | `MANAGED_PREFIXES`, `runInstallOrUpgrade` | Manage `.agents/harness-presets/` lifecycle |
| `MODIFY` | `tests/aac.test.mjs` | `v7 harness v2 & presets` | Unit & security corpus tests |

## 5. Contracts, Invariants & Error Matrix
- **Public Seam**: `require('./.agents/harness-config.cjs').validateHarnessConfig(raw)` and `.loadHarnessConfig(rootDir)`.
- **Invariants**: `INV-013` (v1 & v2 accepted; defaults `"warn"`), `INV-014` (argv arrays only; no prototype keys; no shell metacharacters).

| Surface / Field | Type, Bounds & Format | Error Condition (`ERR-###`) | Status / Exit Code & Recovery |
| :--- | :--- | :--- | :--- |
| `version` | `1 \| 2` | other value | throw `Invalid harness.json: version must be 1 or 2.` |
| `enforcement.*` | `"warn" \| "strict" \| "off"` | unknown mode/key | throw with allowed values |
| `codemap.maxBytes` | int `4096..65536` (def `18000`) | out of range / non-int | throw with valid range |
| `ticketScope.maxTouchpoints` | int `1..32` (def `8`) | out of range / non-int | throw with valid range |
| `initCommand` | `{ command: string[1..16], timeoutMs?: 1000..60000 }` | string / metachar / `__proto__` | throw fail-closed (`SEC-002`) |

## 6. Do-Not-Invent Guards & Acceptance Criteria
- **Do-Not-Invent**: Do NOT weaken `FORBIDDEN_KEYS`, `MAX_CONFIG_BYTES` (`64 KB`), or Windows shell metacharacter checks. Do NOT invent unverified third-party CLI tool names as required `arch[]` defaults (use standard language toolchains or keep `arch: []` with commented guidance outside JSON — valid strict JSON only!).
- **Verification Command**: `npm test`
- [x] `AC-01`: **WHEN** `validateHarnessConfig` parses an existing `version: 1` config, **THE** validator **SHALL** succeed and populate normalized defaults (`enforcement` all `"warn"`, `codemap.maxBytes: 18000`, `sqlGuard.allowDestructive: false`, `ticketScope.maxTouchpoints: 8`, `initCommand: null`) (`REQ-002`, `INV-013`).
- [x] `AC-02`: **WHEN** every JSON file in `.agents/harness-presets/` is passed through `validateHarnessConfig`, **THE** validator **SHALL** accept all 6 presets (`node-ts`, `flutter`, `go`, `python-fastapi`, `rust`, `jvm`) and `bin/cli.mjs` `init`/`upgrade`/`uninstall` **SHALL** manage `.agents/harness-presets/` (`REQ-002`).
- [x] `AC-03` (**Security / Failure**): **IF** `harness.json` contains `__proto__`, an unknown key, invalid `enforcement` value, or non-array `initCommand`, **THE** validator **SHALL** throw a fail-closed error explaining the valid contract (`SEC-002`, `INV-014`, `ERR-002`).

## 7. Completion Proof & Downstream Contracts
- **Post-Ticket Review**: `Tier 2 APPROVE` | **Commit SHA**: `pending (uncommitted)`
- **Verification Output**: `npm test && npm run pack:check && audit-diff.mjs` -> `exit 0` (`26/26 pass`, `98` tarball files incl. 6 presets, zero violations)
- **Downstream Contracts**: Normalized `harnessConfig` object (`enforcement`, `codemap`, `sqlGuard`, `ticketScope`, `initCommand`) exported by `.agents/harness-config.cjs`; `.agents/harness-presets/*.json`; `bin/cli.mjs` manages `.agents/harness-presets/`.
- [x] Ran `node .agents/skills/to-tickets/scripts/validate-board.mjs .agents/memory/sprint/STATE.json --sync --check-locks`
