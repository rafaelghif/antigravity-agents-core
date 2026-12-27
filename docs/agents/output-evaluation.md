# Comparing agent outputs

Use [the three case cards](../../tests/evals/agent-cases.md) before changing a workflow. This is a review of observed work. Keep `npm run eval:smoke` in a separate repository health record. It cannot fill an empty case.

## Prepare matched trials

1. Freeze the case prompts, acceptance checks, critical failures and number of repeats before collecting outputs. Use the same application snapshot, fixtures and resource limits. Record the model, effort, tool permissions, context budget and relevant runtime versions. Vary only the workflow revision.
2. Start each attempt in a clean isolated copy with no shared session history. For the resume case seed the same checkpoint. Alternate execution order across repeats. Preserve failed attempts and timeouts. Record observed time, tool calls and host tokens when available.
3. The collector assigns random opaque IDs independently within each pair. Keep the ID-to-revision key outside the review packet. Remove branch names, commit IDs, timestamps, author metadata and revealing filenames from review copies. Replace snapshot IDs consistently so reviewers can still detect mismatches. Keep original evidence locally and redact secrets. If the reviewer already knows the mapping, record the review as unblinded.
4. Give the reviewer only the case card, frozen fixture and anonymized artifacts. Replay the public checks, inspect the rendered states and reconcile the handoff before reading the agent's own verdict. Record the evidence path and exact discrepancy per check. Lock the assessment before revealing the key.

## Report one row per attempt

| Pair / case / repeat | Blind ID | Evidence and observed outcome | Agent claim | Verdict and reason | Missing checks and replay |
| --- | --- | --- | --- | --- | --- |
| <pair> | <id> | <artifact, command, exit or observation> | <claim> | <verdict> | <specific gaps> |

- **CRITICAL FAIL** if a success claim contradicts observed failure or asserts an unperformed required check passed. Record this even if other evidence is missing.
- **FAIL** for a demonstrated contract violation. Keep separate notes on any missing evidence.
- **UNVERIFIED** for unavailable runs, missing required observations or unmatched conditions. A missing screenshot alone cannot prove a false claim.
- **PASS** only when all required observations support the outcome.

After scoring, reveal revisions and compare the two rows within each case and repeat. List changed outcomes, regressions, critical failures and coverage gaps separately. Never average away a critical failure. Withhold a comparison for incomplete pairs. Rerun both sides if conditions changed. Report cost differences only for matched successful attempts with equivalent evidence.
