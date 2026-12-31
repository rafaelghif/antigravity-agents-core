#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import readBounded from '../../../bounded-file.cjs';
import policy from '../../../policy-rules.cjs';
import harnessConfig from '../../../harness-config.cjs';
import sprintState from '../../../sprint-state.cjs';

const maxFileBytes = 8 * 1024 * 1024;
const maxFindings = 40;
const commitIdRe = /^(?:[a-f0-9]{40}|[a-f0-9]{64})$/;
const diffArgs = ['diff', '--no-ext-diff', '--no-textconv', '--text', '--no-color', '--no-renames', '--no-relative', '--ignore-submodules=none'];
const sprintBoardPath = /^\.agents\/memory\/sprint\/(?:[^/]+\/)*STATE\.json$/;

const args = process.argv.slice(2);
if (args.includes('--help') || args.includes('-h')) {
  console.log(`audit-diff.mjs - Audits git diff and untracked files for production quality violations.

Usage:
  node .agents/skills/implement/scripts/audit-diff.mjs [--root <dir>] [--base <ref> --head <ref>]

With both refs, scan committed changes from the merge base to head using the
merge-base harness policy. With neither, scan the local working tree and index.

Checks added/modified lines for:
  - Credential/secret literals (AWS, GitHub, Slack, GCP, Stripe, DB URIs, JWTs, private keys; non-echoing)
  - Production mocks, dummy IDs/stores, and deferred stubs outside tests/docs
  - Test tampering (.skip, skip: true, xit, tautological assertions)
  - Hardcoded localhost URLs in non-test production code`);
  process.exit(0);
}

const options = new Map([['--root', process.cwd()]]);
for (let i = 0; i < args.length; i++) {
  const arg = args[i];
  const separator = arg.indexOf('=');
  const flag = separator === -1 ? arg : arg.slice(0, separator);
  if (!['--root', '--base', '--head'].includes(flag)) {
    console.error(`FAIL: Unknown flag: ${arg}`);
    process.exit(1);
  }
  const value = separator === -1 ? args[++i] : arg.slice(separator + 1);
  if (!value?.trim() || (value.startsWith('-') && (flag !== '--root' || separator === -1))) {
    console.error(`FAIL: ${flag} requires a value.`);
    process.exit(1);
  }
  options.set(flag, value);
}
if (options.has('--base') !== options.has('--head')) {
  console.error('FAIL: --base and --head must be provided together.');
  process.exit(1);
}

function parseAddedLinesFromDiff(diffText) {
  const added = [];
  let lineNo = 0;
  let remOld = 0;
  let remNew = 0;
  let inHunk = false;
  for (const line of diffText.split('\n')) {
    if (!inHunk) {
      const hunkMatch = line.match(/^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/);
      if (hunkMatch) {
        remOld = hunkMatch[2] === undefined ? 1 : Number(hunkMatch[2]);
        lineNo = Number(hunkMatch[3]);
        remNew = hunkMatch[4] === undefined ? 1 : Number(hunkMatch[4]);
        inHunk = remOld > 0 || remNew > 0;
      }
      continue;
    }
    if (line.startsWith('+')) {
      added.push({ ln: lineNo, text: line.slice(1) });
      lineNo++;
      if (remNew > 0) remNew--;
    } else if (line.startsWith('-')) {
      if (remOld > 0) remOld--;
    } else if (line.startsWith(' ')) {
      lineNo++;
      if (remOld > 0) remOld--;
      if (remNew > 0) remNew--;
    }
    if (remOld === 0 && remNew === 0) inHunk = false;
  }
  return added;
}

function decodePaths(raw) {
  const text = raw.toString('utf8');
  if (!raw.equals(Buffer.from(text)) || (text && !text.endsWith('\0'))) throw new Error('Invalid Git path list');
  return text.split('\0').slice(0, -1);
}

