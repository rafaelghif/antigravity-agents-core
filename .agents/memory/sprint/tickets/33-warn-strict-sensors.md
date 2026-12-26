# Ticket #33: Warn-First / Strict Enterprise Sensors & Remediation Hints

- **Wave**: `Wave 2` | **Size**: `M` | **Risk Tier**: `Tier 2` | **Quality Tier**: `production`
- **Status**: `done`
- **Blocked by**: `#29, #30` | **Unblocks**: `#35, #37`
- **External blocker**: `None`
- **Spec / DDR**: `.agents/memory/specs/enterprise-harness-v7.md`, `.agents/memory/discovery/enterprise-harness-v7.md`
- **Source Requirements**: `REQ-005`, `NFR-004` | **Source Decisions**: `DEC-002` | **Traceability**: `INV-013`, `SEC-003`

## 1. Outcome, Scope & Settled Decisions (Verbatim From `/discover`)
- **Demoable Outcome**: `policy-rules.cjs`, `post-edit.cjs`, and `stop-quality.cjs` enforce 4 new configurable sensors (`staleIndex`, `sqlGuard`, `prodConsole`, `localhostUrl`) with **default `"warn"` / `"ask"`** (never breaking legacy repos), opt-in **`"strict"`** (`force_ask` / `continue`), and OpenAI-style **remediation hints** in every diagnostic message — while keeping secrets, test-tampering, and git-destructive guards strictly enforced.
- **Settled Decisions Carried Through (DO NOT DROP OR PARAPHRASE)**:
  - `DEC-002`: Default enforcement is `"warn"`/`"ask"`; `"strict"` blocks via `.agents/harness.json` `enforcement`. Existing secret, test-tampering, and git-destructive guards stay strict.
  - Note verified gap: `hardcodedUrlRe` already exists at `.agents/policy-rules.cjs:81` (exported `:461`) and was unused inside `evaluateWriteGuard`.
- **In Scope**:
  - `.agents/policy-rules.cjs`: Add `sqlMigrationRe` / `evaluateSqlMigration` (flags `DROP TABLE`, `DROP COLUMN`, `TRUNCATE`, `ALTER TABLE ... ALTER COLUMN ... TYPE`, `CREATE INDEX` without `CONCURRENTLY` on populated migration files when `sqlGuard.allowDestructive !== true`), `prodConsoleRe` (flags stray `console.log`/`print(`/`debugPrint(` in prod source files, exempting tests/scripts/CLI/`bin/`/examples/docs), and wire existing `hardcodedUrlRe` (`localhost`/`127.0.0.1` in prod source, exempting tests/config/examples/docs). Respect `enforcement.{sqlGuard,prodConsole,localhostUrl}` (`warn`→`ask`/`allow` note, `strict`→`force_ask` or `continue`, `off`→skip).
  - `.agents/post-edit.cjs`: Emit non-blocking remediation-rich notices for `sqlGuard`/`prodConsole`/`localhostUrl` (in `warn` mode) and manifest/schema **stale-index drift notice** (`enforcement.staleIndex`) when manifests/SQL schemas are edited while `CODEMAP.md` hash drifts (`< 10` ms per edit).
  - `.agents/stop-quality.cjs`: Enforce `enforcement.staleIndex === "strict"` and add gate-specific **remediation hints** (e.g., `typecheck`, `lint`, `test`, `arch-N`, `sprint-state`) instead of generic `.scratch/last-gate.log` text alone.
- **Out of Scope / Do-Not-Touch**:
  - Do NOT weaken existing secret scanning (`force_ask`), synthetic/mock guard (`ask`), `git-guard.cjs` (`force_ask`), or anti-test-tampering (`continue`).
  - Do NOT flag `bin/cli.mjs` CLI stdout output as a `prodConsole` violation (exempt `bin/` and CLI scripts cleanly).
  - Do NOT echo raw secrets (`INV-007`).

## 2. User Flow & Ordered Execution Steps
- **Happy Path Flow**: Developer edits `.sql` migration safely (`CREATE INDEX CONCURRENTLY` + `lock_timeout`) → zero warnings. Developer writes `DROP COLUMN` or `console.log` in `src/` with default `harness.json` → gets clear `warn`/`ask` with exact Expand-Migrate-Contract or structured-logger remediation hint. Enterprise repo sets `enforcement.sqlGuard: "strict"` → hook blocks until fixed.
- **Edge & Failure Flows**: Test files, `*.example.*`, `*.md`, `bin/`, and `harness.json` `exemptFiles` do NOT trigger `prodConsole`/`localhostUrl`; `sqlGuard.allowDestructive: true` explicitly suppresses destructive SQL checks for approved Contract deploys; `off` disables each sensor cleanly; malformed `harness.json` stays fail-closed.
- **Execution Checklist**:
  - [x] Step 1: Extend `.agents/policy-rules.cjs` with `evaluateSqlMigration`, `evaluateProdConsole`, `evaluateLocalhostUrl`, and `remediationForGate(gate)` helper, honoring `enforcement` and `sqlGuard.allowDestructive` from `harness-config.cjs`.
  - [x] Step 2: Update `.agents/post-edit.cjs` to surface warn-mode sensor diagnostics and lightweight `staleIndex` drift notices on manifest/schema edits (`< 10` ms budget, bounded reads).
  - [x] Step 3: Update `.agents/stop-quality.cjs` to honor `enforcement.staleIndex === "strict"` and include `remediationForGate` hints on gate failures.
  - [x] Step 4: Add `v7 warn/strict sensors` tests in `tests/aac.test.mjs` covering warn vs strict vs off, SQL safe vs destructive + `allowDestructive`, test/`bin/` exemptions, secret non-echoing, and `< 10` ms check; run Verification Command + `audit-diff.mjs` + `/code-review`.

