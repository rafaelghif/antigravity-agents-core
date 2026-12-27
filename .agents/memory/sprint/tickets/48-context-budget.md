# Ticket #48: Measure context cost without losing decisions

- **Wave**: `Wave 2` | **Type**: chore | **Slice**: vertical | **Risk Tier**: Tier 1 | **Size**: M
- **Status**: `blocked`
- **Blocked by**: `#39`
- **External blocker**: None
- **Spec / DDR**: .agents/memory/specs/production-quality.md, .agents/memory/discovery/production-quality.md
- **Source Requirements**: REQ-027 | **Source Decisions**: DEC-027

## 1. Outcome and settled decisions carried through
DEC-027 — Read the brief first, expand only unresolved references and compare equivalent sessions. Rejected option — Counting disk bytes as billed tokens or dropping constraints to optimize cost.

Out of scope — release actions, unrelated rewrites, new production dependencies and live customer data.

## 2. User flow and ordered steps
Given cold start and compacted resume, when the same ticket is resumed before and after compaction, then compare input bytes, repeated reads and available host token measurements while preserving decisions, blockers and pending evidence. When host counters are unavailable or extra MCP tools are enabled, then label estimates and separate active rules, customization metadata and on-demand files.

- [ ] Step 1 — Red — Replay #49 on a fresh session and after /compact. Record input bytes and repeated reads. Compare exact locked criteria and stale evidence against the original brief. Capture the baseline gap or mark it unverified.
- [ ] Step 2 — Green — Read the brief first, expand only unresolved references and compare equivalent sessions. Apply the change at .agents/skills/implement/SKILL.md:31.
- [ ] Step 3 — Review — label estimates and separate active rules, customization metadata and on-demand files. Compare both outcomes and retain only the smallest effective guidance.

## 3. UI and UX
N/A — no screen changes.

## 4. Upstream contracts and Exact File Touchpoints
**Reusable Codebase Assets**: .agents/skills/implement/SKILL.md:31 and .agents/skills/handoff/SKILL.md:18–19. Preserve the existing cold start and compacted resume contract. Use the bounded selection from #39.

- EDIT .agents/skills/handoff/SKILL.md
- EDIT .agents/skills/implement/SKILL.md
- EDIT docs/agents/antigravity-platform.md
- EDIT .agents/skills/perf-audit/SKILL.md

## 5. Error matrix
host counters are unavailable or extra MCP tools are enabled → label estimates and separate active rules, customization metadata and on-demand files. Missing artifacts remain unverified. Preserve existing safety and lock semantics.

## 6. Do-Not-Invent and acceptance
No inferred pass from matching prose. Inspect the actual artifact.
- [ ] AC-01 WHEN the same ticket is resumed before and after compaction, THE system SHALL compare input bytes, repeated reads and available host token measurements while preserving decisions, blockers and pending evidence
- [ ] AC-02 WHEN host counters are unavailable or extra MCP tools are enabled, THE system SHALL label estimates and separate active rules, customization metadata and on-demand files

## 7. Completion proof
Focused case — Replay #49 on a fresh session and after /compact. Record input bytes and repeated reads. Compare exact locked criteria and stale evidence against the original brief.

**Verification Command**: `npm test && npm run eval:smoke && npm run pack:check`

Record observed results, negative control and remaining limitations. Run audit-diff and in-session review. Update STATE.json and sync.
