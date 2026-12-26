# Ticket #15: Extract `SessionStart` Module & Modernize `hooks.json`

- **Wave**: `Wave 1` | **Size**: `M` | **Risk Tier**: `Tier 2` | **Quality Tier**: `production`
- **Status**: `done`
- **Blocked by**: `None` | **Unblocks**: `#21, #22`
- **External blocker**: `None`
- **Spec / DDR**: `.agents/memory/specs/antigravity-v2-alignment.md`, `.agents/memory/discovery/antigravity-v2-alignment.md`
- **Source Requirements**: `REQ-001` | **Source Decisions**: `DEC-001` | **Traceability**: `INV-001`, `SEC-001`, `ERR-001`, `ERR-003`

## 1. Outcome, Scope & Settled Decisions (Verbatim From `/grill-me` / DDR)
- **Demoable Outcome**: `SessionStart` runs from a clean, OS-portable, unit-testable `.agents/session-start.cjs` tracked by `bin/cli.mjs` `MANAGED_FILES`, `.agents/hooks.json` uses only active Antigravity tool matchers (`write_file|edit_file`) with `PreToolUse` `timeout: 10`, and `PreToolUse` wrappers exit `0` emitting `decision: "force_ask"` on malformed/oversize/missing-script errors.
- **Settled Decisions Carried Through (DO NOT DROP OR PARAPHRASE)**:
  - `DEC-001`: Extract `SessionStart` inline logic into `.agents/session-start.cjs` (registered in `bin/cli.mjs` `MANAGED_FILES`), remove retired legacy matchers (`write_to_file`, `replace_file_content`, `multi_replace_file_content`) from `.agents/hooks.json`, raise `PreToolUse` hook timeout from `5` to `10` seconds, keep script-level fail-closed exit-`0` JSON responses (`force_ask` on malformed/oversize/missing wrapper), and document host fail-open behavior on crash/timeout accurately.
- **In Scope**:
  - Create `.agents/session-start.cjs` mirroring every existing behavior currently inline in `.agents/hooks.json:5`.
  - Update `.agents/hooks.json`: `lifecycle-session-bootstrap` calls `.agents/session-start.cjs`; `production-no-mock-guard` and `post-edit-backpressure` matchers become `write_file|edit_file`; `PreToolUse` timeouts become `10`; `PreToolUse` inline wrapper emits `decision: 'force_ask'` on malformed/oversize/missing-module errors.
  - Register `.agents/session-start.cjs` in `bin/cli.mjs` `MANAGED_FILES`.
  - Update/add tests in `tests/aac.test.mjs` (`P0-1`, `P0-4`, `P1-1`, `v6.6.2`).
- **Out of Scope / Do-Not-Touch**:
  - Do NOT alter `git-guard.cjs` or `policy-rules.cjs` rule severities (ticket `#16`).
  - Do NOT alter `post-command.cjs` or `post-edit.cjs` logic (ticket `#17`).
  - Do NOT bump `package.json` version (`6.7.4`).

## 2. User Flow & Ordered Execution Steps
- **Happy Path Flow**: Antigravity launches session → invokes `lifecycle-session-bootstrap` → wrapper locates `.agents/session-start.cjs` inside `workspacePaths` (or `cwd`) → calls `buildSessionStart(event)` → emits single-line `{"injectSteps":[...]}` on stdout. `bin/cli.mjs init/upgrade/uninstall` installs, SHA-256 tracks, backs up user edits as `.aac-new`, and deletes unmodified `.agents/session-start.cjs`.
- **Edge & Failure Flows**:
  - Subagent start (`rootConversationId !== conversationId`) → emits `{ injectSteps: [] }` (plus `AAC_PERSONA=neutral` if set).
  - Multi-root `workspacePaths` → prefixes hints with `Workspace N: `.
  - Missing/malformed `STATE.json` → fails quiet without throwing; falls back to valid `SPRINT.md`.
  - Stale `.scratch/handoff.md` (`> AAC_SCRATCH_HANDOFF_MAX_AGE_DAYS`, default `14`, `0` disables) → ignored.
  - Malformed/oversize `PreToolUse` stdin or missing `.cjs` module → exits `0` with `{"decision":"force_ask","reason":"Guard fail-closed: ..."}`.
  - Missing `session-start.cjs` → exits `0` with `{"injectSteps":[]}` (never breaks session start).
