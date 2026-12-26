# Ticket #22: Docs Refresh (`CLI 1.6.4` / `App v2.43.1`), Eval Rubric & Plugin ADR

- **Wave**: `Wave 3` | **Size**: `M` | **Risk Tier**: `Tier 1` | **Quality Tier**: `production`
- **Status**: `done`
- **Blocked by**: `#15, #16, #17, #18, #19, #20` | **Unblocks**: `#23`
- **External blocker**: `None`
- **Spec / DDR**: `.agents/memory/specs/antigravity-v2-alignment.md`, `.agents/memory/discovery/antigravity-v2-alignment.md`
- **Source Requirements**: `REQ-008` | **Source Decisions**: `DEC-001`, `DEC-006`, `DEC-008` | **Traceability**: `NFR-004`

## 1. Outcome, Scope & Settled Decisions (Verbatim From `/grill-me` / DDR)
- **Demoable Outcome**: Documentation matches actual runtime behavior across `CLI 1.6.4` / `App v2.43.1` (including `session-start.cjs`, `AAC_CMD_JSON_PASSTHROUGH_MAX_BYTES`, `force_ask` vs host fail-open nuance, Workspace Trust Restricted Mode, `statusLine ctx %`, Terminal Sandbox + `Deny > Ask > Allow`, manual `~/.agents/skills/` hygiene checklist, and reproducible eval rubric), plus a grounded ADR evaluating Agent Plugin packaging (`plugin.json` / portable `hooks.json` 1.1.0) vs `bin/cli.mjs`.
- **Settled Decisions Carried Through (DO NOT DROP OR PARAPHRASE)**:
  - `DEC-001`: Document host fail-open behavior on user/workspace `PreToolUse` crash/timeout accurately alongside script-level exit-`0` `force_ask` guards.
  - `DEC-006`: Keep `~/.agents/skills/` untouched by package code; document manual workstation collision hygiene checklist.
  - `DEC-008`: Refresh `CONTEXT.md`, `README.md`, and `docs/agents/` against CLI `1.6.4` / App `v2.43.1`, adding Workspace Trust Restricted Mode troubleshooting, `statusLine ctx %`, Terminal Sandbox/`Deny` examples, and a reproducible offline eval rubric + matched headless benchmark guide. Write `.agents/memory/adr/0006-agent-plugin-packaging-evaluation.md` evaluating Agent Plugin packaging (`plugin.json` / portable `hooks.json` 1.1.0) vs `bin/cli.mjs` without migrating the installer in this sprint.
- **In Scope**:
  - `CONTEXT.md`, `README.md`, `docs/agents/antigravity-platform.md`, `docs/agents/skill-directory.md`.
  - Create `.agents/memory/adr/0006-agent-plugin-packaging-evaluation.md`.
- **Out of Scope / Do-Not-Touch**:
  - Do NOT migrate `bin/cli.mjs` to `plugin.json`.
  - Do NOT bump `package.json` or version strings (`6.7.4` lockstep!).
  - Do NOT fabricate live token benchmark numbers — document reproducible eval protocol only.

## 2. User Flow & Ordered Execution Steps
- **Happy Path Flow**: Developer onboarding onto AAC reads accurate host hook limits, diagnoses App `v2.43.0` Workspace Trust Restricted Mode if hooks don't fire, cleans duplicate `~/.agents/skills/` manually if desired, enables `ctx %` in `/config`, and evaluates any future `AGENTS.md` edit using the reproducible eval rubric.
- **Edge & Failure Flows**: Any broken relative link fails `tests/aac.test.mjs` (`P1-7`); any stray version bump fails `INV-005`.
- **Execution Checklist**:
  - [x] Step 1: Update `CONTEXT.md` (§2 env var `AAC_CMD_JSON_PASSTHROUGH_MAX_BYTES`; §5 `.agents/session-start.cjs`; §6 `INV-003` host fail-open vs script fail-closed + `force_ask`, `INV-010` `180`-char skill cap). Keep version `6.7.4`.
  - [x] Step 2: Update `README.md` (add `session-start.cjs`, `force_ask`, JSON passthrough note, `AAC_CMD_JSON_PASSTHROUGH_MAX_BYTES`, Workspace Trust Restricted Mode note, Terminal Sandbox/`Deny` layering, and manual `~/.agents/skills/` collision hygiene tip). Keep version `6.7.4`.
  - [x] Step 3: Update `docs/agents/antigravity-platform.md` (App `v2.43.1` / CLI `1.6.4`, Workspace Trust, `statusLine ctx %`, `force_ask` / host fail-open, `excludeDefaultComponents`, `disable-slash-command`, optional cross-model `/swarm` `@verifier`, reproducible eval rubric: task pass rate, tool calls, total/cache tokens, hook false positives) and `docs/agents/skill-directory.md` (`release-audit.md` `model_decision`, `wave-execute` hidden slash, negative triggers).
  - [x] Step 4: Create `.agents/memory/adr/0006-agent-plugin-packaging-evaluation.md` comparing `plugin.json` + portable `hooks.json` 1.1.0 against `bin/cli.mjs` across `force_ask`, `mergeHooks`, SHA-256 conflict backups (`.aac-new`), Windows compatibility, and clear revisit triggers (decision: keep `bin/cli.mjs` canonical for now).
  - [x] Step 5: Run `npm test && npm run pack:check && node .agents/skills/implement/scripts/audit-diff.mjs` to verify `P1-7` links, `INV-005` version lockstep, and zero extra npm runtime deps (`NFR-004`).