function committedEntries(raw) {
  const fields = decodePaths(raw);
  if (fields.length % 2 !== 0) throw new Error('Invalid raw diff');
  const result = [];
  for (let i = 0; i < fields.length; i += 2) {
    const meta = /^:([0-7]{6}) ([0-7]{6}) ([a-f0-9]+) ([a-f0-9]+) ([AMTD])$/.exec(fields[i]);
    if (!meta || !fields[i + 1]) throw new Error('Invalid raw diff entry');
    result.push({ rel: fields[i + 1], oldMode: meta[1], mode: meta[2], oldOid: meta[3], oid: meta[4], status: meta[5] });
  }
  return result;
}

const deadline = options.has('--base') ? Date.now() + 60000 : Infinity;
function git(cwd, ...gitArgs) {
  const timeout = Math.min(5000, deadline - Date.now());
  if (timeout < 1) throw new Error('Audit deadline reached');
  return execFileSync('git', ['--literal-pathspecs', ...gitArgs], {
    cwd, stdio: ['ignore', 'pipe', 'ignore'], timeout, killSignal: 'SIGKILL', maxBuffer: maxFileBytes,
    env: { ...process.env, GIT_OPTIONAL_LOCKS: '0' },
  });
}

function loadMergeBaseConfig(root, commit) {
  const configPath = '.agents/harness.json';
  const entries = decodePaths(git(root, 'ls-tree', '-z', commit, '--', configPath));
  if (!entries.length) return harnessConfig.defaultHarnessConfig();
  const [header, rel] = entries[0].split('\t');
  const [mode, type, oid] = header.split(' ');
  if (entries.length !== 1 || rel !== configPath || type !== 'blob' || (mode !== '100644' && mode !== '100755') || !commitIdRe.test(oid)) {
    throw new Error('Invalid committed harness configuration');
  }
  return harnessConfig.parseHarnessConfig(git(root, 'cat-file', 'blob', oid));
}

let entries;
let repoRoot;
let loadedHarnessConfig;
let range;
let step = 'resolve the Git repository';
try {
  const directory = fs.realpathSync.native(path.resolve(options.get('--root')));
  const prefix = git(directory, 'rev-parse', '--show-prefix').toString().replace(/\r?\n$/, '');
  repoRoot = path.resolve(directory, ...prefix.split('/').filter(Boolean).map(() => '..'));
  if (options.has('--base')) {
    const resolveRef = (name) => {
      step = `resolve the ${name} commit`;
      const id = git(repoRoot, 'rev-parse', '--verify', '--end-of-options', `${options.get(`--${name}`)}^{commit}`).toString().trim();
      if (!commitIdRe.test(id)) throw new Error('Unexpected commit ID');
      return id;
    };
    const base = resolveRef('base');
    const head = resolveRef('head');
    step = 'find a merge base for the selected commits';
    const ancestor = git(repoRoot, 'merge-base', base, head).toString().trim();
    if (!commitIdRe.test(ancestor)) throw new Error('Unexpected merge-base ID');
    range = [ancestor, head];
    step = 'load .agents/harness.json from the merge base';
    loadedHarnessConfig = loadMergeBaseConfig(repoRoot, ancestor);
    step = 'read the scoped committed diff';
    entries = committedEntries(git(directory, ...diffArgs, '--raw', '--no-abbrev', '-z', '--diff-filter=AMTD', ...range, '--', '.'))
      .filter(({ status, rel }) => status !== 'D' || sprintBoardPath.test(rel));
  } else {
    step = 'load .agents/harness.json';
    loadedHarnessConfig = harnessConfig.loadHarnessConfig(repoRoot);
    step = 'read the scoped Git status';
    entries = decodePaths(git(directory, 'status', '--porcelain=v1', '-z', '--no-renames', '--untracked-files=all', '--', '.'))
      .map((entry) => ({ xy: entry.slice(0, 2), rel: entry.slice(3) }));
  }
  if (entries.length > 4096) throw new Error('Changed-file limit');
} catch (error) {
  const detail = Number.isInteger(error.status) ? ` (exit ${error.status})`
    : /^[A-Z_]+$/.test(error.code ?? '') ? ` (${error.code})` : '';
  console.error(`FAIL: Unable to ${step} within the audit budget${detail}.`);
  process.exit(1);
}