## 3. UI / UX & Anti-Slop Visual Spec
`N/A — no UI`

## 4. Upstream Contracts, Reusable Assets & Exact File Touchpoints
- **Upstream Contracts Consumed**: `#29` (`CODEMAP.md` header format), `#30` (`harness-config.cjs` normalized `enforcement`, `sqlGuard`).
- **Reusable Codebase Assets (`path:symbol`)**: `.agents/policy-rules.cjs` (`hardcodedUrlRe`, `isTestFile`, `isDocOrExample`, `isConfigExempt`, `redactText`, `appendAuditLog`), `.agents/harness-config.cjs` (`loadHarnessConfig`).
- **Config & Structured Logger Seams**: `.agents/harness.json` (`enforcement`, `sqlGuard`, `exemptFiles`), `.scratch/hook-audit.jsonl`.
- **Callers Checked (`rg -n`)**: `.agents/hooks.json`, `tests/aac.test.mjs`, `.agents/skills/implement/scripts/audit-diff.mjs`.

### Exact File Touchpoints
| Action | File Path | Symbols / Exports | Responsibility |
| :--- | :--- | :--- | :--- |
| `MODIFY` | `.agents/policy-rules.cjs` | `evaluateSqlMigration`, `evaluateWriteGuard`, `remediationForGate` | Warn/strict SQL, console, localhost & remediation engine |
| `MODIFY` | `.agents/post-edit.cjs` | `processPostEdit` | Fast `< 10` ms sensor & stale-index drift notices |
| `MODIFY` | `.agents/stop-quality.cjs` | `checkStop`, `handleFailureWithBreaker` | Strict `staleIndex` check & remediation hints |
| `MODIFY` | `tests/aac.test.mjs` | `v7 warn/strict sensors` | Warn/strict/off, SQL, exemption, and secret hygiene tests |

## 5. Contracts, Invariants & Error Matrix
- **Public Seam**: `evaluateWriteGuard(payload)`, `processPostEdit(payload)`, `checkStop(payload)`.
- **Invariants**: `INV-013` (default warn/ask; secrets/tampering stay strict), `NFR-004` (`< 10` ms regex check), `SEC-003` (`<REDACTED>`).

| Surface / Field | Type, Bounds & Format | Error Condition (`ERR-###`) | Status / Exit Code & Recovery |
| :--- | :--- | :--- | :--- |
| `.sql` / migration file | `<= 1 MB` text | `DROP TABLE/COLUMN`, `ALTER ... TYPE`, non-concurrent index | `warn`: `ask` + Expand-Migrate-Contract hint; `strict`: `force_ask` |
| Prod source file | non-test, non-`bin/`, non-doc | `console.log`/`print(`/hardcoded `localhost` | `warn`: notice/`ask` + logger/config hint; `strict`: `force_ask` |
| `enforcement.staleIndex` | `"warn" \| "strict" \| "off"` | manifest edited while `CODEMAP` stale | `warn`: notice; `strict`: `Stop` `continue` + `--write-codemap` hint |

## 6. Do-Not-Invent Guards & Acceptance Criteria
- **Do-Not-Invent**: Do NOT flag `console.log` inside test files, `bin/`, `scripts/`, or `*.md`/`*.example.*`. Do NOT break existing `PreToolUse` test expectations in `tests/aac.test.mjs`.
- **Verification Command**: `npm test`
- [x] `AC-01`: **WHEN** a destructive SQL migration is written with default config, **THE** guard **SHALL** emit a non-blocking warning/ask with Expand-Migrate-Contract remediation guidance, and **SHALL** escalate to `force_ask` when `enforcement.sqlGuard === "strict"` (unless `sqlGuard.allowDestructive === true`) (`REQ-005`, `INV-013`).
- [x] `AC-02`: **WHEN** `console.log` or a hardcoded localhost URL is written in a production source file vs a test/`bin/`/`.example` file, **THE** sensors **SHALL** flag only production source (`warn` by default, `force_ask` in `strict`, skipped in `off`) with structured-logger / typed-config remediation text (`REQ-005`, `NFR-004`).
- [x] `AC-03` (**Failure / Security**): **WHEN** `stop-quality.cjs` fails a gate (`test`/`typecheck`/`lint`/`arch-1`), **THE** reason **SHALL** include a gate-specific remediation hint, enforce `enforcement.staleIndex === "strict"` as `continue`, and never weaken or echo raw secrets (`REQ-005`, `SEC-003`).

## 7. Completion Proof & Downstream Contracts
- **Post-Ticket Review**: `Tier 2 APPROVE WITH NITS` (nit: `--` inside SQL single-quoted string literal not lexed; acceptable for static heuristic) | **Commit SHA**: `pending (uncommitted)`
- **Verification Output**: `npm test && npm run pack:check && audit-diff.mjs && validate-board.mjs --check-scope` -> `exit 0` (`29/29 pass`, `v7 warn/strict sensors #33` green in 143 ms, live Stop remediation hint observed on initial failure).
- **Downstream Contracts**: `policy-rules.cjs` exports `evaluateSqlMigration`, `evaluateProdConsole`, `evaluateLocalhostUrl`, `remediationForGate`, `prodConsoleRe` (and `inspectSprintState` accepts `STATE.json` `version: 1 | 2`); `post-edit.cjs` emits warn-mode sensor & `staleIndex` notices; `stop-quality.cjs` enforces `enforcement.staleIndex === "strict"` + gate remediation hints.
- [x] Ran `node .agents/skills/to-tickets/scripts/validate-board.mjs .agents/memory/sprint/STATE.json --sync --check-locks`