## 3. UI / UX & Anti-Slop Visual Spec
`N/A — no UI`.

## 4. Upstream Contracts, Reusable Assets & Exact File Touchpoints
- **Upstream Contracts Consumed**: `#15` (`session-start.cjs`, `hooks.json`), `#16` (`force_ask`), `#17` (`AAC_CMD_JSON_PASSTHROUGH_MAX_BYTES`, `post-edit` append), `#18` (`release-audit`, `wave-execute`), `#19` (subagents + `/swarm`), `#20` (`INV-010` `180` chars).
- **Reusable Codebase Assets (`path:symbol`)**: Existing ADR style in `.agents/memory/adr/0005-enterprise-strict-git-and-stop-guards.md`; discovery record `.agents/memory/discovery/antigravity-v2-alignment.md`.
- **Config & Structured Logger Seams**: Document `AAC_CMD_JSON_PASSTHROUGH_MAX_BYTES` accurately.
- **Callers Checked (`rg -n`)**: `tests/aac.test.mjs` (`P1-7` link check lines 1097–1123, `README` drift test lines 1778–1995, version lockstep check).

### Exact File Touchpoints
| Action | File Path | Symbols / Exports | Responsibility |
| :--- | :--- | :--- | :--- |
| `MODIFY` | `CONTEXT.md` | §2, §5, §6 | Living index parity with `#15`–`#20` |
| `MODIFY` | `README.md` | Hooks, Config, Troubleshooting | Accurate `force_ask`, JSON passthrough, Workspace Trust, hygiene tip |
| `MODIFY` | `docs/agents/antigravity-platform.md` | Platform ref & eval rubric | CLI `1.6.4` / App `v2.43.1`, Sandbox, `ctx %`, eval rubric |
| `MODIFY` | `docs/agents/skill-directory.md` | Rule/skill catalog | `model_decision`, hidden `wave-execute`, negative triggers |
| `CREATE` | `.agents/memory/adr/0006-agent-plugin-packaging-evaluation.md` | ADR-0006 | Evaluate Agent Plugin packaging vs `bin/cli.mjs` |

## 5. Contracts, Invariants & Error Matrix
- **Public Seam**: Markdown docs & ADR.
- **Invariants**: `NFR-004` (0 runtime deps; `session-start.cjs` packed), repo `INV-005` (`6.7.4` lockstep), `P1-7` (zero broken relative links).

| Surface / Field | Type, Bounds & Format | Error Condition | Status / Exit Code & Recovery |
| :--- | :--- | :--- | :--- |
| Relative markdown links | Valid on-disk paths | Broken link | Caught by `P1-7` (`exit 1`) |
| Version references | `6.7.4` | Unrequested bump | Caught by `INV-005` (`exit 1`) |

## 6. Do-Not-Invent Guards & Acceptance Criteria
- **Do-Not-Invent**: Never invent benchmark scores not actually executed; cite exact measured baselines from `.agents/memory/discovery/antigravity-harness-*.md` clearly marked historical.
- **Verification Command**: `npm test && npm run pack:check`
- [x] `AC-01`: **WHEN** `CONTEXT.md` and `README.md` are checked against code, **BOTH** **SHALL** accurately reflect `.agents/session-start.cjs`, `AAC_CMD_JSON_PASSTHROUGH_MAX_BYTES`, `force_ask` vs host fail-open behavior, `180`-char skill description cap, and version `6.7.4` lockstep (`REQ-008`, `DEC-001`, `DEC-006`, `DEC-008`).
- [x] `AC-02`: **WHEN** `docs/agents/antigravity-platform.md` and `docs/agents/skill-directory.md` are inspected, **BOTH** **SHALL** document CLI `1.6.4` / App `v2.43.1` capabilities (Workspace Trust Restricted Mode, `statusLine ctx %`, Terminal Sandbox + `Deny > Ask > Allow`, manual `~/.agents/skills/` hygiene checklist, and reproducible eval rubric) with zero broken links (`REQ-008`, `DEC-006`, `DEC-008`).
- [x] `AC-03`: **WHEN** `.agents/memory/adr/0006-agent-plugin-packaging-evaluation.md` is read, **IT** **SHALL** compare `plugin.json` / portable `hooks.json` 1.1.0 against `bin/cli.mjs` across `force_ask`, `mergeHooks`, SHA-256 conflict backup, and Windows support, with clear revisit triggers (`REQ-008`, `DEC-008`).

## 7. Completion Proof & Downstream Contracts
- **Post-Ticket Review**: `APPROVE` (Tier 1 in-session; 0 `🔴`/`🟡` findings) | **Commit SHA**: `uncommitted`
- **Verification Output**: `npm test -> exit 0 (22/22 pass, 0 fail, 0 skipped, P1-7 zero broken links, 6.7.4 lockstep); npm run pack:check -> exit 0 (86 files); audit-diff.mjs -> exit 0 (14 files)`
- **Downstream Contracts**: Complete updated documentation & ADR `0006` (keep `bin/cli.mjs` canonical) ready for `#23` final audit.
- [x] Ran `node .agents/skills/to-tickets/scripts/validate-board.mjs .agents/memory/sprint/STATE.json --sync --check-locks`
