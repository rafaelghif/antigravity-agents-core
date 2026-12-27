#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import readBounded from '../../../bounded-file.cjs';
import policy from '../../../policy-rules.cjs';
import harnessConfig from '../../../harness-config.cjs';

const maxFileBytes = 8 * 1024 * 1024;
const maxFindings = 40;

const args = process.argv.slice(2);
if (args.includes('--help') || args.includes('-h')) {
  console.log(`audit-diff.mjs - Audits git diff and untracked files for production quality violations.

Usage:
  node .agents/skills/implement/scripts/audit-diff.mjs [--root <dir>]

Checks added/modified lines for:
  - Credential/secret literals (AWS, GitHub, Slack, GCP, Stripe, DB URIs, JWTs, private keys; non-echoing)
  - Production mocks, dummy IDs/stores, and deferred stubs outside tests/docs
  - Test tampering (.skip, skip: true, xit, tautological assertions)
  - Hardcoded localhost URLs in non-test production code`);
  process.exit(0);
}

let rootDir = process.cwd();
for (let i = 0; i < args.length; i++) {
  const a = args[i];
  if (a === '--root') {
    const val = args[i + 1];
    if (!val || val.startsWith('-')) {
      console.error('FAIL: --root requires a directory path.');
      process.exit(1);
    }
    rootDir = path.resolve(val);
    i++;
  } else if (a.startsWith('--root=')) {
    const val = a.slice('--root='.length);
    if (!val) {
      console.error('FAIL: --root requires a non-empty directory path.');
      process.exit(1);
    }
    rootDir = path.resolve(val);
  } else {
    console.error(`FAIL: Unknown flag: ${a}`);
    process.exit(1);
  }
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

let entries;
let repoRoot;
let git;
let loadedHarnessConfig;
let step = 'resolve the Git repository';
try {
  git = (cwd, ...gitArgs) => execFileSync('git', ['--literal-pathspecs', ...gitArgs], {
    cwd, stdio: ['ignore', 'pipe', 'ignore'], timeout: 5000, killSignal: 'SIGKILL', maxBuffer: maxFileBytes,
    env: { ...process.env, GIT_OPTIONAL_LOCKS: '0' },
  });
  const directory = fs.realpathSync.native(rootDir);
  const prefix = git(directory, 'rev-parse', '--show-prefix').toString().replace(/\r?\n$/, '');
  repoRoot = path.resolve(directory, ...prefix.split('/').filter(Boolean).map(() => '..'));
  step = 'load .agents/harness.json';
  loadedHarnessConfig = harnessConfig.loadHarnessConfig(repoRoot);
  step = 'read the scoped Git status';
  const raw = git(directory, 'status', '--porcelain=v1', '-z', '--no-renames', '--untracked-files=all', '--', '.');
  const status = raw.toString('utf8');
  if (!raw.equals(Buffer.from(status))) throw new Error('Unsupported path encoding');
  entries = status.split('\0').slice(0, -1).map((entry) => ({
    xy: entry.slice(0, 2),
    rel: entry.slice(3),
  }));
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
  const configExempt = harnessConfig.isExemptFromConfig(rel, repoRoot, loadedHarnessConfig);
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

for (const { xy, rel } of entries) {
  const full = path.join(repoRoot, rel);
  const label = /[\u0000-\u001f\u007f]/.test(rel) ? JSON.stringify(rel) : rel;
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
    const diffArgs = ['diff', '--no-ext-diff', '--no-textconv', '--text', '--no-color', '--no-renames', '--unified=0'];
    const stagedDiff = git(repoRoot, ...diffArgs, '--cached', '--', rel).toString('utf8');
    const unstagedDiff = git(repoRoot, ...diffArgs, '--', rel).toString('utf8');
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

console.log(`PASS: Audited ${scanned} modified/untracked file(s) with zero secret, stub, or test-tamper violations.`);
