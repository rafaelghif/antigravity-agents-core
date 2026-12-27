# Contributing

Contributions to Antigravity Agent Core (`@rafaelghif/aac-core`) are welcome — bug fixes, hook edge-case tests, documentation fixes, and rule or skill improvements.

## Prerequisites

- **Node.js `>= 22`** and **Git** on `PATH`
- Zero third-party runtime dependencies — please keep `package.json` free of runtime `dependencies`

## Local Setup & Checks

Clone the repository and run the suite directly (no install step required):

```bash
npm run check:syntax  # Check tracked CJS and MJS files
npm test            # CLI, hooks, frontmatter, budgets, links, and regressions
npm run eval:smoke  # Zero-network smoke eval suite (5 scenarios)
npm run pack:check  # Check package inventory and run the packed CLI offline
```

CI runs these checks on Node 26 (Linux, Intel macOS and Windows), Node 24 (Linux) and Node 22 (Linux and Windows).

## Pull Request Scope

- **External PRs do not need to update `.agents/memory/sprint/`** (`STATE.json`, `SPRINT.md`, `PROGRESS.md`, `HANDOFF.md`). Those files track internal maintainer sprints only.
- **Keep PRs focused:** one logical change per pull request.
- **Do not bump the package version** in feature/fix PRs. Version lockstep (`7.1.0` across `package.json`, `bin/cli.mjs`, `install.sh`, `install.ps1`, `README.md`, `CHANGELOG.md`, `SECURITY.md`, `CONTEXT.md`, `CONTRIBUTING.md`, and `.github/ISSUE_TEMPLATE/bug_report.yml`) is handled during releases.
- **Never commit secrets** or edit `CONTEXT.md` / `.agents/harness.json` with personal paths.

## Repo Constraints Enforced by `npm test`

If your PR touches rules, skills, subagents, hooks, or docs, these automated checks apply:

| Area | Constraint |
| :--- | :--- |
| `AGENTS.md` | Must stay strictly under `2,500` UTF-8 bytes |
| `.agents/rules/*.md` | Each file `< 24,000` bytes; use `trigger: glob` or `model_decision`; keep `globs` brace-free (no `{}` syntax) |
| `.agents/skills/<name>/SKILL.md` | Valid YAML frontmatter (`name` matches directory, `description <= 180` chars, no unquoted `: `); total descriptions `< 6,000` chars; update the catalog list in `tests/aac.test.mjs` if adding/removing a skill |
| `.agents/agents/*.md` | `description <= 125` chars, `mainAgent: false`, `commandExecutionPolicy: sandbox` or `off`; reviewer subagents exclude `write_file`/`edit_file` |
| Markdown links | All relative links in `.agents/`, `docs/`, `README.md`, `AGENTS.md`, `CONTEXT.md`, and `SECURITY.md` must resolve on disk |
| Hooks (`.agents/*.cjs`) | Zero external dependencies; work across Linux, macOS, and Windows; never echo raw secret values in diagnostics |

## Submitting a Change

1. For larger features or new skills/rules, open an issue first to align on scope before writing code.
2. Create a branch, make your change, and add or update a test in `tests/aac.test.mjs` covering the behavior.
3. Run `npm run check:syntax`, `npm test`, `npm run eval:smoke`, and `npm run pack:check` and confirm exit code `0`.
4. Open a pull request using the PR template and describe what changed, why, and the test output.

## Reporting Security Issues

Do **not** open a public issue for security vulnerabilities. Follow [SECURITY.md](SECURITY.md).
