# Ticket #19: Lean Worker Subagents & Optional Cross-Model Tier 2 Review

- **Wave**: `Wave 1` | **Size**: `S` | **Risk Tier**: `Tier 1` | **Quality Tier**: `production`
- **Status**: `done`
- **Blocked by**: `None` | **Unblocks**: `#21, #22`
- **External blocker**: `None`
- **Spec / DDR**: `.agents/memory/specs/antigravity-v2-alignment.md`, `.agents/memory/discovery/antigravity-v2-alignment.md`
- **Source Requirements**: `REQ-005` | **Source Decisions**: `DEC-005` | **Traceability**: `INV-004`, `SEC-004`

## 1. Outcome, Scope & Settled Decisions (Verbatim From `/grill-me` / DDR)
- **Demoable Outcome**: Fast read-only Flash worker subagents (`codebase-investigator`, `verification-runner`) drop inherited default prompt bloat via `excludeDefaultComponents: true` while keeping `send_message` reply capability, and Tier 2 review docs note optional cross-model `@verifier` via `/swarm` while keeping single-agent in-session review as the default.
- **Settled Decisions Carried Through (DO NOT DROP OR PARAPHRASE)**:
  - `DEC-005`: Optimize narrow worker subagents (`codebase-investigator.md`, `verification-runner.md`) with `excludeDefaultComponents: true` and explicit `send_message` in `tools` (preserving `commandExecutionPolicy: sandbox`, `mainAgent: false`, `model: flash`, zero write tools). Add concise guidance in `code-review/SKILL.md` and `adversarial-reviewer.md` for optional cross-model `@verifier` via `/swarm` on Tier 2 diffs while keeping single-agent review as the default.
- **In Scope**:
  - `.agents/agents/codebase-investigator.md`, `.agents/agents/verification-runner.md`.
  - `.agents/agents/adversarial-reviewer.md`, `.agents/skills/code-review/SKILL.md`.
  - `tests/aac.test.mjs` (`P1-6` subagent validation guard).
- **Out of Scope / Do-Not-Touch**:
  - Do NOT edit `description` in `code-review/SKILL.md` (ticket `#20` owns negative triggers).
  - Do NOT make `/swarm` mandatory or disable single-agent delivery.
  - Do NOT add `write_file`/`edit_file` to ANY read-only subagent.

## 2. User Flow & Ordered Execution Steps
- **Happy Path Flow**: Narrow worker subagents run with smaller system prompts and still reply to parent via `send_message`. Tier 2 reviewers remain single-agent by default, with a clear note suggesting optional `/swarm` cross-model `@verifier` when the user explicitly requests independent multi-model review on high-risk diffs.
- **Edge & Failure Flows**: Any subagent setting `excludeDefaultComponents: true` without listing `send_message` in `tools` fails `tests/aac.test.mjs` (prevents silent broken replies).
- **Execution Checklist**:
  - [x] Step 1: Read `.agents/agents/codebase-investigator.md` and `.agents/agents/verification-runner.md` in full. Add `excludeDefaultComponents: true` and `- send_message` under `tools:` in both. Verify the body states concisely how to reply with structured evidence (since default system prompt sections are excluded). Keep `model: flash`, `commandExecutionPolicy: sandbox`, `mainAgent: false`, `subagent: true`, and zero write tools.
  - [x] Step 2: Add a 1–2 sentence optional note in `.agents/skills/code-review/SKILL.md` and `.agents/agents/adversarial-reviewer.md` mentioning `/swarm` with a cross-model `@verifier` for explicitly requested high-stakes Tier 2 audits (App `v2.43.0` also allows choosing a specific Gemini model for subagents), while keeping single-agent in-session review as default.
  - [x] Step 3: Update `tests/aac.test.mjs` (`P1-6`): assert `codebase-investigator.md` and `verification-runner.md` set `excludeDefaultComponents: true` + include `send_message`, assert EVERY subagent with `excludeDefaultComponents: true` includes `send_message`, and assert `codebase-investigator.md` / `verification-runner.md` also exclude `write_file`/`edit_file`. Run `npm test && node .agents/skills/implement/scripts/audit-diff.mjs`.

## 3. UI / UX & Anti-Slop Visual Spec
`N/A — no UI`.

