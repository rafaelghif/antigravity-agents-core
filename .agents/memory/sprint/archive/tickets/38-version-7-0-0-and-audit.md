# Ticket #38: Atomic Lockstep Bump `6.8.0 → 7.0.0`, `CHANGELOG.md` Migration Guide & Tier 2 Audit

- **Wave**: `Wave 5` | **Size**: `S` | **Risk Tier**: `Tier 2` | **Quality Tier**: `production`
- **Status**: `done`
- **Blocked by**: `#37` | **Unblocks**: `None`
- **External blocker**: `None`
- **Spec / DDR**: `.agents/memory/specs/enterprise-harness-v7.md`, `.agents/memory/discovery/enterprise-harness-v7.md`
- **Source Requirements**: `REQ-010` | **Source Decisions**: `DEC-003`, `DEC-010` | **Traceability**: `INV-005`, `ERR-002`

## 1. Outcome, Scope & Settled Decisions (Verbatim From `/discover`)
- **Demoable Outcome**: Every version anchor across `@rafaelghif/aac-core` moves atomically from `6.8.0` to **`7.0.0`**, `CHANGELOG.md` documents v7.0 highlights plus backward-compatible migration steps (`v1→v2` `harness.json`, `CODEMAP.md`, `aac doctor`), Tier 2 final review passes, and sprint `boardStatus` flips to `DONE` — with **zero unrequested git commit, tag, or push**.
- **Settled Decisions Carried Through (DO NOT DROP OR PARAPHRASE)**:
  - `DEC-010`: Lockstep major bump `6.8.0 → 7.0.0` in `#38` with `CHANGELOG.md` migration guide; zero unrequested commit/tag/push.
- **In Scope**:
  - Atomic lockstep bump `6.8.0 → 7.0.0` in: `package.json`, `bin/cli.mjs` (`VERSION`), `install.sh` (`AAC_REF`), `install.ps1` (`$ref`), `README.md` (badge, URLs, pinned `@7.0.0`), `CONTEXT.md`, `CHANGELOG.md` (v7.0.0 section + migration guide), `SECURITY.md` (version ref only — keep unrelated lines untouched unless authorized).
  - Run `node bin/cli.mjs doctor --strict`, `node .agents/skills/implement/scripts/audit-diff.mjs`, and `npm test && npm run eval:smoke && npm run pack:check`.
  - Complete Tier 2 `/code-review` across full v7.0 delta.
  - Flip `#38` `done` and `boardStatus: "DONE"` via `validate-board.mjs --sync --check-locks`, update `PROGRESS.md` & `HANDOFF.md`.
- **Out of Scope / Do-Not-Touch**:
  - Do NOT commit, tag, push, or publish to npm/GPR unless the user explicitly authorizes it in that session.
  - Do NOT weaken any test or lock entry in `STATE.json`.

## 2. User Flow & Ordered Execution Steps
- **Happy Path Flow**: Bump all lockstep files to `7.0.0` → write concise `CHANGELOG.md` `7.0.0` entry & migration guide → run full verification (`npm test && npm run eval:smoke && npm run pack:check`), `aac doctor --strict`, and `audit-diff.mjs` → Tier 2 `/code-review` → mark `#38` `done` and `boardStatus: "DONE"`.
- **Edge & Failure Flows**: If any `6.8.0` stale reference remains outside historical changelog notes, `tests/aac.test.mjs` lockstep check (`INV-005`) fails and must be fixed immediately.
- **Execution Checklist**:
  - [x] Step 1: Search all `6\.8\.0` references via `rg -n "6\.8\.0"` (excluding historical changelog entries & archived sprint files) and update atomically to `7.0.0`.
  - [x] Step 2: Add `## [7.0.0] - 2026-12-26` section to `CHANGELOG.md` with Added/Changed/Migration Notes (zero hype, factual).
  - [x] Step 3: Run `npm test && npm run eval:smoke && npm run pack:check`, `node bin/cli.mjs doctor --target . --strict`, and `node .agents/skills/implement/scripts/audit-diff.mjs`.
  - [x] Step 4: Perform Tier 2 `/code-review`, populate `#38` §7 + `STATE.json`, run `validate-board.mjs --sync --check-locks`, update `PROGRESS.md`/`HANDOFF.md`, and stop without committing/pushing.

