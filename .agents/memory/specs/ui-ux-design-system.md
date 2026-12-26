# Spec: Modern UI/UX Design Skill & Anti-Slop Workflow

- **Status**: `ready-for-tickets`
- **Feature Slug**: `ui-ux-design-system`
- **DDR / PRD Source**: `.agents/memory/discovery/ui-ux-design-system.md`
- **Quality Bar**: `production` (industrial standard; stub/hardcoded/template-slop shortcuts forbidden; inapplicable gates marked `N/A — <reason>`)
- **Verification Command**: `npm test && npm run pack:check`
- **Readiness Verdict**: `READY FOR TICKETS`

---

## 1. Problem, Scope & Non-Goals

- **Problem & Goal**: Generated UIs from AAC currently look ugly, ignore user experience / task flow, default to AI-slop aesthetics, lack WCAG 2.2 AA & Nielsen usability craft, and ship without visual self-critique (`Source: DEC-001..DEC-008`). Deliver a modular `ui-ux-design` skill and upgrade every UI touchpoint across `AGENTS.md`, rules, discovery, spec, ticketing, implementation, review, browsing, and `CONTEXT.md` §4, culminating in `@rafaelghif/aac-core@6.8.0` (`Source: DEC-009`).
- **In Scope**:
  - New `.agents/skills/ui-ux-design/` skill with lean `SKILL.md`, 4 `references/`, and `resources/design-brief-template.md` (`REQ-001`, `REQ-002`, `REQ-003`).
  - Upgrade `.agents/rules/ui-and-dry.md` and concise pointer in `AGENTS.md` (`< 3,500 B`, zero dropped rules) (`REQ-004`).
  - Cross-surface integration into `discover`, `to-spec`, `to-tickets`, `implement`, `code-review`, `review-rubric.md`, `index-project`, `browsing`, and templates (`REQ-005`, `REQ-006`).
  - Update `tests/aac.test.mjs` (`P1-6` 21-skill catalog, negative trigger, contract assertions), `CONTEXT.md`, `README.md`, and `docs/agents/skill-directory.md` (`REQ-007`).
  - Lockstep minor release bump `6.7.4 → 6.8.0` + full Tier 2 final verification (`REQ-008`).
- **Out of Scope**:
  - No new static regex auditor script (`audit-ui.mjs`) — keep lean 4-script architecture (`Source: DEC-007`).
  - No mutation of `~/.agents/skills/` or external global configs.
  - No unrequested `git commit`, `git tag`, or `git push` (`Source: DEC-009`).

### Settled `/grill-me` / DDR Decisions Carried Through (Verbatim)

| ID | Exact User Decision | Rejected Alternative(s) | Impacts |
| :--- | :--- | :--- | :--- |
| `DEC-001` | Add `.agents/skills/ui-ux-design/` (lean + modular `references/`) AND upgrade `ui-and-dry.md`, `discover`, `to-spec`, `to-tickets`, `implement`, `code-review`, `review-rubric.md`, `index-project`, `browsing`, `CONTEXT.md` §4. | Skill only; rule only. | `REQ-001`, `REQ-004`, `REQ-005` |
| `DEC-002` | Cover both Web (React/Next/Vue/Svelte/Astro/HTML/CSS/Tailwind/shadcn) AND Mobile (Flutter/Dart Material 3/Cupertino) with platform-aware references. | Web-only or Flutter-only. | `REQ-002`, `REQ-004` |
| `DEC-003` | Mandatory Design Brief & UX Flow before UI code; STOP and call `ask_question` with 2–3 concrete product-appropriate directions if missing. | Auto-defaulting SaaS template; mandatory ASCII wireframes for trivial 1-component tweaks. | `REQ-001`, `REQ-005` |
| `DEC-004` | Mandatory visual self-critique via `/browser` (or Playwright desktop + mobile screenshots) when dev server/browser available; else static audit + honest blocker note in evidence. | Hard-failing when no browser exists; static-only review. | `REQ-003`, `REQ-006` |
| `DEC-005` | Tighten minor wording in `AGENTS.md` (zero dropped rules, `< 3,500 B`) adding 1 brief pointer to `/ui-ux-design`; expand `ui-and-dry.md` brace-free `globs` (`*.scss`, `*.css`, `app/**`, `tailwind.config.*`, `theme.*`). | Leaving `AGENTS.md` without pointer; raising `3,500 B` cap. | `REQ-004`, `INV-001`, `NFR-001` |
| `DEC-006` | Contextual anti-AI-slop by product type: operational/SaaS allows ultra-legible sans (`Geist`, `Plus Jakarta Sans`, `Inter`, `DM Sans`) with crisp scale/contrast/`tabular-nums`; marketing/landing requires expressive font pairings; universally ban default purple/indigo gradients, card-in-card nesting, excessive glassmorphism, decorative emojis, AI cliché copy; include Do vs Don't examples. | Global Inter/Roboto ban; vague suggestions without bans. | `REQ-002`, `REQ-004` |
| `DEC-007` | Modular progressive disclosure: `SKILL.md` + 4 `references/` (`ux-flow-and-heuristics.md`, `visual-craft-and-tokens.md`, `web-and-flutter-patterns.md`, `visual-critique-checklist.md`) + `resources/design-brief-template.md`; zero new static script. | Monolithic `SKILL.md`; adding `audit-ui.mjs`. | `REQ-001`, `REQ-002`, `REQ-003` |
| `DEC-008` | Natural product-language microcopy (ID/EN — zero stiff translated AI clichés like *"Selamat datang kembali!"*, *"Tingkatkan produktivitas Anda"*, *"Elevate"*, *"Seamless"*, *"Unlock"*) + domain-authentic sample data. | English-only microcopy rules. | `REQ-002`, `REQ-004` |
| `DEC-009` | Plan minor bump `6.7.4 → 6.8.0` in lockstep in closing ticket `#28`; no unrequested commit/tag/push. | Keeping `6.7.4`. | `REQ-008`, `INV-004` |

