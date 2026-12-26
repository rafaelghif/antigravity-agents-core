# Ticket #18: CLI-Portable `release-audit` Rule & Hide Deprecated `wave-execute`

- **Wave**: `Wave 1` | **Size**: `S` | **Risk Tier**: `Tier 1` | **Quality Tier**: `production`
- **Status**: `done`
- **Blocked by**: `None` | **Unblocks**: `#20, #22`
- **External blocker**: `None`
- **Spec / DDR**: `.agents/memory/specs/antigravity-v2-alignment.md`, `.agents/memory/discovery/antigravity-v2-alignment.md`
- **Source Requirements**: `REQ-004` | **Source Decisions**: `DEC-004` | **Traceability**: `INV-003`

## 1. Outcome, Scope & Settled Decisions (Verbatim From `/grill-me` / DDR)
- **Demoable Outcome**: `.agents/rules/release-audit.md` works across Antigravity App, IDE, AND `agy` CLI (which does not support `@`-rule mentions), and deprecated `.agents/skills/wave-execute/SKILL.md` is hidden from the `/` slash menu via official `disable-slash-command: true` without deleting its backward-compatible folder.
- **Settled Decisions Carried Through (DO NOT DROP OR PARAPHRASE)**:
  - `DEC-004`: Change `.agents/rules/release-audit.md` frontmatter from `trigger: manual` to `trigger: model_decision` so it works across Antigravity App, IDE, AND `agy` CLI (which does not support `@`-rule mentions). Set `disable-slash-command: true` on deprecated `.agents/skills/wave-execute/SKILL.md` so it stays backward-compatible for existing tests and explicit legacy docs without cluttering the `/` slash menu.
- **In Scope**:
  - `.agents/rules/release-audit.md` frontmatter + activation note line.
  - `.agents/skills/wave-execute/SKILL.md` frontmatter (`disable-slash-command: true`).
  - `tests/aac.test.mjs` (`P1-6`) assertions.
- **Out of Scope / Do-Not-Touch**:
  - Do NOT delete `.agents/skills/wave-execute/` directory.
  - Do NOT remove or shorten any of the 7 audit items or `Supply chain evidence` section in `release-audit.md`.
  - Do NOT edit other skills' descriptions (ticket `#20`).

## 2. User Flow & Ordered Execution Steps
- **Happy Path Flow**: User in `agy` CLI asks for a pre-release or supply-chain audit → Antigravity discovers `release-audit.md` via `trigger: model_decision` and loads it on demand. Opening `/` slash menu no longer shows deprecated `/wave-execute`.
- **Edge & Failure Flows**: Any future edit reintroducing `trigger: manual` on `release-audit.md` or removing `disable-slash-command: true` on `wave-execute` fails `npm test`.
- **Execution Checklist**:
  - [x] Step 1: Edit `.agents/rules/release-audit.md`: change `trigger: manual` → `trigger: model_decision`; refine `description` (keep crisp, trigger on pre-release, production readiness, supply-chain, or CVE/SBOM audits); update line 8 blockquote from ``Activation: `trigger: manual`...`` to ``Activation: `trigger: model_decision` (works in App, IDE, and `agy` CLI).``. Keep all 7 items and `## Supply chain evidence` untouched.
  - [x] Step 2: Edit `.agents/skills/wave-execute/SKILL.md`: add `disable-slash-command: true` in YAML frontmatter (keep `name`, `description`, and body unchanged).
  - [x] Step 3: Add focused assertions in `tests/aac.test.mjs` (`P1-6`) verifying `release-audit.md` uses `trigger: model_decision` (and zero rules in `.agents/rules/` use CLI-dead `trigger: manual` without explicit justification) and `wave-execute/SKILL.md` sets `disable-slash-command: true`. Run `npm test && node .agents/skills/implement/scripts/audit-diff.mjs`.

## 3. UI / UX & Anti-Slop Visual Spec
`N/A — no UI`.

## 4. Upstream Contracts, Reusable Assets & Exact File Touchpoints
- **Upstream Contracts Consumed**: `None` (`Wave 1`).
- **Reusable Codebase Assets (`path:symbol`)**: `tests/aac.test.mjs:readFrontmatter,frontmatterValue`.
- **Config & Structured Logger Seams**: `N/A — declarative Markdown frontmatter`.
- **Callers Checked (`rg -n`)**: `AGENTS.md` (references `release-audit.md`), `.agents/skills/research/SKILL.md` (links `../../rules/release-audit.md#supply-chain-evidence`), `tests/aac.test.mjs` (`P0-1`, `P1-6`, `P1-7`).

### Exact File Touchpoints
| Action | File Path | Symbols / Exports | Responsibility |
| :--- | :--- | :--- | :--- |
| `MODIFY` | `.agents/rules/release-audit.md` | YAML `trigger`, line 8 note | Enable CLI + App + IDE progressive disclosure |
| `MODIFY` | `.agents/skills/wave-execute/SKILL.md` | YAML `disable-slash-command` | Hide deprecated skill from `/` menu |
| `MODIFY` | `tests/aac.test.mjs` | `P1-6` | Lock in `model_decision` and `disable-slash-command: true` |

## 5. Contracts, Invariants & Error Matrix
- **Public Seam**: Antigravity rule/skill YAML frontmatter (`docs/rules.md`, `docs/skills.md`).
- **Invariants**: `INV-003` (zero CLI-dead active rule triggers; valid relative links), repo `INV-004` (`release-audit.md < 24,000 B`).

| Surface / Field | Type, Bounds & Format | Error Condition | Status / Exit Code & Recovery |
| :--- | :--- | :--- | :--- |
| `release-audit.md` `trigger` | `model_decision` | `manual` (unsupported in CLI) | Caught by `P1-6` (`exit 1`) |
| `wave-execute` `disable-slash-command` | `true` (boolean) | Missing/false | Caught by `P1-6` (`exit 1`) |

## 6. Do-Not-Invent Guards & Acceptance Criteria
- **Do-Not-Invent**: Do not use `disable-model-invocation` (not in Antigravity's official `docs/skills.md` table). Do not delete `wave-execute/`.
- **Verification Command**: `npm test && npm run pack:check`
- [x] `AC-01`: **WHEN** `.agents/rules/release-audit.md` is inspected, **THE** frontmatter **SHALL** declare `trigger: model_decision` and retain all 7 audit sections plus `Supply chain evidence` unchanged (`REQ-004`, `INV-003`, `DEC-004`).
- [x] `AC-02`: **WHEN** `.agents/skills/wave-execute/SKILL.md` is inspected, **THE** frontmatter **SHALL** set `disable-slash-command: true` while keeping the skill directory and backward-compatibility guide intact (`REQ-004`, `INV-003`, `DEC-004`).

## 7. Completion Proof & Downstream Contracts
- **Post-Ticket Review**: `Tier 1 APPROVE` | **Commit SHA**: `uncommitted`
- **Verification Output**: `npm test && npm run pack:check && audit-diff.mjs -> exit 0 (21/21 pass)`
- **Downstream Contracts**: `wave-execute` frontmatter frozen for `#20`; `release-audit.md` `model_decision` documented in `#22`.
- [x] Ran `node .agents/skills/to-tickets/scripts/validate-board.mjs .agents/memory/sprint/STATE.json --sync --check-locks`
