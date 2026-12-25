# Ticket #12: Polyglot Fast Syntax Hook (`.agents/post-edit.cjs`)

- **Size**: `S` | **Risk Tier**: `Tier 1` | **Quality Tier**: `production`
- **Status**: `done`
- **Blocked by**: `#09`
- **Spec / DDR**: `.agents/memory/specs/polyglot-token-harness.md`, `.agents/memory/discovery/polyglot-token-harness.md`
- **Source Requirements**: `REQ-004` | **Source Decisions**: `DEC-004` | **Traceability**: `NFR-002`, `ERR-002`

## 1. Outcome & Scope
- **Demoable Outcome**: `post-edit-backpressure` checks syntax across `.json`, `.js/.mjs/.cjs`, `.py`, `.go`, `.sh`, and optional `.agents/harness.json` `syntax` rules via a clean, testable `.agents/post-edit.cjs` module, skipping absent binaries gracefully.
- **Scope**: Create `.agents/post-edit.cjs` and simplify `post-edit-backpressure` in `.agents/hooks.json` to load it using the existing dual-cwd loader pattern.

## 2. Reusable Codebase Assets & Touchpoints
- **Reuse (`path:symbol`)**: `.agents/harness-config.cjs:loadHarnessConfig`, `.agents/policy-rules.cjs:redactText`
- **Callers Checked (`rg -n`)**: `.agents/hooks.json` (`post-edit-backpressure`).

### Exact File Touchpoints
| Action | File Path | Symbols / Exports | Responsibility |
| :--- | :--- | :--- | :--- |
| `CREATE` | `.agents/post-edit.cjs` | `processPostEdit` | Fast polyglot syntax check (`timeout: 3000`, `<= 1 MB`, redacted diagnostic) |
| `MODIFY` | `.agents/hooks.json` | `post-edit-backpressure` | Thin Windows-safe loader invoking `.agents/post-edit.cjs` |

## 3. Contracts, Invariants & Data, Schema & Error Matrix
- **Invariants & Rules**: `NFR-002` (`timeout: 3000`, `killSignal: 'SIGKILL'`), skip symlinks/non-regular files/`> 1 MB`, zero `__pycache__` writes for Python (`python3 -B` + `ast.parse`), redact stderr/error fragments.
- **Public Seam**: `processPostEdit(payload) -> {} | { overwriteResult: string }`

| Surface / Field | Type, Bounds & Format | Error Condition (`ERR-002`) | Status / Code & Recovery |
| :--- | :--- | :--- | :--- |
| Target file | Regular file `<= 1 MB` | Malformed stdin, missing binary, unsupported ext | Return `{}` (exit `0`) |
| Invalid syntax | `.json/.js/.mjs/.cjs/.py/.go/.sh` or configured ext | Parse error | `{ overwriteResult: "PostToolUse Back-Pressure: ..." }` (redacted, bounded) |

## 4. Do-Not-Invent Guards & Acceptance Criteria
- **Do-Not-Invent**: Never invoke heavy compilers/typecheckers (`tsc`, `cargo check`, `mypy`) on edit. Encode inline loader quotes as `\x22`.
- **Verification Command**: `npm test && npm run pack:check`
- [x] **Given** broken `.json`, `.mjs`, `.py` (when `python3` exists), `.go` (when `gofmt` exists), or `.sh` (when `bash` exists), **when** `post-edit.cjs` runs, **then** it returns `overwriteResult` without leaking raw content (`REQ-004`).
- [x] **Given** a valid file, unsupported extension, or missing configured syntax binary, **when** `post-edit.cjs` runs, **then** it returns `{}` within `3,000` ms (`NFR-002`, `ERR-002`).

## 5. Completion Proof & Downstream Delta
- **Post-Ticket Self-Check & Review**: `Tier 1 APPROVE` | **Commit SHA**: `uncommitted`
- **Verification Output**: `npm test && npm run pack:check && audit-diff.mjs -> exit 0 (17/17 pass)`