- **Execution Checklist**:
  - [x] Step 1: Read `.agents/hooks.json` line 5 completely and extract exact logic into `.agents/session-start.cjs`, exporting `buildSessionStart(event)` and CLI stdin runner (`if (require.main === module)`). Keep bounded reads (`STATE.json <= 65536 B`, `SPRINT.md <= 131072 B`, header probe `4096 B`) and `fd` close inside `finally`.
  - [x] Step 2: Update `.agents/hooks.json`: (a) `lifecycle-session-bootstrap` wrapper locates `.agents/session-start.cjs` from `workspacePaths` / `cwd` / `.agents/` (matching existing `post-command.cjs` wrapper style, `timeout: 5`); (b) remove `write_to_file|replace_file_content|multi_replace_file_content|` from `production-no-mock-guard` and `post-edit-backpressure` matchers so both are `write_file|edit_file`; (c) set `timeout: 10` on both `PreToolUse` hooks; (d) change wrapper fail-closed fallback `decision: 'ask'` → `decision: 'force_ask'` on both `PreToolUse` hooks.
  - [x] Step 3: Add `'.agents/session-start.cjs'` to `MANAGED_FILES` in `bin/cli.mjs` (line ~61).
  - [x] Step 4: Update `tests/aac.test.mjs`: `P0-1` (init/uninstall asserts `.agents/session-start.cjs` installed & removed), `P0-4` (malformed stdin wrapper asserts `decision === 'force_ask'` and `/fail-closed/i`), `v6.6.2` (missing script wrapper asserts `force_ask`), `P1-1` (test `session-start.cjs` directly for malformed `STATE.json`, subagent silence, multi-root, stale scratch, `AAC_PERSONA=neutral`), plus assert no legacy matchers and `PreToolUse` `timeout === 10`. Run `npm test && npm run pack:check && node .agents/skills/implement/scripts/audit-diff.mjs`.

## 3. UI / UX & Anti-Slop Visual Spec
`N/A — no UI` (CLI/hook governance module).

## 4. Upstream Contracts, Reusable Assets & Exact File Touchpoints
- **Upstream Contracts Consumed**: `None` (`Wave 1`).
- **Reusable Codebase Assets (`path:symbol`)**:
  - `.agents/hooks.json`: existing wrapper pattern in `post-command-output-filter` / `git-destructive-guard`.
  - `bin/cli.mjs:MANAGED_FILES`, `bin/cli.mjs:resolveManagedPath`, `bin/cli.mjs:mergeHooks`.
  - Optional reuse: `.agents/bounded-file.cjs` (if required, keep graceful `MODULE_NOT_FOUND` fallback matching `.agents/policy-rules.cjs` or use local `fs.openSync`/`readSync`/`closeSync` with `finally`).
- **Config & Structured Logger Seams**: Env vars `AAC_SCRATCH_HANDOFF_MAX_AGE_DAYS`, `AAC_PERSONA`. Stdout emits strict single-line camelCase JSON only.
- **Callers Checked (`rg -n`)**: `tests/aac.test.mjs` (`P0-1` lines 131–285, `P0-4` lines 397–623, `P1-1` lines 822–925, `v6.6.2` lines 1556–1620).

### Exact File Touchpoints
| Action | File Path | Symbols / Exports | Responsibility |
| :--- | :--- | :--- | :--- |
| `CREATE` | `.agents/session-start.cjs` | `buildSessionStart` | OS-portable `SessionStart` bootstrap & sprint state reciter |
| `MODIFY` | `.agents/hooks.json` | `lifecycle-session-bootstrap`, `git-destructive-guard`, `production-no-mock-guard`, `post-edit-backpressure` | Invoke `session-start.cjs`, active-only matchers, `timeout: 10`, wrapper `force_ask` |
| `MODIFY` | `bin/cli.mjs` | `MANAGED_FILES` | SHA-256 track & manage `.agents/session-start.cjs` |
| `MODIFY` | `tests/aac.test.mjs` | `P0-1`, `P0-4`, `P1-1`, `v6.6.2` | Verify lifecycle, matchers, timeout, wrapper `force_ask`, and `session-start.cjs` edge cases |