## 2. Reusable Codebase Assets & Touchpoints (`CONTEXT.md`)

- **Shared UI / Widgets & Tokens to Reuse/Extend**: `N/A — @rafaelghif/aac-core is a Node.js CLI and markdown/hook governance package with no UI layer.`
- **Shared Validators & Contracts**: `tests/aac.test.mjs` (`P1-6`, `P1-7`, `P1-8`, `v6.7.2`, version lockstep at lines `353–380`), `bin/cli.mjs` (`MANAGED_PREFIXES` auto-copies `.agents/skills/**` — verify zero hardcoding).
- **Target Modules & Sibling Callers**:
  - `AGENTS.md`, `.agents/rules/ui-and-dry.md`
  - `.agents/skills/ui-ux-design/**` (new)
  - `.agents/skills/{discover,to-spec,to-tickets,implement,code-review,index-project,browsing}/SKILL.md`
  - `.agents/skills/code-review/references/review-rubric.md`
  - `.agents/skills/index-project/resources/context-template.md`
  - `.agents/skills/to-spec/resources/spec-template.md`
  - `.agents/skills/to-tickets/resources/ticket-template.md`
  - `CONTEXT.md`, `README.md`, `docs/agents/skill-directory.md`, `tests/aac.test.mjs`
  - Lockstep release files (`#28`): `package.json`, `bin/cli.mjs`, `install.sh`, `install.ps1`, `README.md`, `CHANGELOG.md`, `SECURITY.md`, `CONTEXT.md`.

## 3. Domain Model, Invariants, State Machine & Design Diagrams

```mermaid
flowchart LR
    Idx["/index-project\nCONTEXT.md §4 Design Brief"] --> Disc["/discover + /grill-me\nJTBD & Visual Direction"]
    Disc --> Spec["/to-spec\nUX Flow + States + A11y"]
    Spec --> Tkt["/to-tickets\nUI/UX Spec + Real Copy"]
    Tkt --> Ux["/ui-ux-design\nCraft + Web/Flutter Patterns"]
    Ux --> Impl["/implement + ui-and-dry.md\nSemantic Tokens + Code"]
    Impl --> Crit["/browsing or /browser\nDesktop + Mobile Critique"]
    Crit --> Rev["/code-review\nAnti-Slop & WCAG 2.2 AA"]
    Rev -->|"Slop / UX Defect"| Ux
    Rev -->|"APPROVE"| Done["Ticket done"]
```

```mermaid
stateDiagram-v2
    [*] --> BriefCheck
    BriefCheck --> AskDirection: Missing visual direction / flow
    AskDirection --> BriefCheck: User chooses option (ask_question)
    BriefCheck --> ImplementUI: Brief + UX Flow + Tokens confirmed
    ImplementUI --> VisualCritique: Dev server / browser available
    ImplementUI --> StaticAuditFallback: No browser / server
    VisualCritique --> ImplementUI: Slop / contrast / overflow / UX defect
    VisualCritique --> ReviewReady: Desktop + mobile clean
    StaticAuditFallback --> ReviewReady: Static audit + honest blocker note
    ReviewReady --> [*]
```

