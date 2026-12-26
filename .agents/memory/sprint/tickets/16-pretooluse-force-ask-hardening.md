# Ticket #16: Harden High-Severity `PreToolUse` Guards to `force_ask`

- **Wave**: `Wave 1` | **Size**: `S` | **Risk Tier**: `Tier 2` | **Quality Tier**: `production`
- **Status**: `done`
- **Blocked by**: `None` | **Unblocks**: `#21, #22`
- **External blocker**: `None`
- **Spec / DDR**: `.agents/memory/specs/antigravity-v2-alignment.md`, `.agents/memory/discovery/antigravity-v2-alignment.md`
- **Source Requirements**: `REQ-002` | **Source Decisions**: `DEC-002` | **Traceability**: `SEC-002`

## 1. Outcome, Scope & Settled Decisions (Verbatim From `/grill-me` / DDR)
- **Demoable Outcome**: Cached "Always Allow" permissions can no longer silently bypass destructive git commands, secret leak writes, or malformed `harness.json` fail-closed guards — all high-severity blocks emit `decision: "force_ask"`, while non-secret synthetic-data and anti-test-tampering warnings stay `"ask"`.
- **Settled Decisions Carried Through (DO NOT DROP OR PARAPHRASE)**:
  - `DEC-002`: Use `decision: "force_ask"` (ignoring cached "Always Allow") for high-severity `PreToolUse` blocks in `git-destructive-guard` (protected push, force push, hard reset, clean `-fd/-fdx`, protected branch delete, stash clear, restore/checkout/switch discard, remote tag delete, bulk push, malformed stdin) and `production-no-mock-guard` secret leaks (plus `harness-config-error`); keep `"ask"` for non-secret synthetic-data and anti-test-tampering warnings so legitimate overrides remain ergonomic without weakening safety.
- **In Scope**:
  - Update `.agents/git-guard.cjs` (`checkGitGuard` + standalone CLI catch).
  - Update `.agents/policy-rules.cjs` (`evaluateWriteGuard` secret + `harness-config-error` branches).
  - Update `tests/aac.test.mjs` (`P0-4`, `v6.6.2`, `polyglot-token-harness`) to assert `force_ask` vs `ask` accurately and verify zero raw secret echoing.
- **Out of Scope / Do-Not-Touch**:
  - Do NOT modify `.agents/hooks.json` matchers or timeouts (ticket `#15`).
  - Do NOT convert non-secret `production-no-mock` or `anti-test-tampering` warnings to `force_ask` or `deny`.
  - Do NOT add unconditional `deny` (would block authorized hotfix pushes).

## 2. User Flow & Ordered Execution Steps
- **Happy Path Flow**: Safe git command (`git status`, `git push origin feat/x`, `git push --force-with-lease origin feat/x`) and clean code writes return `{ decision: 'allow' }`.
- **Edge & Failure Flows**:
  - Destructive/protected git command → `{ decision: 'force_ask', reason: 'Blocked by git-destructive-guard...' }`.
  - Secret literal in write payload (outside `.md` / `*.example` / `exemptFiles`) → `{ decision: 'force_ask', reason: 'Blocked by V6 Secret Leak Guard (...): ... <REDACTED> ...' }` (zero raw secret echoed).
  - Malformed `.agents/harness.json` during write guard → `{ decision: 'force_ask', rule: 'harness-config-error', reason: 'Guard fail-closed: ...' }`.
  - Non-secret synthetic mock (`const mockUsers = []`) or test skip (`it.skip(...)`) → `{ decision: 'ask', ... }`.
- **Execution Checklist**:
  - [x] Step 1: Edit `.agents/git-guard.cjs` lines 253 and 272: change `decision: 'ask'` → `decision: 'force_ask'`.
  - [x] Step 2: Edit `.agents/policy-rules.cjs` `evaluateWriteGuard()`: change `decision: 'ask'` → `decision: 'force_ask'` on `harness-config-error` (line ~170) and `secret:*` (line ~182); keep `production-no-mock` and `anti-test-tampering` as `'ask'`.
  - [x] Step 3: Update affected test expectations in `tests/aac.test.mjs` (`P0-4` strict/legacy git corpus & `syntheticSecrets`, `webhookJsonLeak`, `v6.6.2` git-guard tests, `harness-config-error` test) with brief comments referencing `DEC-002`. Keep `production-no-mock` and `anti-test-tampering` assertions as `'ask'`. Run `npm test && node .agents/skills/implement/scripts/audit-diff.mjs`.

## 3. UI / UX & Anti-Slop Visual Spec
`N/A — no UI`.