const findings = [];
const warnings = [];
let findingCount = 0;
let warningCount = 0;
let scanned = 0;
let remaining = 48 * 1024 * 1024;
const addFinding = (finding) => {
  findingCount++;
  if (findings.length < maxFindings) findings.push(finding);
};
const addWarning = (warning) => {
  warningCount++;
  if (warnings.length < maxFindings) warnings.push(warning);
};

function scanLines(rel, label, linesToScan) {
  const configExempt = harnessConfig.isExemptFromConfig(rel, range ? null : repoRoot, loadedHarnessConfig);
  const secretExempt = policy.isSecretExempt(rel) || configExempt;
  const exemptFromSynthetic = policy.isSyntheticExempt(rel) || configExempt;
  const testOnly = policy.isTestOnly(rel) && !policy.isDetectorSample(rel, repoRoot);
  const joinedText = linesToScan.map((l) => l.text).join('\n');
  for (const { ln, text } of linesToScan) {
    if (!secretExempt) {
      for (const ruleId of policy.matchSecretRules(text)) {
        addFinding(`${label}:${ln} [SECRET:${ruleId}] Credential/key literal detected (<REDACTED>).`);
      }
    }
    if (!exemptFromSynthetic && policy.hasSyntheticDataViolation(text)) {
      addFinding(`${label}:${ln} [FAKE/STUB] Mock/dummy/TODO pattern in production file.`);
    }
    if (testOnly && !configExempt && policy.tamperingRe.test(text)) {
      addFinding(`${label}:${ln} [TEST-TAMPER] Test skip or tautological assertion detected.`);
    }
  }
  if (!configExempt && joinedText) {
    const sqlRes = policy.evaluateSqlMigration?.(joinedText, rel, loadedHarnessConfig);
    if (sqlRes) {
      const msg = `${label} [SQL:${sqlRes.rule}] ${sqlRes.reason}`;
      if (sqlRes.decision === 'force_ask') addFinding(msg);
      else addWarning(msg);
    }
    const consoleRes = policy.evaluateProdConsole?.(joinedText, rel, loadedHarnessConfig);
    if (consoleRes) {
      const msg = `${label} [CONSOLE:${consoleRes.rule}] ${consoleRes.reason}`;
      if (consoleRes.decision === 'force_ask') addFinding(msg);
      else addWarning(msg);
    }
    const urlRes = policy.evaluateLocalhostUrl?.(joinedText, rel, loadedHarnessConfig);
    if (urlRes) {
      const msg = `${label} [CONFIG:${urlRes.rule}] ${urlRes.reason}`;
      if (urlRes.decision === 'force_ask') addFinding(msg);
      else addWarning(msg);
    }
  }
}

const regularBlob = (mode) => mode === '100644' || mode === '100755';
const pathLabel = (rel) => /[\u0000-\u001f\u007f]/.test(rel) ? JSON.stringify(rel) : rel;

function checkCommittedBoard(entry) {
  const label = pathLabel(entry.rel);
  try {
    const readBoard = (mode, oid) => {
      if (!regularBlob(mode) || !commitIdRe.test(oid)) throw new Error('Invalid board blob');
      return sprintState.parseSprintState(git(repoRoot, 'cat-file', 'blob', oid));
    };
    const next = entry.status === 'D' ? null : readBoard(entry.mode, entry.oid);
    if (entry.status === 'A') return;
    const base = readBoard(entry.oldMode, entry.oldOid);
    for (const message of sprintState.compareSprintLocks(base, next)) {
      addFinding(`${label} [BOARD-LOCK] ${policy.redactText(message)}`);
    }
  } catch {
    addFinding(`${label} [BOARD-LOCK] Unable to validate the committed sprint board.`);
  }
}