- **C4 / ERD**: `N/A — markdown governance skills, rules, templates, and docs; no database schema or runtime service.`
- **Sequence Diagram**: Represented cleanly by `flowchart LR` and `stateDiagram-v2` above (pure agent workflow).

| ID | Invariant | Forbidden State / Transition | Enforced By | Source |
| :--- | :--- | :--- | :--- | :--- |
| `INV-001` | `AGENTS.md < 3,500 B` & zero dropped tested invariants | Exceeding `3,500 B` or removing any phrase checked by `P1-6`/`v6.7.2` | `tests/aac.test.mjs` (`P1-6`, `v6.7.2`) | `DEC-005` |
| `INV-002` | Valid skill/rule frontmatter & brace-free `globs` | Unquoted `: `, desc `> 180` chars, total `>= 6,000` chars, `{}` in globs | `tests/aac.test.mjs` (`P1-6`) | `DEC-005`, `ASM-001` |
| `INV-003` | `implement/SKILL.md` free of `invoke_subagent`/`wave-execute`; zero broken markdown links | Accidental mention or dead relative link | `tests/aac.test.mjs` (`P1-7`, `P1-8`) | Existing repo contract |
| `INV-004` | Version lockstep `6.8.0` after `#28` (`6.7.4` until `#28`) | Mixed versions across manifest/installers/docs | `tests/aac.test.mjs` (version lockstep test) | `DEC-009` |

| State | Allowed Transitions | Forbidden Transitions | Trigger / Guard |
| :--- | :--- | :--- | :--- |
| `BriefCheck` | `AskDirection`, `ImplementUI` | Jumping to UI code when visual direction is absent | `ui-ux-design` Decision tree + `ui-and-dry.md` §1 |
| `ImplementUI` | `VisualCritique`, `StaticAuditFallback` | Marking `done` with zero visual or static critique | `implement/SKILL.md` + `code-review` rubric |

- **UI States (in generated apps)**: loading (layout-matching skeleton), empty (domain copy + 1 primary CTA), validation error (inline `aria-describedby` / `errorText`), server/offline error (clear recovery + retry), disabled/in-flight (prevent double submit), responsive (320px/mobile → desktop + 400% reflow).

## 4. Functional Requirements & Acceptance Criteria

