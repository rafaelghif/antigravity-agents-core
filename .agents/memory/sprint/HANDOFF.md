# Session Handoff: `enterprise-harness-v7`

- **Updated**: `2026-12-26`
- **Base Commit**: `ea4f496a` (Wave 2 committed on `main`; Wave 3 `#35`–`#36` uncommitted on `main`, verified green)
- **Active Sprint**: `enterprise-harness-v7` (`Wave 1`–`Wave 3` done = `8/10`; `Wave 4` `#37` unblocked `ready`; `Wave 5` `#38` `blocked`)
- **Next Action**: Start **Wave 4** (`#37` zero-network mini eval suite + full docs/test parity for 22 skills).
- **Completed**:
  - `#29`: `scan-repo.mjs` (`--codemap`, `--write-codemap`, `--check-stale`), `session-start.cjs` (`checkIndexDrift`, `hasProjectManifest`), `index-project/SKILL.md`.
  - `#30`: `harness-config.cjs` (v1/v2 + `legacyPaths` trailing-slash trim), `harness.example.json`, 6 `.agents/harness-presets/*.json`, `bin/cli.mjs` `MANAGED_PREFIXES`.
  - `#31`: `AGENTS.md` slimmed to `2,347` B pure router map.
  - `#32`: `.agents/skills/project-init/SKILL.md` (`168` chars desc) + 4 non-destructive templates (`prd`, `architecture`, `schema`, `openapi 3.1`), `P1-6` `21 -> 22`.
  - `#33`: `policy-rules.cjs` (`evaluateSqlMigration`, `evaluateProdConsole`, `evaluateLocalhostUrl`, `remediationForGate`, `inspectSprintState` v1|v2), `post-edit.cjs` warn/drift notices, `stop-quality.cjs` strict `staleIndex` + remediation hints.
  - `#34`: `validate-board.mjs` (`v1|v2`, `type`, `sliceType`, refs, `initCommand` display-only, `maxTouchpoints` warn, `--check-scope`, `--base`, `--strict`, enriched `--brief`), `state-template.json` (`v2`), `ticket-template.md`, `to-tickets/SKILL.md`.
  - `#35`: Aligned `discover`, `to-spec`, `implement`, `code-review`, `review-rubric.md`, and `database-migration` to v7.0 contracts (`docs/`, `CODEMAP.md`/`--check-stale`, `initCommand`, `--check-scope`, `sqlGuard`/`prodConsole`/`localhostUrl`).
  - `#36`: Added `bin/cli.mjs doctor [--target] [--strict] [--json] [--run-init]` (6 symlink-safe checks, `shell: false`, explicit `--run-init`, `<REDACTED>` output).
- **Verification**: `task-1112` (`exit 0`): `npm test` `31/31 pass, 0 fail, 0 skipped`, `npm run pack:check` (`103` files), `audit-diff.mjs` PASS (`12` files), `validate-board --check-scope` PASS (`8` files in scope), live `doctor --target . --json` (`ok: true, status: "warn"`, `73` md files, `0` broken links; `codemap` warn until `#37` dogfoods `--write-codemap`).
- **Read Only on Resume**: Run `node .agents/skills/to-tickets/scripts/validate-board.mjs .agents/memory/sprint/STATE.json --resume` (or `--brief=#37`).
