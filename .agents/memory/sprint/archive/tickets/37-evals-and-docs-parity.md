# Ticket #37: Zero-Network Mini Eval Suite & Full Docs / Test Parity (`22` Skills)

- **Wave**: `Wave 4` | **Size**: `M` | **Risk Tier**: `Tier 1` | **Quality Tier**: `production`
- **Status**: `done`
- **Blocked by**: `#31, #32, #33, #34, #35, #36` | **Unblocks**: `#38`
- **External blocker**: `None`
- **Spec / DDR**: `.agents/memory/specs/enterprise-harness-v7.md`, `.agents/memory/discovery/enterprise-harness-v7.md`
- **Source Requirements**: `REQ-009`, `NFR-001`, `NFR-005` | **Source Decisions**: `DEC-009` | **Traceability**: `INV-010`, `INV-011`

## 1. Outcome, Scope & Settled Decisions (Verbatim From `/discover`)
- **Demoable Outcome**: A fast (`< 20 s`), zero-network, zero-cost eval suite under `tests/evals/` runs via `npm run eval:smoke` across 5 golden scenarios (greenfield `project-init`, brownfield stale `CODEMAP`, destructive SQL warn vs strict, scope-drift `--check-scope`, and `node-ts` preset + `aac doctor`), excluded from the published npm tarball; and `CONTEXT.md`, `README.md`, `docs/agents/skill-directory.md`, and `tests/aac.test.mjs` accurately reflect v7.0 (`22` skills, `AGENTS.md < 2,500 B`, `CODEMAP.md`, `project-init`, `harness-presets`, `aac doctor`).
- **Settled Decisions Carried Through (DO NOT DROP OR PARAPHRASE)**:
  - `DEC-009`: Zero-network deterministic mini eval suite under `tests/evals/` (`npm run eval:smoke`), excluded from npm tarball (`package.json` `files[]`).
- **In Scope**:
  - Create `tests/evals/run-evals.mjs` (hermetic temp dirs cleaned in `finally`, tests real AAC scripts via `node:test` or structured pass/fail runner exiting `0`/`1`).
  - Add `"eval:smoke": "node tests/evals/run-evals.mjs"` to `package.json` scripts (keep `tests/evals/` excluded from `files[]` — verify with `npm run pack:check`!).
  - Regenerate `.agents/memory/CODEMAP.md` on this repo itself (dogfooding `#29`!) so our own repo proves `aac doctor` healthy.
  - Update `CONTEXT.md`, `README.md` (calm, factual tone — no hype! keep every existing test contract intact), and `docs/agents/skill-directory.md` (`22` skills incl. `project-init`).
  - Confirm `tests/aac.test.mjs` `P1-6` asserts `22` skills and total desc `< 6,000` chars.
- **Out of Scope / Do-Not-Touch**:
  - Do NOT bump version to `7.0.0` yet (owned by `#38`).
  - Do NOT add external LLM API calls or runtime dependencies (`DEC-009`).
  - Do NOT ship `tests/evals/` in `npm pack --dry-run`.

## 2. User Flow & Ordered Execution Steps
- **Happy Path Flow**: Contributor runs `npm test && npm run eval:smoke && npm run pack:check` → all unit/contract tests + 5 golden eval scenarios pass in `< 20 s` → `pack:check` shows `.agents/harness-presets/*` and `.agents/skills/project-init/*` included, `tests/evals/` excluded.
- **Edge & Failure Flows**: Verify every eval temp dir is cleaned up on success and failure (`try/finally`); verify `README.md` preserves calm factual tone and zero broken relative links.
- **Execution Checklist**:
  - [x] Step 1: Create `tests/evals/run-evals.mjs` with 5 hermetic scenarios (`greenfield-init`, `brownfield-codemap-stale`, `sql-warn-vs-strict`, `ticket-scope-drift`, `preset-and-doctor`).
  - [x] Step 2: Add `"eval:smoke"` script to `package.json` (zero deps; verify `tests/evals/` absent from `npm pack --dry-run`).
  - [x] Step 3: Update `CONTEXT.md`, `README.md` (calm factual v7 features + `aac doctor` + `CODEMAP.md` + `project-init`), and `docs/agents/skill-directory.md` (`22` skills).
  - [x] Step 4: Ensure `tests/aac.test.mjs` `P1-6` passes for `22` skills; dogfood `scan-repo.mjs --write-codemap` on this repo; run Verification Command + `audit-diff.mjs` + `/code-review`.

## 3. UI / UX & Anti-Slop Visual Spec
`N/A — no UI`