| ID | Requirement | Given / When / Then | Priority | Source |
| :--- | :--- | :--- | :---: | :--- |
| `REQ-001` | Create modular `.agents/skills/ui-ux-design/` with lean `SKILL.md` (`## Decision tree`, negative trigger `<= 180` chars) and `resources/design-brief-template.md`. | **Given** a UI task, **when** `/ui-ux-design` loads, **then** it gates on Design Brief & UX Flow, stops via `ask_question` with 2–3 directions when missing, and routes cleanly to `references/`. | `must` | `DEC-001`, `DEC-003`, `DEC-007` |
| `REQ-002` | Author `references/ux-flow-and-heuristics.md`, `references/visual-craft-and-tokens.md`, and `references/web-and-flutter-patterns.md`. | **Given** Web or Flutter UI work, **when** the agent reads the relevant reference, **then** it gets JTBD/IA/layout matrix, Nielsen 10 heuristics, WCAG 2.2 AA (`24x24`/`44x44`, Focus Not Obscured, Dragging alt, Redundant Entry, persistent labels), contextual font pairings, `oklch`/semantic tokens, Do vs Don't anti-slop examples, and natural ID/EN microcopy rules. | `must` | `DEC-002`, `DEC-006`, `DEC-007`, `DEC-008` |
| `REQ-003` | Author `references/visual-critique-checklist.md`. | **Given** a completed UI edit, **when** running verification, **then** it directs desktop + mobile `/browser` or Playwright screenshot critique (contrast, hierarchy, alignment, overflow, states, AI-slop check) or static audit + honest blocker note when unavailable. | `must` | `DEC-004`, `DEC-007` |
| `REQ-004` | Upgrade `.agents/rules/ui-and-dry.md` (brace-free expanded `globs`, WCAG 2.2 AA, Nielsen heuristics, contextual typography, semantic tokens, ID/EN natural copy, visual critique gate) and add concise `/ui-ux-design` pointer in `AGENTS.md` (`< 3,500 B`). | **Given** any UI/CSS/Tailwind/theme/app edit, **when** rules load, **then** `ui-and-dry.md` activates automatically and `AGENTS.md` stays `< 3,500 B` with zero dropped rules. | `must` | `DEC-005`, `DEC-006`, `DEC-008` |
| `REQ-005` | Upgrade `discover`, `to-spec`, `to-tickets`, `index-project` + templates (`context-template.md`, `spec-template.md`, `ticket-template.md`) for Design Brief, UX Flow, States, and bilingual realistic copy. | **Given** a UI feature moving through discovery → spec → tickets, **when** templates/skills execute, **then** each preserves Design Brief, layout/density, real copy, states, and WCAG 2.2 AA explicitly. | `must` | `DEC-001`, `DEC-003`, `DEC-008` |
| `REQ-006` | Upgrade `implement`, `code-review`, `review-rubric.md`, and `browsing` for mandatory visual self-critique (or static fallback + honest blocker note) and anti-slop/WCAG 2.2 AA scoring. | **Given** a UI diff, **when** `/implement` or `/code-review` finishes, **then** visual critique evidence (or honest blocker note) and UX/anti-slop checks are enforced. | `must` | `DEC-001`, `DEC-004` |
| `REQ-007` | Update `tests/aac.test.mjs` (`P1-6` 21 skills + negative trigger + new contract test), `CONTEXT.md`, `README.md`, and `docs/agents/skill-directory.md`. | **Given** `npm test && npm run pack:check`, **when** executed, **then** all 21 skills, links, `AGENTS.md < 3,500 B`, and tarball contents pass (`exit 0`). | `must` | `DEC-001`, `DEC-005`, `DEC-007` |
| `REQ-008` | Bump version `6.7.4 → 6.8.0` in lockstep across all release manifests/docs in `#28` and run final Tier 2 cross-ticket verification. | **Given** `#24`–`#27` are `done`, **when** `#28` completes, **then** `package.json`, `bin/cli.mjs`, `install.sh`, `install.ps1`, `README.md`, `CHANGELOG.md`, `SECURITY.md`, and `CONTEXT.md` all report `6.8.0` and all tests/pack/audit pass (`exit 0`). | `must` | `DEC-009` |

## 5. Non-Functional & Performance Optimization Budgets

| ID | Attribute | Budget / Target | Optimization Strategy | Measurement Method | Behavior When Exceeded | Source |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `NFR-001` | `AGENTS.md` size | Strictly `< 3,500` UTF-8 bytes | Tighten redundant wording; keep depth in `ui-ux-design/references/` | `tests/aac.test.mjs` (`P1-6`, `v6.7.2`) | Fail test (`exit 1`) | `DEC-005` |
| `NFR-002` | Skill descriptions budget | Each `<= 180` chars; total 21 skills `< 6,000` chars | Concise trigger + 1-clause negative trigger | `tests/aac.test.mjs` (`P1-6`) | Fail test (`exit 1`) | `ASM-001` |
| `NFR-003` | Rule size & `npm` deps | Each rule `< 24,000 B`; `0` runtime npm deps | Progressive disclosure in `references/`; markdown only | `tests/aac.test.mjs` + `package.json` | Fail test (`exit 1`) | Repo invariant |

## 6. Security, Credential Hygiene & Abuse Cases

| ID | Threat / Control Area | Rule | Verification | Source |
| :--- | :--- | :--- | :--- | :--- |
| `SEC-001` | Untrusted UI/design links & scripts | Zero hardcoded secrets, zero external CDN/tracking snippets, zero `dangerouslySetInnerHTML`/XSS guidance in examples | `audit-diff.mjs` + review | Repo security policy |
| `SEC-002` | `browsing` / `/browser` localhost & allowlist | Keep domain allowlist note intact when expanding `browsing/SKILL.md` for visual critique | `code-review` + `tests/aac.test.mjs` | Existing `browsing` contract |

## 7. Configurability, Logging, API Contract & Persistence

- **Config Contract**: `N/A — markdown governance skills/rules; version lockstep 6.8.0 in #28`.
- **Logging & Audit Contract**: `N/A — no runtime logger added`.
- **API Contract & Schema Compatibility**: `N/A — zero API/DB changes`.
- **Persistence & Migrations**: `N/A — zero DB changes; .agents/skills/ui-ux-design/ automatically tracked by bin/cli.mjs MANAGED_PREFIXES`.

