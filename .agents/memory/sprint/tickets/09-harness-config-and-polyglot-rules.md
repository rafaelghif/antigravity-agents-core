# Ticket #09: Optional `.agents/harness.json` Loader & Polyglot Policy Rules

- **Size**: `M` | **Risk Tier**: `Tier 2` | **Quality Tier**: `production`
- **Status**: `done`
- **Blocked by**: `None`
- **Spec / DDR**: `.agents/memory/specs/polyglot-token-harness.md`, `.agents/memory/discovery/polyglot-token-harness.md`
- **Source Requirements**: `REQ-001` | **Source Decisions**: `DEC-003`, `DEC-005` | **Traceability**: `INV-004`, `SEC-002`, `SEC-003`, `ERR-001`

## 1. Outcome & Scope
- **Demoable Outcome**: Projects can optionally configure `.agents/harness.json` (validated fail-closed) and benefit from expanded polyglot secret/mock/tamper rules without hardcoded AAC-specific exemptions inside shipped `policy-rules.cjs`.
- **Scope**: Add `.agents/harness-config.cjs`, create AAC repo-local `.agents/harness.json` (`exemptFiles: ["tests/aac.test.mjs"]`), expand `.agents/policy-rules.cjs` (`secretRules`, `disallowedPatternRe`, `tamperingRe`, `isExemptFile`), and wire config exemptions into `evaluateWriteGuard` and `audit-diff.mjs`.

## 2. Reusable Codebase Assets & Touchpoints
- **Reuse (`path:symbol`)**: `.agents/bounded-file.cjs:readBounded`, `.agents/policy-rules.cjs:secretRules,evaluateWriteGuard,redactText`
- **Config & Structured Logger Seams**: Optional `.agents/harness.json` (`<= 64 KB`, `version: 1`).
- **Callers Checked (`rg -n`)**: `.agents/hooks.json` (`production-no-mock-guard`), `.agents/stop-quality.cjs`, `.agents/skills/implement/scripts/audit-diff.mjs`.

### Exact File Touchpoints
| Action | File Path | Symbols / Exports | Responsibility |
| :--- | :--- | :--- | :--- |
| `CREATE` | `.agents/harness-config.cjs` | `loadHarnessConfig`, `isExemptFromConfig`, `defaultHarnessConfig` | Strictly validate optional `.agents/harness.json` (fail-closed on corrupt file) |
| `CREATE` | `.agents/harness.json` | JSON config | Repo-local exemption for `tests/aac.test.mjs` test corpus |
| `MODIFY` | `.agents/policy-rules.cjs` | `secretRules`, `disallowedPatternRe`, `tamperingRe`, `evaluateWriteGuard` | Polyglot patterns + remove hardcoded `aac.test.mjs` exemption |
| `MODIFY` | `.agents/skills/implement/scripts/audit-diff.mjs` | `scanLines` | Read `exemptFiles` via `loadHarnessConfig` |

## 3. Contracts, Invariants & Data, Schema & Error Matrix
- **Invariants & Rules**: `INV-004` (malformed existing config throws), `SEC-002` (reject `..` and absolute paths in `exemptFiles`), `SEC-003` (never echo secret values).
- **Public Seam**: `loadHarnessConfig(rootDir) -> { version: 1, exemptFiles: string[], syntax: object, arch: string[][], stop: { maxRetries: number | null }, gates: object | null }`

| Surface / Field | Type, Bounds & Format | Error Condition (`ERR-001`) | Status / Code & Recovery |
| :--- | :--- | :--- | :--- |
| `.agents/harness.json` | Regular file `<= 64 KB`, `version: 1`, known keys only | Corrupt JSON, unknown key, wrong type, traversal path | Throw `Error` with field name (`decision: "ask"` in write guard) |

## 4. Do-Not-Invent Guards & Acceptance Criteria
- **Do-Not-Invent**: Never add `.agents/harness.json` to `MANAGED_FILES` in `bin/cli.mjs` (project-owned). Keep `policy-rules.cjs` working when `harness-config.cjs` is absent in standalone fixtures.
- **Verification Command**: `npm test && npm run pack:check`
- [x] **Given** an absent `.agents/harness.json`, **when** `loadHarnessConfig(dir)` runs, **then** safe defaults return without throwing (`REQ-001`).
- [x] **Given** malformed JSON, unknown keys, or `../` in `exemptFiles`, **when** `loadHarnessConfig(dir)` runs, **then** it throws a descriptive error (`INV-004`, `SEC-002`, `ERR-001`).
- [x] **Given** polyglot secrets (`sk-proj-`, `sk-ant-`, `github_pat_`, `npm_`, `pypi-`, `hf_`, `ENCRYPTED PRIVATE KEY`), mocks (Go/Python/Rust/Java/C#/PHP), or test skips (`#[ignore]`, `t.Skipf(`, `@Disabled`, `@Ignore`, `[Fact(Skip=`, `markTestSkipped(`, `pytest.skip(`), **when** `policy-rules.cjs` runs, **then** it flags them without echoing raw secrets (`REQ-001`, `SEC-003`).

## 5. Completion Proof & Downstream Delta
- **Post-Ticket Self-Check & Review**: `Tier 2 APPROVE` | **Commit SHA**: `uncommitted`
- **Verification Output**: `npm test && npm run pack:check && audit-diff.mjs -> exit 0 (17/17 pass)`
- **Downstream Contracts**: `.agents/harness-config.cjs` (`loadHarnessConfig`, `isExemptFromConfig`) consumed by `#12` and `#13`.
