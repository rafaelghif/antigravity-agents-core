---
name: browsing
description: Automates live web UI verification and E2E journeys via /browser or Playwright for rendered web apps.
---

# Browsing & Web Automation

Verify live web UI rendering, responsive layouts, and E2E journeys using `/browser`, Chrome DevTools MCP, or Playwright.

## Decision tree

1. **Does the task require a real browser engine?**
   - **No (docs search, API tests, local code)** → Use `search_web`, `run_command`, or `read_file`. **Do not launch a browser.**
   - **Yes** → Proceed to step 2.
2. **Is the target `localhost` / `127.0.0.1`?**
   - **Yes** → Confirm the dev server port responds before navigating.
   - **No** → Verify domain allowlist policy ([references/antigravity-subagent.md](./references/antigravity-subagent.md)).
3. **Which path fits?**
   - **Interactive visual inspection** → `/browser` or `invoke_subagent`.
   - **Automated regression check** → Run [scripts/run-browser.mjs](./scripts/run-browser.mjs) or adapt [examples/e2e-journey-example.mjs](./examples/e2e-journey-example.mjs).

## Workflow

1. Define concrete pass/fail checks (URL, visible role/text, zero `console.error`, zero 4xx/5xx).
2. Use resilient locators ([references/locators-and-patterns.md](./references/locators-and-patterns.md)): `getByRole` > `getByLabel` > `getByPlaceholder` > `getByText` > `getByTestId`. Ban positional CSS selectors and `waitForTimeout`.
3. CLI proof: `node .agents/skills/browsing/scripts/run-browser.mjs http://localhost:3000 .scratch/ui-proof.png`
4. Verify exit code `0`, confirm screenshot exists, ensure headless browser exits cleanly, and stop.
