# ADR 0007: Enterprise v7.0 Zero-LLM `CODEMAP`, Warn-First Sensors, and `docs/` App Lifecycle Split

- **Status**: `accepted`
- **Date**: `2026-12-26`
- **Decision Owners**: `AAC Maintainers`
- **Reversibility**: `moderate`
- **DDR Source**: `.agents/memory/discovery/enterprise-harness-v7.md`
- **Related Spec**: `.agents/memory/specs/enterprise-harness-v7.md`
- **Related IDs**: `DEC-001`–`DEC-008`, `INV-011`–`INV-015`

## Context

In `@rafaelghif/aac-core@6.8.0`, engineering workflows had three structural tensions as target repositories grew into enterprise greenfield and brownfield applications:
1. Living application documents (`PRD`, `ARCHITECTURE`, `SCHEMA`, `OpenAPI`) had no canonical home separate from per-feature agent specs (`.agents/memory/specs/<slug>.md`).
2. Mid-project indexing (`scan-repo.mjs` + `session-start.cjs:126`) captured only manifests and directory names, silently skipping missing `CONTEXT.md` files and never detecting index staleness.
3. Adding stricter sensors (stale-index, scope drift, SQL migration safety, `console.log`/`localhost` guards) risked noisy breakage on legacy consumer repositories if hard-blocked by default.

## Decision Drivers

- Keep **zero third-party runtime dependencies** (`package.json`, Node `>=22.0.0`).
- Keep `docs/` strictly owned by application/system documentation and `.agents/memory/` owned by agent workspace/memory (`git-and-context.md` §5).
- Eliminate silent brownfield hallucinations without requiring external daemons, vector DBs, or paid indexing APIs.
- Roll out stricter enterprise standards **without breaking legacy v6.x consumers** on `aac upgrade`.
- Keep Antigravity skill catalog compact (`< 6,000` total description chars) and `AGENTS.md` lean (`< 2,500` B pure map).

## Considered Options

### Option A (Chosen): Split `docs/` App Artifacts + Zero-LLM Bounded `CODEMAP` + Single `project-init` Router + Warn-First Opt-In Strict Sensors
- Canonical app artifacts live in `docs/{PRD,ARCHITECTURE,SCHEMA}.md` + `docs/openapi.yaml` (created non-destructively by one `project-init` skill).
- Agent code index lives in `.agents/memory/CODEMAP.md` with deterministic commit/manifest/schema hashes and bounded size (`<= 18 KB` default).
- New v7.0 sensors default to `warn`/`ask`, switchable to `strict` via `harness.json` (`version: 1 | 2`) or `aac doctor --strict` in CI.

### Option B (Rejected): All Artifacts Under `.agents/memory/project/` + AST/Embedding Indexer + Default Hard-Block Sensors
- Rejected because hiding `PRD`/`ARCHITECTURE`/`SCHEMA`/`openapi.yaml` under `.agents/` breaks human/CI discoverability, adding tree-sitter/embeddings violates zero-runtime-dep portability, and default hard-blocks create friction on brownfield repos.

### Option C (Rejected): Split Greenfield Into 3+ Separate Skills (`prd`, `architecture`, `schema`) With Breaking `harness.json` v2 Only
- Rejected because more overlapping skills raise trigger ambiguity and eat the skill-description budget, while breaking v1 configs hurts existing users during `upgrade`.

## Decision

Adopt **Option A**:
1. Enforce `INV-011` (`docs/` app docs vs `.agents/memory/` agent workspace, non-destructive templates).
2. Extend `scan-repo.mjs` for deterministic, zero-LLM `CODEMAP.md` generation and `--check-stale` drift detection, paired with a `< 50` ms header/hash probe in `session-start.cjs`.
3. Keep `harness-config.cjs` and `validate-board.mjs` backward-compatible across `v1` and `v2`, defaulting new v7.0 sensors to `warn`/`ask` with explicit `strict` opt-in for enterprise CI.
4. Keep `AGENTS.md` as a `< 2,500` B router map pointing to `project-init`, `index-project`, `discover`, `to-spec`, `to-tickets`, `implement`, and the 8 scoped rules.

## Consequences

- **Positive**: Clear greenfield onboarding, immediate brownfield drift visibility, zero upgrade breakage, zero new runtime deps, and measurable CI-ready strictness.
- **Negative / Ceiling**: Regex-based symbol/route/table extraction in `CODEMAP.md` cannot resolve complex dynamic metaprogramming or macro-generated endpoints; mitigated by bounding output and documenting that agents must verify exact call sites with `rg -n` / `read_file`. Warn-first defaults rely on teams enabling `strict` (or `aac doctor --strict`) in CI when ready for hard gates.
