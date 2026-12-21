# Antigravity task flow, lifecycle and supply-chain review

Checked on 2026-12-21 against Antigravity CLI 1.6.1 and the local AAC 6.5.0 worktree. Baseline Git revision `6f288f5d`.

## Decisions

- Use a clear request or a confirmed decision record for a single delivery slice. Antigravity's native `/grill-me` asks one question at a time and ends with a plan approval. AAC reuses those answers and asks only unresolved blockers. Independent questions can share one prompt. [Native command](https://antigravity.google/docs/commands/grill-me/), [Spec Kit workflow](https://github.com/github/spec-kit)
- Use a full spec when a change crosses contracts, migration, rollout or multiple sessions. Link measurable acceptance to public seams. Verify spec-to-board-to-ticket coverage during splitting and contract changes. Resume only the bounded queue and the selected ticket. Look up the original decision when needed. [Antigravity skills and rules](https://antigravity.google/docs/features/), [Customization discovery](https://antigravity.google/docs/customization-discovery/), [Context command](https://antigravity.google/docs/cli/commands/context/)
- Preserve the explicit Git-visible handoff and use its snapshot only to confirm previously recorded evidence. New dependencies, environment changes and untracked ignored inputs require fresh checks. Treat the Stop cache as a local optimization. [Native compact](https://antigravity.google/docs/commands/compact/), [CLI conversations](https://antigravity.google/docs/cli/conversations/)
- A Stop response can re-enter model execution and inject its reason. Keep that reason bounded and omit check output. Enforce a shared deadline below the 120-second host timeout, batch Git diffs, close file descriptors on failure and terminate subprocess groups on POSIX. Windows uses bounded process-tree termination on timeout. Tests cover a nested subprocess on Linux. [Hook policy and execution contract](https://antigravity.google/docs/hooks/), [Node child processes](https://nodejs.org/download/release/v24.24.0/docs/api/child_process.html), [Windows taskkill](https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/taskkill)
- Profile long-lived programs at steady state. Record heap, RSS, active resources, I/O and cleanup after cancellation or failure. This repo mostly runs short-lived hooks, so deadline, file read and process lifetime regressions provide stronger local evidence than a one-shot heap reading. [Node diagnostic guide](https://nodejs.org/learn/diagnostics/memory), [Heap snapshot cost and workflow](https://nodejs.org/learn/diagnostics/memory/using-heap-snapshot)

## Supply-chain evidence

| Surface | Evidence and decision |
| --- | --- |
| AAC package | `npm ls --all --json` and `npm ls --omit=dev --all --json` returned the package root only. `npm audit --omit=dev --json` returned `ENOLOCK` because the package has no lockfile. The empty AAC dependency graph is separate from runtime and optional tool exposure. [npm audit behavior](https://docs.npmjs.com/cli/v11/commands/npm-audit/), [OSV lockfile scanning](https://google.github.io/osv-scanner/usage/scan-source/) |
| Node runtime | Local Node 24.13.1 predates the December security release. Upstream publishes patched 22.24.0 and 24.24.0. Both Linux archives were checked against upstream SHA-256 manifests for test execution in `/tmp`. CI resolves the current patch of each LTS line. Do not infer exploitability of AAC from a Node version match alone. [Node security release](https://nodejs.org/en/blog/vulnerability/december-2026-security-releases), [Release index](https://nodejs.org/dist/index.json) |
| GitHub Actions | Upgraded full SHA pins to checkout 7.0.1 (`3d3c42e5aac5ba805825da76410c181273ba90b1`) and setup-node 7.2.0 (`8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce`), verified against upstream Git tags. Disabled unnecessary checkout credentials and package-manager caching. Dependabot checks weekly for action releases. [checkout release](https://github.com/actions/checkout/releases/tag/v7.0.1), [setup-node release](https://github.com/actions/setup-node/releases/tag/v7.2.0), [Pinning guidance](https://docs.github.com/en/actions/reference/security/secure-use), [Dependabot](https://docs.github.com/en/code-security/how-tos/secure-your-supply-chain/secure-your-dependencies/auto-update-actions) |
| Optional GitHub MCP | The legacy npm server is archived. The new example uses the GitHub-hosted Streamable HTTP endpoint with read-only issue and PR toolsets. Installation does not enable it. Runtime credentials stay in the user's private Antigravity config. Existing active configurations remain user-owned. [Legacy archive](https://github.com/modelcontextprotocol/servers-archived), [GitHub Antigravity guide](https://github.com/github/github-mcp-server/blob/main/docs/installation-guides/install-antigravity.md), [GitHub toolsets and read-only mode](https://github.com/github/github-mcp-server/blob/main/docs/server-configuration.md), [Antigravity MCP](https://antigravity.google/docs/mcp/) |

## Local performance evidence

Linux, Git 2.53.0 and Node 24.24.0. Ran each revision seven times in alternating order against the same temporary Git workspace with 120 changed tracked test files and a constant lightweight npm test. Measured hook subprocess wall time and counted Git starts with `GIT_TRACE2_EVENT`. Cold runs removed only the fixture's Stop cache. Warm runs immediately repeated the same input. Focused regression tests also ran on this machine, so these medians are indicative for the fixture.

| Hook state | Baseline median | Candidate median | Git starts |
| --- | ---: | ---: | --- |
| Dirty with no cached pass | 418 ms | 184 ms | 123 → 10 |
| Same dirty tree and conversation | 329 ms | 59 ms | 123 → 5 |

These are local hook timings. Gemini token usage and the hosted MCP authentication handshake require separate live checks. The benchmark used no inference calls. Antigravity's product measurements are vendor results and use different workloads. [Gemini Helium announcement](https://antigravity.google/blog/gemini-helium-in-google-antigravity/), [Quota reporting](https://antigravity.google/docs/cli/commands/usage/)