| ID | Condition | Status / Code | Recovery Behavior | Source |
| :--- | :--- | :--- | :--- | :--- |
| `ERR-001` | Broken relative markdown link or invalid frontmatter | `npm test` `exit 1` (`P1-6` / `P1-7`) | Fix link/YAML before marking ticket `done` | `INV-002`, `INV-003` |
| `ERR-002` | Mismatched version across release files in `#28` | `npm test` `exit 1` (lockstep check) | Sync all 8 version locations to `6.8.0` | `INV-004`, `DEC-009` |

## 8. Resilience, Rollout, Observability & Test Strategy

- **Failure Modes**: `N/A — pure documentation/skill package`.
- **Rollout, Feature-Flag, Canary & Rollback SOP**: Standard minor npm release (`6.8.0`) once user explicitly authorizes commit/tag/push; rollback via previous pinned version `npx @rafaelghif/aac-core@6.7.4`.
- **Observability (SLI/SLO & Runbook)**: `N/A — non-service CLI package`.
- **Public Seams & Test Matrix**: `tests/aac.test.mjs` (`P1-6` catalog/frontmatter/globs/desc caps, `P1-7` relative links, `P1-8` workflow invariants, version lockstep, new `ui-ux-design-system` contract checks), `npm run pack:check` tarball check, `audit-diff.mjs`.

## 9. Traceability Matrix

| Source ID | Related IDs covered by the same check | Ticket(s) | Public Seam | Test(s) |
| :--- | :--- | :--- | :--- | :--- |
| `REQ-001` | `NFR-002`, `SEC-001`, `ERR-001` | `#24` | `.agents/skills/ui-ux-design/SKILL.md`, `resources/` | `tests/aac.test.mjs` (`P1-6`, `P1-7`, `ui-ux`) |
| `REQ-002` | `NFR-003`, `SEC-001` | `#24` | `.agents/skills/ui-ux-design/references/*` | `tests/aac.test.mjs` (`P1-7`, `ui-ux`) |
| `REQ-003` | `SEC-002` | `#24` | `.agents/skills/ui-ux-design/references/visual-critique-checklist.md` | `tests/aac.test.mjs` (`P1-7`, `ui-ux`) |
| `REQ-004` | `INV-001`, `INV-002`, `NFR-001`, `NFR-003` | `#25` | `AGENTS.md`, `.agents/rules/ui-and-dry.md` | `tests/aac.test.mjs` (`P1-6`, `v6.7.2`, `ui-ux`) |
| `REQ-005` | `INV-003`, `ERR-001` | `#26` | `discover`, `to-spec`, `to-tickets`, `index-project` + templates | `tests/aac.test.mjs` (`P1-6`, `P1-7`, `P1-8`, `ui-ux`) |
| `REQ-006` | `INV-003`, `SEC-002` | `#26` | `implement`, `code-review`, `review-rubric.md`, `browsing` | `tests/aac.test.mjs` (`P1-6`, `P1-8`, `ui-ux`) |
| `REQ-007` | `INV-002`, `INV-003`, `NFR-002`, `ERR-001` | `#27` | `tests/aac.test.mjs`, `CONTEXT.md`, `README.md`, `docs/agents/skill-directory.md` | `npm test && npm run pack:check` |
| `REQ-008` | `INV-004`, `ERR-002` | `#28` | `package.json`, `bin/cli.mjs`, `install.*`, `README.md`, `CHANGELOG.md`, `SECURITY.md`, `CONTEXT.md` | `npm test && npm run pack:check`, `audit-diff.mjs`, `validate-board.mjs` |

## 10. Production Readiness Definition & Open Questions

- [x] Every requirement, invariant, NFR, security, and error rule maps to a source, seam, and test in §9.
- [x] Existing validators, templates, and callers are verified from source.
- [x] Zero blocking `OQ-###` remain (`Readiness Verdict: READY FOR TICKETS`).

| ID | Type | Statement | Impact | Owner | Resolution | Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `ASM-001` | `assumption` | Total 21 skill descriptions remain `< 6,000` chars | `P1-6` | Agent | Checked in `#27` | `assumed` |
| `ASM-002` | `assumption` | Expanded `ui-and-dry.md` globs stay brace-free and `< 24 KB` | `P1-6` | Agent | Checked in `#25`/`#27` | `assumed` |
| `OQ-001` | `question` | Optional live before/after `/browser` UI smoke test post-`#28` | Non-blocking | User | Deferred post-sprint | `open` |
