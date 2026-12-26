# Ticket #17: Lossless JSON `post-command` & Append-Preserving `post-edit`

- **Wave**: `Wave 1` | **Size**: `M` | **Risk Tier**: `Tier 2` | **Quality Tier**: `production`
- **Status**: `done`
- **Blocked by**: `None` | **Unblocks**: `#21, #22`
- **External blocker**: `None`
- **Spec / DDR**: `.agents/memory/specs/antigravity-v2-alignment.md`, `.agents/memory/discovery/antigravity-v2-alignment.md`
- **Source Requirements**: `REQ-003` | **Source Decisions**: `DEC-003` | **Traceability**: `INV-002`, `NFR-001`, `SEC-003`, `ERR-002`

## 1. Outcome, Scope & Settled Decisions (Verbatim From `/grill-me` / DDR)
- **Demoable Outcome**: `curl` / `jq` / `node -e` valid JSON outputs `<= 64 KB` pass through `post-command.cjs` uncompressed (still 100% secret-redacted!) so agents don't waste extra `read_file .scratch/last-cmd.log` turns, and `post-edit.cjs` appends diagnostics/sprint notices to `payload.result` instead of wiping edit confirmations.
- **Settled Decisions Carried Through (DO NOT DROP OR PARAPHRASE)**:
  - `DEC-003`: Update `.agents/post-command.cjs` to skip compression for valid JSON / structured payloads `<= AAC_CMD_JSON_PASSTHROUGH_MAX_BYTES` (integer `1024..262144`, default `65536` bytes) and add read-only JSON/inspection commands (`curl`, `jq`, `agy`, `rg`, `cat`, `head`, `tail`) to safe passthrough within `EXPLORATION_PASSTHROUGH_MAX_BYTES` (`16384`), while keeping unconditional `<REDACTED:...>` secret redaction on every path (including disabled compression and spill logs). Update `.agents/post-edit.cjs` to preserve and append to `payload.result` when present instead of wiping edit confirmations.
- **In Scope**:
  - `.agents/post-command.cjs`: add `AAC_CMD_JSON_PASSTHROUGH_MAX_BYTES`, `isValidJsonPayload(text, maxBytes)` (short-circuits on leading `{`/`[` after trim and byte-length cap), expand `EXPLORATION_CMD_RE` carefully.
  - `.agents/post-edit.cjs`: preserve non-empty `payload.result` when emitting `overwriteResult`.
  - Unit + latency tests in `tests/aac.test.mjs`.
- **Out of Scope / Do-Not-Touch**:
  - Do NOT skip `redactText()` on ANY path.
  - Do NOT modify `.agents/hooks.json` matchers (ticket `#15`).

## 2. User Flow & Ordered Execution Steps
- **Happy Path Flow**:
  - `run_command` emits 18 KB valid JSON from `curl` or `node -e` → `redactText` runs → zero secrets & valid JSON `<= 65536 B` → returns `{}` (untouched lossless output).
  - `run_command` emits 18 KB valid JSON containing a synthetic secret (`ghp_...` / `AKIA...`) → `redactText` replaces literal with `<REDACTED:...>` → valid JSON `<= 65536 B` → returns `{ overwriteResult: redacted }` (still valid parseable JSON, secret gone!).
  - `edit_file` succeeds with `payload.result = "Edited file foo.cjs"` and hits a sprint-status notice → returns `{ overwriteResult: "Edited file foo.cjs\n\nSprint State Guard: ..." }`.
- **Edge & Failure Flows**:
  - Valid JSON `> 65536 B` (or custom `AAC_CMD_JSON_PASSTHROUGH_MAX_BYTES`) → compressed normally with `.scratch/last-cmd.log` spill.
  - Output starts with `{` but is invalid JSON (truncated/corrupt) → `try/catch` returns `false`, falls through safely to redacted compression (`ERR-002`).
  - `run_command` emits 10 KB of `curl` binary/plain-text output with a secret → secret redacted, never skipped.
  - Note: careful with `EXPLORATION_CMD_RE`: match command tokens strictly at start of line (or after `;`/`&&`)? Keep existing `^\s*(?:...)\b` anchor so chained destructive commands don't match accidentally, and remember `EXPLORATION_PASSTHROUGH_MAX_BYTES` (`16 KB`) caps even safe commands. Note also `post-command` header text from Antigravity wraps `Command output:\n...`: handle BOTH raw JSON (`{...}`) AND Antigravity-wrapped stdout (`Command exited with code 0.\n\nCommand output:\n{...}`) carefully — check if extracting body after `Command output:\n` is valid JSON, or test both formats!
  - `post-edit.cjs` with empty/undefined `payload.result` → returns `{ overwriteResult: messages.join(' ') }` (backward-compatible with existing tests).
- **Execution Checklist**:
  - [x] Step 1: Edit `.agents/post-command.cjs`: add `isValidJsonResult(text, maxBytes)` (supports raw JSON and `Command output:\n<json>`), read `AAC_CMD_JSON_PASSTHROUGH_MAX_BYTES` via existing `parseBoundedInt(..., 65536, 1024, 262144)`, expand `EXPLORATION_CMD_RE` to include `curl|jq|agy|rg|cat|head|tail`, and run skip check AFTER `redactText()` so secrets are ALWAYS scrubbed before passthrough.
  - [x] Step 2: Edit `.agents/post-edit.cjs` lines 202–206: if `messages.length === 0` return `{}`; else if `typeof payload.result === 'string' && payload.result.length > 0`, return `{ overwriteResult: `${payload.result}\n\n${messages.join(' ')}` }`, else `{ overwriteResult: messages.join(' ') }`.
  - [x] Step 3: Add tests in `tests/aac.test.mjs` covering: (a) 12 KB valid JSON passthrough uncompressed (raw & `Command output:` wrapped), (b) 12 KB valid JSON WITH secret redacted and still valid JSON, (c) 80 KB valid JSON compressed + spilled, (d) invalid `{broken` > 4 KB compressed without throw, (e) 200 KB noisy log `< 100 ms` (`NFR-001`), (f) `curl`/`jq` clean `<= 16 KB` passthrough, (g) `post-edit.cjs` preserves `payload.result` when appending syntax/sprint notice and works when `payload.result` is absent. Run `npm test && node .agents/skills/implement/scripts/audit-diff.mjs`.

