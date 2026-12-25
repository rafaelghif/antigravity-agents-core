# Ticket #10: `PostToolUse` `run_command` Secret Redactor & Output Compressor

- **Size**: `M` | **Risk Tier**: `Tier 2` | **Quality Tier**: `production`
- **Status**: `done`
- **Blocked by**: `None`
- **Spec / DDR**: `.agents/memory/specs/polyglot-token-harness.md`, `.agents/memory/discovery/polyglot-token-harness.md`
- **Source Requirements**: `REQ-002` | **Source Decisions**: `DEC-001` | **Traceability**: `INV-001`, `INV-002`, `NFR-001`, `SEC-001`, `ERR-002`

## 1. Outcome & Scope
- **Demoable Outcome**: Verbose `run_command` outputs are deterministically compressed (ANSI stripped, repeated lines collapsed, error/summary preserved) with full bounded redacted output spilled to `.scratch/last-cmd.log`, and all secrets are redacted before spilling or returning to model context.
- **Scope**: Create `.agents/post-command.cjs` and register `post-command-output-filter` under `PostToolUse` (`matcher: "run_command"`) in `.agents/hooks.json`.

## 2. Reusable Codebase Assets & Touchpoints
- **Reuse (`path:symbol`)**: `.agents/policy-rules.cjs:redactText,appendAuditLog`
- **Config & Structured Logger Seams**: `AAC_CMD_COMPRESS_MIN_BYTES` (default `4096`), `AAC_CMD_COMPRESS_MIN_LINES` (default `80`), `AAC_CMD_COMPRESS_DISABLE` (`0` default), `AAC_HOOK_AUDIT_LOG`.
- **Callers Checked (`rg -n`)**: `.agents/hooks.json` (`PostToolUse` contract verified in `antigravity.google/docs/hooks`).

### Exact File Touchpoints
| Action | File Path | Symbols / Exports | Responsibility |
| :--- | :--- | :--- | :--- |
| `CREATE` | `.agents/post-command.cjs` | `processPostCommand`, `compressOutput` | Redact secrets, passthrough small clean output, spill bounded log, emit `overwriteResult` |
| `MODIFY` | `.agents/hooks.json` | `post-command-output-filter` | Wire `PostToolUse` (`run_command`) via dual-cwd Windows-safe loader |

## 3. Contracts, Invariants & Data, Schema & Error Matrix
- **Invariants & Rules**: `INV-001` (redact before spill or emit), `INV-002` (small clean outputs return `{}`), `NFR-001` (`< 100` ms on `200` KB payload), `SEC-001` (redaction stays active even when `AAC_CMD_COMPRESS_DISABLE=1`).
- **Public Seam**: `processPostCommand(payload) -> {} | { overwriteResult: string }`

| Surface / Field | Type, Bounds & Format | Error Condition (`ERR-002`) | Status / Code & Recovery |
| :--- | :--- | :--- | :--- |
| stdin JSON | `<= 4 MB`, `result` string | Malformed JSON or oversized payload | Return `{}` (exit `0`, never break host loop) |
| `.scratch/last-cmd.log` | Bounded `<= 512 KB`, atomic `tmp+rename`, mode `0600` | Unwritable scratch dir | Still return redacted compact `overwriteResult` without crashing |

## 4. Do-Not-Invent Guards & Acceptance Criteria
- **Do-Not-Invent**: Never add third-party packages or call an LLM. Encode inline loader quotes as `\x22` (`ADR-0004`, `L-001`). Do not alter `SessionStart`.
- **Verification Command**: `npm test && npm run pack:check`
- [x] **Given** a short clean `run_command` output (`<= 4096` B and `<= 80` lines), **when** `post-command.cjs` runs, **then** it returns `{}` (`INV-002`).
- [x] **Given** a `run_command` output containing a secret (even small or with `AAC_CMD_COMPRESS_DISABLE=1`), **when** `post-command.cjs` runs, **then** `overwriteResult` and `.scratch/last-cmd.log` contain `<REDACTED:...>` and never the raw secret (`INV-001`, `SEC-001`).
- [x] **Given** a `200` KB verbose test log with error lines, **when** `post-command.cjs` runs, **then** it completes in `< 100` ms, keeps failure lines, spills bounded redacted log, and shrinks output substantially (`REQ-002`, `NFR-001`).

## 5. Completion Proof & Downstream Delta
- **Post-Ticket Self-Check & Review**: `Tier 2 APPROVE` | **Commit SHA**: `uncommitted`
- **Verification Output**: `npm test && npm run pack:check && audit-diff.mjs -> exit 0 (17/17 pass)`
