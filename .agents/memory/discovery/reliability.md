# AAC reliability improvements

The user approved starting with installer preflight and committed PR auditing. A temporary fixture reproduced managed writes before malformed hooks were rejected. A clean CI checkout can have zero working-tree changes while a PR changes source.

- DEC-011 Plan and validate installer write targets before applying managed changes. Preserve diagnostic backups and existing conflict recovery.
- DEC-012 Audit the committed pull request delta with an explicit base and head. Keep working-tree auditing as the default.

Handoff and Recall are outside this delivery. Primary contracts include the [Git diff manual](https://git-scm.com/docs/git-diff) and the [GitHub pull request event](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#pull_request).
