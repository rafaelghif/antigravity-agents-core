# Ticket #23: Cross-Ticket Verification, Audit & Sprint Handover

- **Wave**: `Wave 4` | **Size**: `S` | **Risk Tier**: `Tier 2` | **Quality Tier**: `production`
- **Status**: `done`
- **Blocked by**: `#21, #22` | **Unblocks**: `None`
- **External blocker**: `None`
- **Spec / DDR**: `.agents/memory/specs/antigravity-v2-alignment.md`, `.agents/memory/discovery/antigravity-v2-alignment.md`
- **Source Requirements**: `REQ-009` | **Source Decisions**: `DEC-009` | **Traceability**: `INV-005`, `ERR-004`

## 1. Outcome, Scope & Settled Decisions (Verbatim From `/grill-me` / DDR)
- **Demoable Outcome**: Full `antigravity-v2-alignment` sprint (`#15`–`#22`) is independently verified end-to-end with exact command output, zero test tampering, zero secret/mock leaks, version lockstep intact at `6.7.4`, board marked `DONE` with lock verification, and clean handover summarizing deferred `OQ-001` / `OQ-002`.
- **Settled Decisions Carried Through (DO NOT DROP OR PARAPHRASE)**:
  - `DEC-009`: Zero unrequested quality reduction, zero unrequested version bump (keep `6.7.4`), and zero unrequested commit/push. Complete one full cross-ticket verification & audit gate (`npm test`, `npm run pack:check`, `audit-diff.mjs`, `validate-board.mjs --sync --check-locks`, link integrity, `AGENTS.md < 3,500 B`, CLI lifecycle checks) in terminal ticket `#23`.
- **In Scope**:
  - Run final cross-ticket checks (`npm test`, `npm run pack:check`, `audit-diff.mjs`, `validate-board.mjs`).
  - Tier 2 cross-ticket `/code-review` of full diff (`git diff`).
  - Update `.agents/memory/sprint/STATE.json`, `SPRINT.md`, `PROGRESS.md`, `HANDOFF.md` to `DONE` / `complete`.
- **Out of Scope / Do-Not-Touch**:
  - Do NOT bump `package.json`, create git tags, commit, or push without explicit user authorization.
  - Do NOT add new features or speculative refactors (only fix concrete defects found during final audit, if any).

## 2. User Flow & Ordered Execution Steps
- **Happy Path Flow**: Run all verification gates once on final working tree → Tier 2 review passes (`APPROVE` or `APPROVE WITH NITS`) → mark `#23` `done` and `boardStatus: "DONE"` via `validate-board.mjs --sync` → update `PROGRESS.md` and `HANDOFF.md` → present concise final summary + deferred `OQ-001` (manual `~/.agents/skills/` cleanup) & `OQ-002` (optional version bump `6.8.0` / commit authorization).
- **Edge & Failure Flows**: If any check fails (`ERR-004`), fix root cause cleanly (never weaken assertions), re-run only impacted checks + final gate, and stop if 3 attempts fail.
- **Execution Checklist**:
  - [x] Step 1: Run `npm test && npm run pack:check && node .agents/skills/implement/scripts/audit-diff.mjs` and verify exit `0`. Confirm `package.json` version is still `6.7.4` and `AGENTS.md` is `< 3,500` bytes.
  - [x] Step 2: Run a Tier 2 cross-ticket `/code-review` across `git status -sb` and `git diff` verifying hook security (`force_ask`, unconditional secret redaction), CLI manifest parity (`.agents/session-start.cjs` packed & cleaned), `INV-006` subagent isolation (`send_message`), and zero quality reduction.
  - [x] Step 3: Populate §7 in `#23`, set `#23` `done` + `acceptance[].passes: true` + concrete `evidence` + `reviewVerdict` in `STATE.json`, run `validate-board.mjs .agents/memory/sprint/STATE.json --sync --check-locks` (drop `--check-locks` only if `STATE.json` is untracked) and `validate-board.mjs .agents/memory/sprint/SPRINT.md --spec=.agents/memory/specs/antigravity-v2-alignment.md`.
  - [x] Step 4: Append final row to `PROGRESS.md`, update `HANDOFF.md` to `complete`, and report exact commands, exit codes, and deferred `OQ-001`/`OQ-002` (asking before any commit or version bump).

## 3. UI / UX & Anti-Slop Visual Spec
`N/A — no UI`.