## 3. UI / UX & Anti-Slop Visual Spec
`N/A — no UI`.

## 4. Upstream Contracts, Reusable Assets & Exact File Touchpoints
- **Upstream Contracts Consumed**: `None` (`Wave 1`).
- **Reusable Codebase Assets (`path:symbol`)**: `.agents/post-command.cjs:parseBoundedInt,processPostCommand,compressOutput,spillRedactedLog`, `.agents/policy-rules.cjs:redactText`, `.agents/post-edit.cjs:processPostEdit`.
- **Config & Structured Logger Seams**: New optional env var `AAC_CMD_JSON_PASSTHROUGH_MAX_BYTES` (`1024..262144`, default `65536`). Existing `AAC_CMD_COMPRESS_*` unchanged.
- **Callers Checked (`rg -n`)**: `tests/aac.test.mjs` (`polyglot-token-harness` lines 1869–1960, `v6.7.0` lines 2104–2150, `v6.7.2` lines 2357–2450).

### Exact File Touchpoints
| Action | File Path | Symbols / Exports | Responsibility |
| :--- | :--- | :--- | :--- |
| `MODIFY` | `.agents/post-command.cjs` | `processPostCommand`, `EXPLORATION_CMD_RE`, `isValidJsonResult` | Lossless redacted JSON passthrough & expanded safe exploration |
| `MODIFY` | `.agents/post-edit.cjs` | `processPostEdit` | Preserve & append to `payload.result` |
| `MODIFY` | `tests/aac.test.mjs` | `polyglot-token-harness` / new `v2-align` test | Verify JSON passthrough, redaction, latency, and edit append |

## 5. Contracts, Invariants & Error Matrix
- **Public Seam**: `processPostCommand(payload) -> {} | { overwriteResult }`, `processPostEdit(payload) -> {} | { overwriteResult }`.
- **Invariants**: `INV-002` (unconditional `redactText`), `NFR-001` (`< 100 ms` on `200 KB`), `SEC-003` (zero secret leak in JSON/spill/stderr), `ERR-002`.

| Surface / Field | Type, Bounds & Format | Error Condition (`ERR-###`) | Status / Exit Code & Recovery |
| :--- | :--- | :--- | :--- |
| `AAC_CMD_JSON_PASSTHROUGH_MAX_BYTES` | Integer `1024..262144` (default `65536`) | Out of bounds / NaN | Fallback silently to `65536` |
| `payload.result` JSON | UTF-8 `<= maxBytes` | Invalid JSON (`ERR-002`) | Catch & fall through to normal redacted compression |
| `post-edit.cjs` `payload.result` | Optional string | Empty/missing | Emit notices alone without leading newlines |

## 6. Do-Not-Invent Guards & Acceptance Criteria
- **Do-Not-Invent**: Do not run `JSON.parse` when input bytes exceed `AAC_CMD_JSON_PASSTHROUGH_MAX_BYTES`. Do not inflate output size beyond redacted input.
- **Verification Command**: `npm test && npm run pack:check`
- [x] `AC-01`: **WHEN** `run_command` emits valid JSON `<= AAC_CMD_JSON_PASSTHROUGH_MAX_BYTES` (default `65536 B`) with zero secrets, **THE** `processPostCommand` hook **SHALL** pass it through uncompressed (`REQ-003`, `NFR-001`, `DEC-003`).
- [x] `AC-02`: **IF** valid JSON or an exploration command (`curl`, `jq`, `agy`, `rg`, `cat`, `head`, `tail`) contains a secret literal, **THEN** `processPostCommand` **SHALL** redact it to `<REDACTED:rule>` while keeping output valid/parseable (`INV-002`, `SEC-003`, `DEC-003`).
- [x] `AC-03`: **WHEN** `run_command` emits valid JSON `> 65536 B` or invalid JSON `> minBytes/minLines`, **THEN** `processPostCommand` **SHALL** fall back to redacted compression within `100 ms` on `200 KB` input without throwing (`NFR-001`, `ERR-002`, `DEC-003`).
- [x] `AC-04`: **WHEN** `PostToolUse` edit payload includes non-empty `result` and a syntax or sprint notice fires, **THEN** `processPostEdit` **SHALL** preserve `payload.result` and append the notice in `overwriteResult` (`REQ-003`, `DEC-003`).

## 7. Completion Proof & Downstream Contracts
- **Post-Ticket Review**: `Tier 2 APPROVE` | **Commit SHA**: `uncommitted`
- **Verification Output**: `npm test && npm run pack:check && audit-diff.mjs -> exit 0 (21/21 pass)`
- **Downstream Contracts**: `AAC_CMD_JSON_PASSTHROUGH_MAX_BYTES` env var (documented in `#22`); `post-edit.cjs` append-preserving `overwriteResult`.
- [x] Ran `node .agents/skills/to-tickets/scripts/validate-board.mjs .agents/memory/sprint/STATE.json --sync --check-locks`