## 4. Upstream Contracts, Reusable Assets & Exact File Touchpoints
- **Upstream Contracts Consumed**: `None` (`Wave 1`).
- **Reusable Codebase Assets (`path:symbol`)**: `.agents/git-guard.cjs:checkGitGuard`, `.agents/policy-rules.cjs:evaluateWriteGuard`, `.agents/policy-rules.cjs:matchSecretRules`.
- **Config & Structured Logger Seams**: `AAC_GIT_GUARD_MODE` (`strict` | `legacy`), `AAC_HOOK_AUDIT_LOG` (logs `decision: 'force_ask'` automatically).
- **Callers Checked (`rg -n`)**: `.agents/hooks.json` (`git-destructive-guard`, `production-no-mock-guard`), `tests/aac.test.mjs` (`P0-4`, `v6.6.2`, `polyglot-token-harness`).

### Exact File Touchpoints
| Action | File Path | Symbols / Exports | Responsibility |
| :--- | :--- | :--- | :--- |
| `MODIFY` | `.agents/git-guard.cjs` | `checkGitGuard` | Emit `force_ask` on blocked git ops & malformed stdin |
| `MODIFY` | `.agents/policy-rules.cjs` | `evaluateWriteGuard` | Emit `force_ask` on `secret:*` & `harness-config-error`; keep `ask` on mocks/tampering |
| `MODIFY` | `tests/aac.test.mjs` | `P0-4`, `v6.6.2`, `polyglot-token-harness` | Assert `force_ask` vs `ask` split and non-echoing secret guard |

## 5. Contracts, Invariants & Error Matrix
- **Public Seam**: `checkGitGuard(payload)` and `evaluateWriteGuard(payload)` returning `{ decision: 'allow' | 'ask' | 'force_ask', reason?, rule? }`.
- **Invariants**: `SEC-002` (critical gates cannot be bypassed by cached Always Allow), repo `INV-007` (zero raw secret echo).

| Surface / Field | Type, Bounds & Format | Error Condition | Status / Exit Code & Recovery |
| :--- | :--- | :--- | :--- |
| `git-guard.cjs` hit | Destructive/protected git command | High-severity policy hit | Exit `0`, `decision: 'force_ask'` |
| `policy-rules.cjs` secret hit | `secretRules` regex match | Secret literal detected | Exit `0`, `decision: 'force_ask'`, `<REDACTED>` |
| `policy-rules.cjs` config error | Corrupt/invalid `harness.json` | Fail-closed config parse error | Exit `0`, `decision: 'force_ask'` |
| `policy-rules.cjs` mock/skip hit | Non-secret mock or `.skip` | Warning policy hit | Exit `0`, `decision: 'ask'` |

## 6. Do-Not-Invent Guards & Acceptance Criteria
- **Do-Not-Invent**: Do not weaken or skip any entry in `strictBlockedGitCorpus` or `syntheticSecrets`. Do not use `deny` unconditionally.
- **Verification Command**: `npm test && npm run pack:check`
- [x] `AC-01`: **WHEN** `git-destructive-guard` intercepts any blocked git command (protected push, force push, `reset --hard`, `clean -fd/-fdx`, `branch -D main`, `restore .`, `checkout -- .`, `switch --discard-changes`, `stash clear`, bulk push, remote tag delete), **THE** hook **SHALL** exit `0` with `decision: 'force_ask'` (`REQ-002`, `SEC-002`, `DEC-002`).
- [x] `AC-02`: **WHEN** `production-no-mock-guard` detects a secret leak rule or `harness-config-error`, **THE** hook **SHALL** exit `0` with `decision: 'force_ask'` without echoing any raw secret substring (`REQ-002`, `SEC-002`, `DEC-002`).
- [x] `AC-03`: **WHEN** `production-no-mock-guard` detects a non-secret synthetic-data violation or anti-test-tampering pattern, **THE** hook **SHALL** continue returning `decision: 'ask'` and safe inputs **SHALL** return `'allow'` (`REQ-002`, `DEC-002`).

## 7. Completion Proof & Downstream Contracts
- **Post-Ticket Review**: `Tier 2 APPROVE` | **Commit SHA**: `uncommitted`
- **Verification Output**: `npm test && npm run pack:check && audit-diff.mjs -> exit 0 (21/21 pass)`
- **Downstream Contracts**: `git-guard.cjs` and `policy-rules.cjs` `force_ask` contract documented in `#22`.
- [x] Ran `node .agents/skills/to-tickets/scripts/validate-board.mjs .agents/memory/sprint/STATE.json --sync --check-locks`