## 4. Upstream Contracts, Reusable Assets & Exact File Touchpoints
- **Upstream Contracts Consumed**: `#15`–`#22` completed §7 proofs and `Downstream Contracts`.
- **Reusable Codebase Assets (`path:symbol`)**: `.agents/skills/implement/scripts/audit-diff.mjs`, `.agents/skills/to-tickets/scripts/validate-board.mjs`.
- **Config & Structured Logger Seams**: `N/A — terminal verification ticket`.
- **Callers Checked (`rg -n`)**: Full diff + `git status -sb`.

### Exact File Touchpoints
| Action | File Path | Symbols / Exports | Responsibility |
| :--- | :--- | :--- | :--- |
| `MODIFY` | `.agents/memory/sprint/STATE.json` | `tickets[#23]`, `boardStatus` | Mark `#23` `done` and `boardStatus: "DONE"` with evidence |
| `MODIFY` | `.agents/memory/sprint/SPRINT.md` | Synced via `--sync` | Mirror `DONE` status |
| `MODIFY` | `.agents/memory/sprint/PROGRESS.md` | Final row | Record sprint completion evidence |
| `MODIFY` | `.agents/memory/sprint/HANDOFF.md` | Complete state | Summarize evidence & deferred `OQ-001`/`OQ-002` |

## 5. Contracts, Invariants & Error Matrix
- **Public Seam**: `npm test && npm run pack:check`, `audit-diff.mjs`, `validate-board.mjs`.
- **Invariants**: `INV-005` (`6.7.4` lockstep, zero test tampering), `ERR-004` (invalid frontmatter / broken links fail gate).

| Surface / Field | Type, Bounds & Format | Error Condition (`ERR-###`) | Status / Exit Code & Recovery |
| :--- | :--- | :--- | :--- |
| `npm test && npm run pack:check` | Exit `0` | Any test or pack failure (`ERR-004`) | Fix root cause; never skip tests |
| `audit-diff.mjs` | Exit `0` | Secret/mock/tampering hit | Remediate finding before `DONE` |
| `validate-board.mjs` | Exit `0` | Unsynced status / tampered lock | Reconcile before `DONE` |

## 6. Do-Not-Invent Guards & Acceptance Criteria
- **Do-Not-Invent**: Never mark `DONE` with failing tests, skipped assertions, or placeholder evidence. Never commit/push/bump version unrequested.
- **Verification Command**: `npm test && npm run pack:check`
- [x] `AC-01`: **WHEN** `npm test && npm run pack:check` and `node .agents/skills/implement/scripts/audit-diff.mjs` run on the final working tree, **ALL** commands **SHALL** exit `0` with zero secret, mock, or test-tampering findings (`REQ-009`, `INV-005`, `DEC-009`).
- [x] `AC-02`: **WHEN** `validate-board.mjs` validates `STATE.json` and `SPRINT.md --spec=.agents/memory/specs/antigravity-v2-alignment.md`, **THE** validator **SHALL** exit `0` with `boardStatus: 'DONE'` and zero unresolved locked-decision diffs (`REQ-009`, `ERR-004`, `DEC-009`).
- [x] `AC-03`: **WHEN** the sprint completes, `package.json` version **SHALL** remain `'6.7.4'`, no unrequested git commit/push **SHALL** occur, and `HANDOFF.md` **SHALL** summarize exact evidence plus deferred `OQ-001`/`OQ-002` (`REQ-009`, `INV-005`, `DEC-009`).

## 7. Completion Proof & Downstream Contracts
- **Post-Ticket Review**: `APPROVE` (Tier 2 cross-ticket review of `5d12cd62..HEAD`; 0 `🔴`/`🟡`, 2 `🟢` nits: `STATUS_RANK` own-key check and `AGENTS.md` `17 B` headroom; `ASM-001` optional live subagent smoke noted) | **Commit SHA**: `uncommitted`
- **Verification Output**: `npm test -> exit 0 (22/22 pass, 0 fail, 0 skipped); npm run pack:check -> exit 0 (86 files, session-start.cjs 7.4kB); audit-diff.mjs -> exit 0 (3 files); pkg.version=6.7.4; runtimeDeps=0; AGENTS.md=3483B; #15-#22 §7_filled_and_done=true`
- **Downstream Contracts**: `None` (terminal sprint ticket — sprint `antigravity-v2-alignment` `DONE`).
- [x] Ran `node .agents/skills/to-tickets/scripts/validate-board.mjs .agents/memory/sprint/STATE.json --sync --check-locks`
