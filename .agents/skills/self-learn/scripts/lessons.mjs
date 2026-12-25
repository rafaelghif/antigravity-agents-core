#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import readBounded from '../../../bounded-file.cjs';
import policy from '../../../policy-rules.cjs';

const args = process.argv.slice(2);
const maxActive = 50;
const maxMatches = 8;
const allowedStatuses = new Set(['active', 'promoted', 'superseded']);

if (args.includes('--help') || args.includes('-h') || args.length === 0) {
  console.log(`lessons.mjs - Cross-platform query and validator for .agents/memory/LESSONS.md.

Usage:
  node .agents/skills/self-learn/scripts/lessons.mjs --query <scope> [--root <dir>]
  node .agents/skills/self-learn/scripts/lessons.mjs --validate [--root <dir>]`);
  process.exit(args.includes('--help') || args.includes('-h') ? 0 : 1);
}

const rootIdx = args.indexOf('--root');
const rootDir = rootIdx !== -1 && args[rootIdx + 1] ? path.resolve(args[rootIdx + 1]) : process.cwd();
const preferred = path.join(rootDir, '.agents', 'memory', 'LESSONS.md');
const legacy = path.join(rootDir, 'docs', 'learnings', 'LESSONS.md');
const lessonsPath = fs.existsSync(preferred) ? preferred : (fs.existsSync(legacy) ? legacy : null);

if (!lessonsPath) {
  if (args.includes('--validate')) {
    console.log('PASS: No LESSONS.md present yet.');
    process.exit(0);
  }
  console.log('[]');
  process.exit(0);
}

let text;
try {
  text = readBounded(lessonsPath, 1024 * 1024).toString('utf8');
} catch {
  console.error('FAIL: Unable to read LESSONS.md within the size budget.');
  process.exit(1);
}

const rows = [];
for (const line of text.split(/\r?\n/)) {
  const trimmed = line.trim();
  if (!trimmed.startsWith('|')) continue;
  const cols = trimmed.replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map((c) => c.trim());
  if (cols.length < 6) continue;
  const id = cols[0].replace(/^`|`$/g, '');
  if (!/^L-\d+$/.test(id)) continue;
  rows.push({
    id,
    source: cols[1].replace(/^`|`$/g, ''),
    scope: cols[2],
    rule: cols[3],
    provenance: cols[4],
    status: cols[5].replace(/^`|`$/g, '').toLowerCase(),
    raw: trimmed,
  });
}

if (args.includes('--validate')) {
  const errors = [];
  const seen = new Set();
  let activeCount = 0;
  for (const row of rows) {
    if (seen.has(row.id)) errors.push(`Duplicate lesson ID ${row.id}.`);
    seen.add(row.id);
    if (!allowedStatuses.has(row.status) && !row.status.startsWith('promoted') && !row.status.startsWith('superseded')) {
      errors.push(`${row.id}: invalid status '${row.status}' (expected active, promoted, or superseded).`);
    }
    if (row.status === 'active') activeCount++;
    if (!row.provenance || /^[-—`]*$/.test(row.provenance)) {
      errors.push(`${row.id}: missing provenance citation.`);
    }
    const secrets = policy.matchSecretRules(row.raw);
    if (secrets.length) {
      errors.push(`${row.id}: secret literal detected (${secrets.join(', ')}) (<REDACTED>).`);
    }
  }
  if (activeCount > maxActive) {
    errors.push(`Active lesson count (${activeCount}) exceeds cap (${maxActive}). Merge, promote, or supersede older entries.`);
  }
  if (errors.length) {
    console.error(`FAIL (${errors.length} issue(s)) in ${path.relative(rootDir, lessonsPath)}:`);
    for (const err of errors) console.error(`- ${err}`);
    process.exit(1);
  }
  console.log(`PASS: ${path.relative(rootDir, lessonsPath)} (${activeCount}/${maxActive} active, ${rows.length} total).`);
  process.exit(0);
}

const queryIdx = args.indexOf('--query');
if (queryIdx !== -1 && args[queryIdx + 1]) {
  const needle = args[queryIdx + 1].toLowerCase();
  const matches = rows
    .filter((row) => row.status === 'active' && (
      row.scope.toLowerCase().includes(needle)
      || row.rule.toLowerCase().includes(needle)
      || row.id.toLowerCase() === needle
    ))
    .slice(0, maxMatches)
    .map(({ id, source, scope, rule, provenance }) => ({ id, source, scope, rule, provenance }));
  console.log(JSON.stringify(matches));
  process.exit(0);
}

console.error('FAIL: Specify --query <scope> or --validate.');
process.exit(1);