## 3. UI / UX & Anti-Slop Visual Spec
`N/A — no UI`

## 4. Upstream Contracts, Reusable Assets & Exact File Touchpoints
- **Upstream Contracts Consumed**: `#37` (passing tests, evals, pack check, updated docs, dogfooded `CODEMAP.md`).
- **Reusable Codebase Assets (`path:symbol`)**: `tests/aac.test.mjs` (`INV-005` version lockstep check), `bin/cli.mjs doctor`, `.agents/skills/implement/scripts/audit-diff.mjs`.
- **Config & Structured Logger Seams**: `N/A — release lockstep`.
- **Callers Checked (`rg -n`)**: Verified via `rg -n "6\.8\.0"`.

### Exact File Touchpoints
| Action | File Path | Symbols / Exports | Responsibility |
| :--- | :--- | :--- | :--- |
| `MODIFY` | `package.json` | `version` | `7.0.0` |
| `MODIFY` | `bin/cli.mjs` | `VERSION` | `7.0.0` |
| `MODIFY` | `install.sh` | `AAC_REF` | `v7.0.0` |
| `MODIFY` | `install.ps1` | `$ref` | `v7.0.0` |
| `MODIFY` | `README.md` | Badge/URLs/pins | `7.0.0` |
| `MODIFY` | `CONTEXT.md` | Header/ref | `7.0.0` |
| `MODIFY` | `CHANGELOG.md` | `[7.0.0]` | Release & migration notes |
| `MODIFY` | `SECURITY.md` | Version reference | `7.0.0` |

## 5. Contracts, Invariants & Error Matrix
- **Public Seam**: Version lockstep across release manifests, installers, and docs.
- **Invariants**: `INV-005` (all anchors at `7.0.0`), zero runtime deps.

| Surface / Field | Type, Bounds & Format | Error Condition (`ERR-###`) | Status / Exit Code & Recovery |
| :--- | :--- | :--- | :--- |
| Version anchors | exact `7.0.0` | stale `6.8.0` mismatch | `tests/aac.test.mjs` fails (`ERR-002`) |

## 6. Do-Not-Invent Guards & Acceptance Criteria
- **Do-Not-Invent**: Do NOT commit, tag, push, or publish without explicit user authorization. Do NOT modify archived sprint files or historical changelog sections.
- **Verification Command**: `npm test && npm run eval:smoke && npm run pack:check`
- [x] `AC-01`: **WHEN** all lockstep release files are inspected and `npm test && npm run eval:smoke && npm run pack:check` runs, **THE** suite **SHALL** exit `0` with every active version reference at `7.0.0` (`REQ-010`, `INV-005`).
- [x] `AC-02`: **WHEN** `node bin/cli.mjs doctor --target . --strict` and `audit-diff.mjs` run, **THE** checks **SHALL** exit `0` with zero secret, stub, or test-tamper violations and `CHANGELOG.md` documenting `v1→v2` migration notes (`REQ-010`, `DEC-010`).

## 7. Completion Proof & Downstream Contracts
- **Post-Ticket Review**: `APPROVE WITH NITS` (Tier 2 in-session across full v7.0 delta; zero blocking/structural findings) | **Commit SHA**: `uncommitted`
- **Verification Output**: `rg 6.8.0` → `NONE_FOUND`, `node bin/cli.mjs --version` → `7.0.0`, `task-1237` (`exit 0`): `npm test` `32/32 pass, 0 fail, 0 skipped`, `npm run eval:smoke` `5/5 passed in 493ms`, `npm run pack:check` `103` files (`rafaelghif-aac-core-7.0.0.tgz`), `doctor --target . --strict --json` (`ok: true, status: "pass"`, 6/6 checks, `74` md files, `0` broken links), `audit-diff.mjs` (`PASS`, `17` files).
- **Downstream Contracts**: `None` (terminal release-prep ticket; commit/tag/publish only on explicit user authorization).
- [x] Ran `node .agents/skills/to-tickets/scripts/validate-board.mjs .agents/memory/sprint/STATE.json --sync --check-locks`