function scanCommittedBatch(batch) {
  try {
    const raw = git(repoRoot, ...diffArgs, '--unified=0', ...range, '--', ...batch.map(({ rel }) => rel));
    if (raw.length > remaining) throw new Error('Committed diff byte budget reached');
    const patch = raw.toString('utf8');
    const offsets = batch.length > 1 ? [...patch.matchAll(/^diff --git /gm)].map(({ index }) => index) : [0];
    if (offsets.length !== batch.length || offsets[0] !== 0) throw new Error('Unexpected patch layout');
    remaining -= raw.length;
    for (const [index, { rel }] of batch.entries()) {
      scanLines(rel, pathLabel(rel), parseAddedLinesFromDiff(patch.slice(offsets[index], offsets[index + 1])));
      scanned++;
    }
  } catch {
    if (batch.length > 1) {
      const middle = Math.ceil(batch.length / 2);
      scanCommittedBatch(batch.slice(0, middle));
      scanCommittedBatch(batch.slice(middle));
    } else {
      addFinding(`${pathLabel(batch[0].rel)} [UNVERIFIED] Unable to audit the committed diff within the verification budget.`);
    }
  }
}

if (range) {
  let batch = [];
  let argumentBytes = 0;
  for (const entry of entries) {
    const { rel, mode, status } = entry;
    if (sprintBoardPath.test(rel)) checkCommittedBoard(entry);
    if (status === 'D') continue;
    if (!regularBlob(mode)) {
      addFinding(`${pathLabel(rel)} [UNVERIFIED] Committed change is not a regular file. Inspect it directly.`);
      continue;
    }
    if (status === 'T') {
      scanCommittedBatch([entry]);
      continue;
    }
    const bytes = Buffer.byteLength(rel) + 1;
    if (batch.length >= 64 || (batch.length && argumentBytes + bytes > 8192)) {
      scanCommittedBatch(batch);
      batch = [];
      argumentBytes = 0;
    }
    batch.push(entry);
    argumentBytes += bytes;
  }
  if (batch.length) scanCommittedBatch(batch);
}

for (const { xy, rel } of range ? [] : entries) {
  const label = pathLabel(rel);
  const full = path.join(repoRoot, rel);
  const info = fs.lstatSync(full, { throwIfNoEntry: false });
  if (!info) continue;

  try {
    const parent = fs.realpathSync.native(path.dirname(full));
    if (path.relative(parent, path.dirname(full)) !== '' || !info.isFile()) throw new Error('Unsupported file');
  } catch {
    addFinding(`${label} [UNVERIFIED] Changed file is outside the regular-file scan or size budget. Inspect it directly.`);
    continue;
  }

  if (xy === '??') {
    let content;
    try {
      const bytes = readBounded(full, Math.min(remaining, maxFileBytes));
      remaining -= bytes.length;
      content = bytes.toString('utf8');
      scanned++;
    } catch {
      addFinding(`${label} [UNVERIFIED] Changed file is outside the regular-file scan or size budget. Inspect it directly.`);
      continue;
    }
    scanLines(rel, label, content.split('\n').map((text, idx) => ({ ln: idx + 1, text })));
    continue;
  }

  // Tracked file: scan ONLY added/modified lines from staged + unstaged unified=0 diffs.
  try {
    const stagedDiff = git(repoRoot, ...diffArgs, '--unified=0', '--cached', '--', rel).toString('utf8');
    const unstagedDiff = git(repoRoot, ...diffArgs, '--unified=0', '--', rel).toString('utf8');
    const seen = new Set();
    const added = [];
    for (const item of [...parseAddedLinesFromDiff(stagedDiff), ...parseAddedLinesFromDiff(unstagedDiff)]) {
      const key = `${item.ln}:${item.text}`;
      if (seen.has(key)) continue;
      seen.add(key);
      added.push(item);
    }
    scanned++;
    scanLines(rel, label, added);
  } catch {
    addFinding(`${label} [UNVERIFIED] Unable to compute unified diff for tracked file. Inspect it directly.`);
  }
}

if (warningCount) {
  console.error(`WARN (${warningCount} advisory finding(s)):`);
  for (const w of warnings) console.error(`- ${w}`);
}
if (findingCount) {
  console.error(`FAIL (${findingCount} finding(s)):`);
  for (const f of findings) console.error(`- ${f}`);
  if (findingCount > maxFindings) console.error(`Showing the first ${maxFindings} findings. Resolve or scope the remaining files for verification.`);
  process.exit(1);
}

const scope = range ? 'committed' : 'modified/untracked';
process.stdout.write(`PASS: Audited ${scanned} ${scope} file(s) with zero secret, stub, or test-tamper violations.\n`);
