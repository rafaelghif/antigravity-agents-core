# ADR 0006: Evaluate Agent Plugin Packaging vs `bin/cli.mjs` Installer

- **Status**: `accepted`
- **Date**: `2026-12-26`
- **Decision Owners**: `AAC Maintainers`
- **Reversibility**: `easy`
- **DDR Source**: `.agents/memory/discovery/antigravity-v2-alignment.md#DEC-008`
- **Related Spec**: `.agents/memory/specs/antigravity-v2-alignment.md`
- **Related IDs**: `REQ-008`, `INV-001`, `INV-002`, `INV-003`, `NFR-004`

## Context

Google Antigravity supports workspace/global plugins (`.agents/plugins/<plugin>/plugin.json`, `agy plugin install`) alongside portable `hooks.json` schema `1.1.0`. Meanwhile, `@rafaelghif/aac-core` (`6.7.4`) installs and upgrades `.agents/` files directly via `bin/cli.mjs` (zero runtime dependencies, SHA-256 manifest tracking, conflict staging, and surgical hook merging). We evaluated whether to migrate AAC's primary installer to Agent Plugin packaging now or retain `bin/cli.mjs` as canonical.

## Decision Drivers

- **Security & Guardrail Fidelity**: Preserve script-level `decision: "force_ask"` responses on critical Git, secret, and config blocks (`DEC-002`) and non-destructive `mergeHooks` behavior.
- **Upgrade Safety**: Preserve user edits via SHA-256 manifest diffing and `*.aac-new` conflict backups (`INV-002`).
- **Cross-Platform Portability**: Maintain parity across Linux, macOS, and Windows (`cmd.exe` / PowerShell) on Node `>= 22`.

## Options Considered

| Criterion | Option A (Chosen): Keep `bin/cli.mjs` Canonical | Option B: Migrate to `plugin.json` / portable `hooks.json` 1.1.0 |
| :--- | :--- | :--- |
| **`force_ask` hook semantics** | Verified today across `.agents/git-guard.cjs`, `.agents/policy-rules.cjs`, and `.agents/hooks.json` | Requires end-to-end verification that portable `hooks.json` 1.1.0 preserves `force_ask` identically across App, IDE, and CLI |
| **`mergeHooks` & custom hook safety** | Surgical key-level merge preserves user hooks, toggles, and cleans only AAC-owned entries on `uninstall` | Plugin lifecycle manages whole plugin bundles; unclear parity for partial user hook overrides or custom `enabled` toggles |
| **SHA-256 conflict backup (`*.aac-new`)** | Implemented and tested in `bin/cli.mjs` (`INV-002`) | Not natively equivalent to per-file SHA-256 `*.aac-new` staging for repo-owned editable templates (`AGENTS.md`, `CONTEXT.md`) |
| **Windows compatibility** | Verified in CI on Windows, macOS, and Linux (`node` wrappers with `\x22`/`\x24` escaping) | Needs cross-platform matrix verification for plugin path resolution and hook spawning under `cmd.exe` / PowerShell |
| **Distribution ergonomics** | Works today with `npx @rafaelghif/aac-core@6.7.4 init` and zero runtime deps | Simpler one-command `agy plugin install` UX once host compatibility matures |

## Decision

Keep **`bin/cli.mjs` as the canonical installer and upgrader** (`Option A`) and **do not migrate** to `plugin.json` / portable `hooks.json` `1.1.0` in this sprint (`DEC-008`).

## Consequences

- **Positive**: Zero regression risk to `INV-001`, `INV-002`, `force_ask` guards, `mergeHooks`, Windows support, or `npm` zero-dependency packaging (`NFR-004`).
- **Negative**: Users adopt AAC via `npx` / `init` rather than `agy plugin install`.

## Revisit Triggers

Re-evaluate Agent Plugin packaging when all four conditions hold:

1. Antigravity's portable `hooks.json` `1.1.0` schema guarantees full `force_ask` parity across App, IDE, and `agy` CLI.
2. Plugin installation provides documented non-destructive upgrade/override semantics comparable to `mergeHooks` and per-file SHA-256 conflict backups.
3. Workspace-scoped plugin lifecycle preserves `.agents/memory/` and `CONTEXT.md` isolation across upgrades and uninstalls.
4. Windows, macOS, and Linux hook execution paths pass the full `tests/aac.test.mjs` contract matrix without extra runtime dependencies.
