# Production quality — 2026-12-27

Read ONLY for resume. Canonical status in STATE.json. Discovery and specification complete. Start #39. No implementation or acceptance evidence yet. #43 depends on #39. Prior notes below are historical.

# Session Handoff: `enterprise-harness-v7`

- **Updated**: `2026-12-26`
- **Base Commit**: `634b4665` (Waves 1–5 `#29`–`#38` committed on `main`; deep pre-release audit remediations applied locally before tagging `v7.0.0`)
- **Active Sprint**: `enterprise-harness-v7` (**`boardStatus: "DONE"`**, `10/10` tickets `done`)
- **Next Action**: Review/commit pre-release audit fixes, wait for green Windows/macOS/Linux CI on `main`, then obtain explicit user authorization before tagging `v7.0.0`, creating the GitHub Release, or publishing to npm / GitHub Packages (`DEC-010`).
- **Completed**:
  - `#29`: `scan-repo.mjs` (`--codemap`, `--write-codemap`, `--check-stale`), `session-start.cjs` (`checkIndexDrift`, `hasProjectManifest`), `index-project/SKILL.md`.
  - `#30`: `harness-config.cjs` (`v1 | v2`), `harness.example.json`, 6 `.agents/harness-presets/*.json`, `bin/cli.mjs` `MANAGED_PREFIXES`.
  - `#31`: `AGENTS.md` slimmed to `2,347` B pure router map.
  - `#32`: `.agents/skills/project-init/SKILL.md` + 4 non-destructive `docs/` templates (`prd`, `architecture`, `schema`, `openapi 3.1`), `P1-6` `21 -> 22`.
  - `#33`: `policy-rules.cjs` (`evaluateSqlMigration`, `evaluateProdConsole`, `evaluateLocalhostUrl`, `remediationForGate`), `post-edit.cjs` drift notices, `stop-quality.cjs` strict `staleIndex`.
  - `#34`: `validate-board.mjs` (`v1 | v2`, `type`, `sliceType`, refs, `initCommand` display-only, `maxTouchpoints` warn, `--check-scope`, enriched `--brief`).
  - `#35`: Aligned `discover`, `to-spec`, `implement`, `code-review`, `review-rubric.md`, and `database-migration` to v7.0 contracts.
  - `#36`: Added `bin/cli.mjs doctor [--target] [--strict] [--json] [--run-init]` (6 symlink-safe checks, `shell: false`, explicit `--run-init`, `<REDACTED>`).
  - `#37`: Added `tests/evals/run-evals.mjs` (`npm run eval:smoke`, 5/5 zero-network scenarios, excluded from npm tarball), dogfooded `.agents/memory/CODEMAP.md`, synced `CONTEXT.md`, `README.md`, and `docs/agents/skill-directory.md` (`22` skills).
  - `#38`: Atomic lockstep bump `6.8.0 -> 7.0.0` across all 8 release anchors, added `CHANGELOG.md` `[7.0.0]` release notes & migration guide, refreshed `CODEMAP.md`, completed Tier 2 review (`APPROVE WITH NITS`).
- **Verification**: Deep pre-release audit identified Windows `scan-repo.mjs` 8.3 path bug, `git-guard.cjs` bypasses, `policy-rules.cjs` `ReplacementChunks`/secret gaps, symlink/CLI/CI/docs drifts (`CONTRIBUTING.md`, `bug_report.yml`, `SECURITY.md`, `antigravity-platform.md`); fixes applied and re-verified locally (see final verification report).
- **Read Only on Resume**: Run `node .agents/skills/to-tickets/scripts/validate-board.mjs .agents/memory/sprint/STATE.json --resume` (all tickets `done`).
