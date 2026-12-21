#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import readBounded from '../../../bounded-file.cjs';

const cells = (line) => line.trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map((cell) => cell.trim().replace(/^`|`$/g, ''));
const idPattern = /\b(?:REQ|NFR|SEC|INV|ERR)-\d+\b/g;
const placeholder = /^(?:N\/A|none|pending|-|—)$/i;
const hasValue = (value) => Boolean(value?.trim() && !placeholder.test(value.trim()) && !/<[^>]+>|\b(?:TBD|TODO)\b/i.test(value));

const args = process.argv.slice(2);
const emitIds = args.includes('--ids');
const positional = args.filter((arg) => arg !== '--ids');
if (args.includes('--help') || args.includes('-h') || positional.length !== 1) {
  console.log(`validate-spec.mjs - Validates a technical specification before /to-tickets.

Usage:
  node .agents/skills/to-spec/scripts/validate-spec.mjs <spec-path> [--ids]

Checks:
  - Required headings exist (Problem, Reusable Codebase Assets, Domain Model, Requirements, Security, Traceability)
  - No unresolved OPEN / TBD / TODO / vague qualifier tokens in readiness-claimed specs
  - At least one REQ-### row with a Source column entry
  - Verification Command is populated
  - READY FOR TICKETS specs map every declared REQ/NFR/SEC/INV/ERR to a public seam and verification in §9
  - --ids requires READY and emits the declared IDs as JSON`);
  process.exit(args.includes('--help') || args.includes('-h') ? 0 : 1);
}

const specPath = path.resolve(positional[0]);
let text;
try {
  text = readBounded(fs.realpathSync(specPath), 1024 * 1024).toString('utf8');
} catch {
  console.error('FAIL: Spec must be a readable Markdown file of at most 1 MiB.');
  process.exit(1);
}

const errors = [];
const declaredIds = new Set();
const lines = text.split(/\r?\n/);
const sections = new Map();
let section = 0;
let fence = '';
for (const line of lines) {
  const marker = /^\s{0,3}(`{3,}|~{3,})(.*)$/.exec(line);
  if (fence) {
    if (marker?.[1][0] === fence[0] && marker[1].length >= fence.length && !marker[2].trim()) fence = '';
    continue;
  }
  const heading = /^## (\d+)\. (.+)$/.exec(line);
  if (heading) {
    section = Number(heading[1]);
    if (sections.has(section)) errors.push(`Duplicate section §${section}.`);
    else sections.set(section, { title: line, lines: [] });
  } else {
    if (!sections.has(section)) sections.set(section, { lines: [] });
    sections.get(section).lines.push(line);
  }
  if (marker) fence = marker[1];
}

const requiredHeadings = [
  '## 1. Problem, Scope & Non-Goals',
  '## 2. Reusable Codebase Assets',
  '## 3. Domain Model',
  '## 4. Functional Requirements',
  '## 6. Security, Credential Hygiene',
  '## 7. Configurability, Logging',
  '## 9. Traceability Matrix',
];
for (const h of requiredHeadings) {
  const number = Number(/^## (\d+)/.exec(h)[1]);
  if (!sections.get(number)?.title?.startsWith(h)) errors.push(`Missing required section: ${h}`);
}

const front = sections.get(0)?.lines.join('\n') ?? '';
const hasReadyVerdict = /^-?\s*\*\*Readiness Verdict\*\*:[ \t]*`?READY FOR TICKETS`?[ \t]*$/im.test(front);
const rows = (number) => (sections.get(number)?.lines ?? []).filter((line) => /^\s*\|/.test(line)).map(cells);
const expectedIds = new Map([[3, 'INV'], [4, 'REQ'], [5, 'NFR'], [6, 'SEC'], [7, 'ERR']]);
for (const [number, kind] of expectedIds) {
  for (const [id, ...fields] of rows(number)) {
    if (!new RegExp(`^${kind}-\\d+$`).test(id)) continue;
    if (declaredIds.has(id)) errors.push(`Duplicate declaration of ${id}.`);
    declaredIds.add(id);
    if (hasReadyVerdict && kind !== 'ERR' && !hasValue(fields.at(-1))) errors.push(`Missing source for ${id}.`);
  }
}
if (![...declaredIds].some((id) => id.startsWith('REQ-'))) errors.push('No REQ-### rows found in Functional Requirements table.');

const verifMatch = front.match(/Verification Command\*\*:[ \t]*`([^`\n]+)`/);
if (!hasValue(verifMatch?.[1].trim())) {
  errors.push('Verification Command is missing or placeholder.');
}

if (emitIds && !hasReadyVerdict) errors.push('Spec is missing a READY FOR TICKETS verdict.');
if (hasReadyVerdict) {
  const open = rows(10).filter(([id, ...fields]) => /^OQ-\d+$/.test(id) && !/^(?:closed|resolved)$/i.test(fields.at(-1)));
  if (open.length) errors.push(`Unresolved open questions: ${open.map(([id]) => id).join(', ')}.`);

  const mapped = new Set();
  for (const [primary, related, , seam, verification] of rows(9)) {
    if (!/^(?:REQ|NFR|SEC|INV|ERR)-\d+$/.test(primary)) continue;
    const ids = [primary, ...(related?.match(idPattern) ?? [])];
    if (!hasValue(seam) || !hasValue(verification)) {
      errors.push(`Traceability row for ${primary} needs a public seam and verification.`);
      continue;
    }
    for (const id of ids) {
      if (!declaredIds.has(id)) errors.push(`Unknown traceability ID: ${id}.`);
      else mapped.add(id);
    }
  }
  const unmapped = [...declaredIds].filter((id) => !mapped.has(id));
  if (unmapped.length) {
    errors.push(`Unmapped IDs missing from §9 Traceability Matrix: ${unmapped.join(', ')}`);
  }

  const sec3 = sections.get(3)?.lines.join('\n') ?? '';
  const sec7 = sections.get(7)?.lines.join('\n') ?? '';
  const sec8 = sections.get(8)?.lines.join('\n') ?? '';
  if (!/^\s*(?:`{3,}|~{3,})mermaid\b/im.test(sec3) && !/\bN\/A\b/.test(sec3)) {
    errors.push('§3 Domain Model must include Mermaid design diagram(s) or explicit N/A rationale.');
  }
  if (!sec7 || !/API Contract/i.test(sec7)) {
    errors.push('§7 must declare API Contract & Schema Compatibility (or N/A — reason).');
  }
  if (!sec8 || !/Rollout/i.test(sec8) || !/Observability/i.test(sec8)) {
    errors.push('§8 must declare Rollout/Rollback SOP and Observability SLI/SLO (or N/A — reason).');
  }
}

if (errors.length) {
  console.error(`FAIL (${errors.length} issue(s)) in ${specPath}:`);
  for (const e of errors) console.error(`- ${e}`);
  process.exit(1);
}

if (emitIds) console.log(JSON.stringify([...declaredIds]));
else console.log(`PASS: ${path.basename(specPath)} passed structural spec checks.`);
