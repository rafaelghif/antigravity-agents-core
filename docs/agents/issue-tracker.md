# Issue Tracker Configuration

Primary issue tracking configuration for **AAC (Antigravity Agent Core)**.

## Primary Tracker: GitHub

Issues, specifications, and wayfinder-style maps are tracked on GitHub via the `gh` CLI or the GitHub MCP server installed from the Antigravity MCP Store.

- **Remote**: `origin` -> `https://github.com/rafaelghif/antigravity-agents-core.git`
- **Commands**:
  - Create issue: `gh issue create --title "..." --body "..."`
  - Read issue: `gh issue view <number> --comments`
  - List issues: `gh issue list --state open --json number,title,body,labels,comments`
  - Edit issue / labels: `gh issue edit <number> --add-label "..."`
  - Close issue: `gh issue close <number> --comment "..."`
- **PRs as a request surface**: `no`

## GitHub MCP Server Configuration

Use the optional [MCP example](../../.agents/mcp_config.example.json) in Antigravity's private configuration. It connects to GitHub's hosted endpoint and exposes read-only issue and pull request tools. Add a narrowly scoped PAT through the MCP settings or a private `mcp_config.json`. For an authorized tracker write, use the existing `gh` commands. [GitHub setup guide](https://github.com/github/github-mcp-server/blob/main/docs/installation-guides/install-antigravity.md)

## Enterprise Trackers (Jira / Linear / GitLab)

When enterprise teams track sprints outside GitHub:

- **Jira (Atlassian MCP / CLI)**: Configure the official Atlassian MCP server in gitignored `.agents/mcp_config.json` with credentials in `.agents/mcp.env` (`ATLASSIAN_API_TOKEN`, `ATLASSIAN_EMAIL` — never in `args` or committed files). Map `.agents/memory/sprint/tickets/<NN>-<slug>.md` IDs to Jira keys (`PROJ-123`) in `.agents/memory/sprint/SPRINT.md`.
- **Linear (Linear MCP / GraphQL)**: Read `LINEAR_API_KEY` from `.agents/mcp.env`. Sync a ticket when its status changes and the tracker update is authorized.
- **GitLab Issues (`glab` CLI / MCP)**: Use `glab issue view <id>` / `glab mr create` reading `GITLAB_TOKEN` from `.agents/mcp.env`.

## Offline / Local Fallback

For local or solo development without network connectivity:

- Store issue files under `.scratch/tickets/` as markdown files.
- Promote resolved tickets into `.agents/memory/sprint/tickets/` when the work becomes part of a committed sprint.