## 4. Upstream Contracts, Reusable Assets & Exact File Touchpoints
- **Upstream Contracts Consumed**: `None` (`Wave 1`).
- **Reusable Codebase Assets (`path:symbol`)**: `tests/aac.test.mjs` (`P1-6` `officialTools`, `readOnlyReviewers`, `reviewTiers`).
- **Config & Structured Logger Seams**: `N/A — Markdown subagent definitions`.
- **Callers Checked (`rg -n`)**: `tests/aac.test.mjs` (`P1-6` lines 1050–1096, `P1-8` line 1205).

### Exact File Touchpoints
| Action | File Path | Symbols / Exports | Responsibility |
| :--- | :--- | :--- | :--- |
| `MODIFY` | `.agents/agents/codebase-investigator.md` | YAML `excludeDefaultComponents`, `tools` | Trim default prompt bloat, keep `send_message` |
| `MODIFY` | `.agents/agents/verification-runner.md` | YAML `excludeDefaultComponents`, `tools` | Trim default prompt bloat, keep `send_message` |
| `MODIFY` | `.agents/agents/adversarial-reviewer.md` | Optional cross-model note | Mention `/swarm` cross-model `@verifier` option |
| `MODIFY` | `.agents/skills/code-review/SKILL.md` | Optional cross-model note (body only) | Mention `/swarm` `@verifier` for explicit high-risk Tier 2 |
| `MODIFY` | `tests/aac.test.mjs` | `P1-6` | Enforce `send_message` + read-only guard on workers |

## 5. Contracts, Invariants & Error Matrix
- **Public Seam**: Antigravity custom subagent YAML frontmatter (`docs/subagents.md`).
- **Invariants**: `INV-004` (`send_message` required when `excludeDefaultComponents: true`), `SEC-004` (only official Antigravity tools; zero write tools on read-only agents).

| Surface / Field | Type, Bounds & Format | Error Condition | Status / Exit Code & Recovery |
| :--- | :--- | :--- | :--- |
| `tools` | Array from `officialTools` | Unknown tool name (can hang runtime) or `write_file`/`edit_file` | Caught by `P1-6` (`exit 1`) |
| `excludeDefaultComponents` | Boolean | `true` without `send_message` in `tools` | Caught by `P1-6` (`exit 1`) |
| Subagent `description` | `21..125` chars | Exceeds `125` chars | Caught by `P1-6` (`exit 1`) |

## 6. Do-Not-Invent Guards & Acceptance Criteria
- **Do-Not-Invent**: Record `ASM-001` in completion notes if live subagent invocation was not exercised in this session. Never touch `readOnlyReviewers`' `model` tiers (`inherit` / `pro`).
- **Verification Command**: `npm test && npm run pack:check`
- [x] `AC-01`: **WHEN** `codebase-investigator.md` and `verification-runner.md` are validated, **BOTH** **SHALL** declare `excludeDefaultComponents: true`, include `send_message` in `tools`, keep `model: flash` and `commandExecutionPolicy: sandbox`, and omit `write_file`/`edit_file` (`REQ-005`, `INV-004`, `DEC-005`).
- [x] `AC-02`: **WHEN** `code-review/SKILL.md` and `adversarial-reviewer.md` are read, **BOTH** **SHALL** document optional cross-model `@verifier` via `/swarm` for Tier 2 diffs while keeping single-agent in-session review as the default (`REQ-005`, `DEC-005`).
- [x] `AC-03`: **WHEN** `tests/aac.test.mjs` inspects all 6 subagents in `.agents/agents/*.md`, **THE** test **SHALL** reject any unknown tool name, any write tool on read-only specialists, and any `excludeDefaultComponents: true` agent missing `send_message` (`SEC-004`, `DEC-005`).

## 7. Completion Proof & Downstream Contracts
- **Post-Ticket Review**: `Tier 1 APPROVE` | **Commit SHA**: `uncommitted`
- **Verification Output**: `npm test && npm run pack:check && audit-diff.mjs -> exit 0 (21/21 pass). Note: ASM-001 (live subagent invocation with excludeDefaultComponents) unexercised in this session.`
- **Downstream Contracts**: Lean worker subagent frontmatter + optional cross-model review guidance documented in `#22`.
- [x] Ran `node .agents/skills/to-tickets/scripts/validate-board.mjs .agents/memory/sprint/STATE.json --sync --check-locks`