## 4. Upstream Contracts, Reusable Assets & Exact File Touchpoints
- **Upstream Contracts Consumed**: `#29` (`CODEMAP`), `#30` (`presets`), `#31` (`AGENTS.md`), `#32` (`project-init`), `#33` (sensors), `#34` (`validate-board --check-scope`), `#35` (aligned skills), `#36` (`bin/cli.mjs doctor`).
- **Reusable Codebase Assets (`path:symbol`)**: All scripts under `bin/` and `.agents/`.
- **Config & Structured Logger Seams**: `package.json` `scripts.eval:smoke`.
- **Callers Checked (`rg -n`)**: `README.md` assertions in `tests/aac.test.mjs`, `docs/agents/skill-directory.md`.

### Exact File Touchpoints
| Action | File Path | Symbols / Exports | Responsibility |
| :--- | :--- | :--- | :--- |
| `CREATE` | `tests/evals/run-evals.mjs` | `runEvals` | 5 deterministic zero-network eval scenarios |
| `MODIFY` | `package.json` | `scripts.eval:smoke` | Wire `npm run eval:smoke` |
| `MODIFY` | `CONTEXT.md` | Living index | Document v7.0 modules, `doctor`, `CODEMAP`, `presets`, `22` skills |
| `MODIFY` | `README.md` | User docs | Restrained factual docs for v7.0 features |
| `MODIFY` | `docs/agents/skill-directory.md` | Skill catalog | Add `project-init` (`22` skills) |
| `MODIFY` | `tests/aac.test.mjs` | `P1-6` | Verify `22` skills parity |

## 5. Contracts, Invariants & Error Matrix
- **Public Seam**: `npm run eval:smoke` (`node tests/evals/run-evals.mjs`).
- **Invariants**: `NFR-005` (`< 20 s`, `$0`, 0 network), `NFR-001` (`< 2,500 B` `AGENTS.md`, `< 6,000` desc total), `INV-010`.

| Surface / Field | Type, Bounds & Format | Error Condition (`ERR-###`) | Status / Exit Code & Recovery |
| :--- | :--- | :--- | :--- |
| `npm run eval:smoke` | 5 fixture scenarios | any regression | exit `1` naming failing scenario |
| `npm run pack:check` | tarball contents | `tests/evals/` leaked | remove from `files[]` before passing |

## 6. Do-Not-Invent Guards & Acceptance Criteria
- **Do-Not-Invent**: Do NOT bump package version yet (stays `6.8.0` until `#38`). Do NOT add hype or unverified benchmark numbers to `README.md`.
- **Verification Command**: `npm test && npm run eval:smoke && npm run pack:check`
- [x] `AC-01`: **WHEN** `npm run eval:smoke` runs, **THE** suite **SHALL** pass all 5 zero-network scenarios in `< 20` s and clean up all temp directories (`REQ-009`, `NFR-005`).
- [x] `AC-02`: **WHEN** `npm run pack:check` runs, **THE** tarball **SHALL** include `.agents/skills/project-init/*` and `.agents/harness-presets/*` while excluding `tests/evals/` (`REQ-009`, `DEC-009`).
- [x] `AC-03`: **WHEN** `npm test` runs, **THE** suite **SHALL** confirm `22` skills, valid relative links across `README.md`/`CONTEXT.md`/`skill-directory.md`, and `AGENTS.md < 2,500` B (`REQ-009`, `NFR-001`, `INV-010`).

## 7. Completion Proof & Downstream Contracts
- **Post-Ticket Review**: `APPROVE` (Tier 1 in-session; zero blocking/structural findings) | **Commit SHA**: `uncommitted`
- **Verification Output**: `npm test` (`32/32 pass`, `exit 0`), `npm run eval:smoke` (`5/5 passed in 490ms`, `exit 0`, `0` leaked temp dirs), `npm run pack:check` (`103` files; `project-init` + `harness-presets` included, `tests/evals` excluded), `node bin/cli.mjs doctor --target . --strict --json` (`ok: true, status: "pass"`, `74` md files, `0` broken links), `audit-diff.mjs` (`PASS`, `10` files), `validate-board --check-scope` (`PASS`, `6` files in scope).
- **Downstream Contracts**: Passing `npm test && npm run eval:smoke && npm run pack:check`, updated docs/README/CONTEXT, dogfooded `.agents/memory/CODEMAP.md` (regenerate after `#38` bumps `package.json`).
- [x] Ran `node .agents/skills/to-tickets/scripts/validate-board.mjs .agents/memory/sprint/STATE.json --sync --check-locks`