## 5. Contracts, Invariants & Error Matrix
- **Public Seam**: `require('./.agents/session-start.cjs').buildSessionStart(event) -> { injectSteps: Array }` and CLI stdin/stdout JSON.
- **Invariants**: `INV-001` (managed exclusively by `bin/cli.mjs`), `SEC-001` (wrapper exits `0` with `force_ask` on failure; never claim host fail-closed), `ERR-001`, `ERR-003`.

| Surface / Field | Type, Bounds & Format | Error Condition (`ERR-###`) | Status / Exit Code & Recovery |
| :--- | :--- | :--- | :--- |
| `PreToolUse` stdin | JSON `<= 262 KB` (git) / `<= 2 MB` (write) | Oversize, malformed JSON, missing `.cjs` (`ERR-001`) | Exit `0`, `{"decision":"force_ask","reason":"Guard fail-closed: ..."}` |
| `STATE.json` / `SPRINT.md` | Regular file `<= 64 KB` / `<= 128 KB` | Corrupt JSON / unreadable (`ERR-003`) | Exit `0`, skip corrupt file quietly, fall back to valid `SPRINT.md` |
| `PreToolUse` `timeout` | Integer seconds | Must be `10` (prevents spurious cold-Node host fail-open) | Verified by `tests/aac.test.mjs` |

## 6. Do-Not-Invent Guards & Acceptance Criteria
- **Do-Not-Invent**: Do not invent undocumented hook event keys or response fields outside `docs/hooks.md`. Do not drop `UNBLOCK ... -> ready`, `Active #<id>`, unindexed `CONTEXT.md`, legacy `docs/learnings/LESSONS.md`, subagent silence, or `AAC_PERSONA=neutral` behavior. Note: `P0-4` may still see `decision: 'ask'` on `git-guard.cjs` / `policy-rules.cjs` rule hits until `#16` lands — keep this ticket strictly scoped to the wrapper (`force_ask`) and `hooks.json`!
- **Verification Command**: `npm test && npm run pack:check`
- [x] `AC-01`: **WHEN** `bin/cli.mjs` runs `init`, `upgrade`, or `uninstall` on a temp workspace, **THE** CLI **SHALL** install, SHA-256 track, preserve user edits as `.aac-new`, and remove unmodified `.agents/session-start.cjs` (`REQ-001`, `DEC-001`, `INV-001`).
- [x] `AC-02`: **WHEN** `.agents/hooks.json` is parsed, **THE** hooks config **SHALL** contain zero retired legacy matchers (`write_to_file`, `replace_file_content`, `multi_replace_file_content`), set `PreToolUse` timeout to `10` seconds, and invoke `.agents/session-start.cjs` cleanly (`REQ-001`, `DEC-001`).
- [x] `AC-03`: **IF** `PreToolUse` wrapper receives malformed JSON, oversized stdin, or cannot locate its `.cjs` module, **THEN** the wrapper **SHALL** exit `0` and emit `decision: 'force_ask'` with a fail-closed reason (`SEC-001`, `ERR-001`, `DEC-001`).
- [x] `AC-04`: **IF** `STATE.json` is missing or malformed during `SessionStart`, **THEN** `buildSessionStart` **SHALL** fail quiet without throwing, fall back to `SPRINT.md` when valid, and stay silent for subagents (`ERR-003`, `DEC-001`).

## 7. Completion Proof & Downstream Contracts
- **Post-Ticket Review**: `Tier 2 APPROVE` | **Commit SHA**: `uncommitted`
- **Verification Output**: `npm test && npm run pack:check && audit-diff.mjs -> exit 0 (21/21 pass, 86 files packed, .agents/session-start.cjs 7.4kB)`
- **Downstream Contracts**: `.agents/session-start.cjs:buildSessionStart(event)` (consumed by `#21`, `#22`); `.agents/hooks.json` active-only matchers + `timeout: 10` + wrapper `force_ask`.
- [x] Ran `node .agents/skills/to-tickets/scripts/validate-board.mjs .agents/memory/sprint/STATE.json --sync --check-locks`
