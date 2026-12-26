## Summary

<!-- What changed and why? Keep it concise. -->

## Related Issue

<!-- Fixes #123 (or N/A) -->

## Checklist

- [ ] `npm test` passes locally (`exit 0`)
- [ ] `npm run eval:smoke` passes locally (`exit 0`)
- [ ] `npm run pack:check` passes if files/exports changed
- [ ] Added or updated tests in `tests/aac.test.mjs` for behavior changes
- [ ] Zero new runtime npm dependencies and zero secrets in code/logs
- [ ] Did not modify version lockstep files unless this is a release PR
