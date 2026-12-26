# Ticket #28: Bump Version to `6.8.0` Lockstep, Tier 2 Audit & Sprint Handover

- **Wave**: `Wave 4` | **Size**: `S` | **Risk Tier**: `Tier 2` | **Quality Tier**: `production`
- **Status**: `done`
- **Blocked by**: `#27` | **Unblocks**: `None`
- **External blocker**: `None`
- **Spec / DDR**: `.agents/memory/specs/ui-ux-design-system.md`, `.agents/memory/discovery/ui-ux-design-system.md`
- **Source Requirements**: `REQ-008` | **Source Decisions**: `DEC-009` | **Traceability**: `INV-004`, `ERR-002`

## 1. Outcome, Scope & Settled Decisions (Verbatim From `/grill-me` / DDR)
- **Demoable Outcome**: `@rafaelghif/aac-core` is cleanly bumped to **`6.8.0`** in lockstep across every release manifest/installer/doc (capturing both `antigravity-v2-alignment` and `ui-ux-design-system` in `CHANGELOG.md`), verified end-to-end with Tier 2 review, tarball check, `audit-diff.mjs`, and `boardStatus: 'DONE'`.
- **Settled Decisions Carried Through**:
  - `DEC-009`: Plan minor version bump to `6.8.0` in lockstep across `package.json`, `bin/cli.mjs`, `install.sh`, `install.ps1`, `README.md`, `CHANGELOG.md`, `SECURITY.md`, and `CONTEXT.md`. Do NOT commit, tag, or push without explicit user authorization.
- **Out of Scope**: Zero unrequested `git commit`, `git tag`, or `git push`.

## 2. User Flow & Ordered Execution Steps
- [x] Step 1: Bump `6.7.4 → 6.8.0` across `package.json`, `bin/cli.mjs`, `install.sh`, `install.ps1`, `README.md`, `SECURITY.md`, `CONTEXT.md`, and add concise `6.8.0` release notes to `CHANGELOG.md`.
- [x] Step 2: Run `npm test && npm run pack:check && node .agents/skills/implement/scripts/audit-diff.mjs` confirming exit `0`, `.agents/skills/ui-ux-design/` packed inside tarball, and zero runtime dependencies.
- [x] Step 3: Perform Tier 2 cross-ticket `/code-review`, mark `#28` `done` & `boardStatus: "DONE"` via `validate-board.mjs --sync --check-locks`, update `PROGRESS.md` & `HANDOFF.md`, and report exact commands/exit codes + deferred `OQ-001` (awaiting user auth to commit/tag/push).

## 3. UI / UX & Anti-Slop Visual Spec
`N/A — release lockstep & verification.`

## 4. Upstream Contracts, Reusable Assets & Exact File Touchpoints
- **Upstream Contracts Consumed**: `#27` (green 21-skill suite & docs).
- **Reusable Codebase Assets**: `.agents/skills/implement/scripts/audit-diff.mjs`, `.agents/skills/to-tickets/scripts/validate-board.mjs`.

### Exact File Touchpoints
| Action | File Path | Responsibility |
| :--- | :--- | :--- |
| `MODIFY` | `package.json`, `bin/cli.mjs`, `install.sh`, `install.ps1`, `README.md`, `CHANGELOG.md`, `SECURITY.md`, `CONTEXT.md` | Atomic lockstep bump to `6.8.0` |
| `MODIFY` | `.agents/memory/sprint/{STATE.json,SPRINT.md,PROGRESS.md,HANDOFF.md}` | Close sprint as `DONE` |

## 5. Contracts, Invariants & Error Matrix
- **Invariants**: `INV-004` (`6.8.0` lockstep across all 8 files), `ERR-002` (any mismatch fails `npm test`).

## 6. Do-Not-Invent Guards & Acceptance Criteria
- **Verification Command**: `npm test && npm run pack:check`
- [x] `AC-01`: **WHEN** version lockstep checks run in `npm test`, `package.json`, `bin/cli.mjs`, `install.sh`, `install.ps1`, `README.md`, `CHANGELOG.md`, `SECURITY.md`, and `CONTEXT.md` **SHALL** all match `6.8.0` with exit `0`.
- [x] `AC-02`: **WHEN** `npm test && npm run pack:check`, `audit-diff.mjs`, and `validate-board.mjs` run on the final tree, **ALL** **SHALL** exit `0` with `.agents/skills/ui-ux-design/` packed in the tarball and `boardStatus: 'DONE'`.

## 7. Completion Proof & Downstream Contracts
- **Post-Ticket Review**: `APPROVE` (Tier 2 cross-ticket `/code-review`: security, concurrency, architecture, zero unsafe HTML/secrets, zero runtime deps, lockstep `6.8.0`) | **Commit SHA**: `uncommitted (awaiting user auth for commit/tag/push)`
- **Verification Output**: `npm test` (`task-657` `exit 0`, `23/23 pass`, `0 fail`, `18.3s`), `npm run pack:check` (`exit 0`, `92 files`, `173.3 kB`, unpacked `508.5 kB`, all 6 `.agents/skills/ui-ux-design/**` files packed), `audit-diff.mjs` (`PASS: 28 files, 0 violations`), `ZERO_STALE_6_7_4=OK`, `NO_UNSAFE_HTML_EXAMPLES=OK`, `{ version: '6.8.0', deps: 0, devDeps: 0 }`.
- **Downstream Contracts**: `None` (terminal sprint ticket — `6.8.0` ready for user-authorized commit/tag/push; deferred `OQ-001`: optional live `/browser` before/after UI smoke test).
- [x] Ran `node .agents/skills/to-tickets/scripts/validate-board.mjs .agents/memory/sprint/STATE.json --sync --check-locks`
