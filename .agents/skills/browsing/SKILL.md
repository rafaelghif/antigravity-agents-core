---
name: browsing
description: Automates live web UI verification and E2E journeys via /browser or Playwright for rendered web apps. Don't use for API/CLI tests or docs lookups; use tdd or research.
---

# Browsing & Web Automation

Automate repeatable Playwright E2E regression checks and screenshot proof for rendered web apps. For quick interactive visual inspection, defer to Antigravity's built-in `/browser` subagent (Chrome DevTools MCP + WebM recording).

## Decision tree

1. **Does the task require a real browser engine?**
   - **No (docs search, API tests, local code)** → Use `search_web`, `run_command`, or `read_file`. **Do not launch a browser.**
   - **Yes** → Proceed to step 2.
2. **Is the target `localhost` / `127.0.0.1`?**
   - **Yes** → Confirm the dev server port responds before navigating.
   - **No** → Verify domain allowlist policy ([references/antigravity-subagent.md](./references/antigravity-subagent.md)).
3. **Which path fits?**
   - **Interactive visual inspection / UI self-critique** → Built-in `/browser` subagent following [visual-critique-checklist.md](../ui-ux-design/references/visual-critique-checklist.md) (`1440×900` desktop + `390×844` mobile, key states, zero console/network errors).
   - **Automated regression check / screenshot capture** → Adapt [examples/e2e-journey-example.mjs](./examples/e2e-journey-example.mjs) with the project's existing Playwright runner.

## Workflow

1. Define concrete pass/fail checks (URL, visible role/text, zero `console.error`, zero 4xx/5xx).
2. Use resilient locators ([references/locators-and-patterns.md](./references/locators-and-patterns.md)): `getByRole` > `getByLabel` > `getByPlaceholder` > `getByText` > `getByTestId`. Ban positional CSS selectors and `waitForTimeout`.
3. Verify exit code `0`, confirm screenshot/video proof exists, ensure browser closes cleanly, and stop.
4. **Visual Self-Critique Mode** (called by `/implement` & `/code-review`): Capture desktop (`1440×900`) and mobile (`390×844`) views across empty/error/modal states (keeping the domain allowlist above intact), score against the 10-point rubric in [visual-critique-checklist.md](../ui-ux-design/references/visual-critique-checklist.md), and fix every `FAIL` before `done`. If no dev server or browser is available, report an honest static-audit fallback note instead of claiming screenshots were inspected.

For UI critique, follow the visual checklist in ../ui-ux-design/references/visual-critique-checklist.md. Save sanitized before and after captures per viewport and log keyboard actions separately. Mark inaccessible states unverified.
