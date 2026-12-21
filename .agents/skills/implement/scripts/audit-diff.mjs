#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import readBounded from '../../../bounded-file.cjs';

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
const rootIdx = args.indexOf('--root');
if (rootIdx !== -1 && args[rootIdx + 1]) rootDir = path.resolve(args[rootIdx + 1]);

function isDocOrExample(file) {
  return /\.md$|\.example(?:\.[^.]+)?$|aac\.test\.mjs$|(?:^|[\\/])(?:hooks|package)\.json$/i.test(file);
}

function isExempt(file) {
  return /(\.(?:test|spec)\.[cm]?[jt]sx?|_(?:test)\.(?:dart|go|py|rb)|(?:^|[\\/])test_.*\.py|(?:Test|Tests)\.(?:kt|java|swift))|(?:^|[\\/])(?:test|tests|__tests__|integration_test|fixtures?|mocks?)[\\/]/i.test(file) || isDocOrExample(file);
}

let diffFiles;
let repoRoot;
let step = 'resolve the Git repository';
try {
  const git = (cwd, ...args) => execFileSync('git', ['--literal-pathspecs', ...args], {
    cwd, stdio: ['ignore', 'pipe', 'ignore'], timeout: 5000, killSignal: 'SIGKILL', maxBuffer: maxFileBytes,
    env: { ...process.env, GIT_OPTIONAL_LOCKS: '0' },
  });
  const directory = fs.realpathSync.native(rootDir);
  const prefix = git(directory, 'rev-parse', '--show-prefix').toString().replace(/\r?\n$/, '');
  // Git emits root-relative paths in porcelain output, even with a scoped working directory.
  repoRoot = path.resolve(directory, ...prefix.split('/').filter(Boolean).map(() => '..'));
  step = 'read the scoped Git status';
  const raw = git(directory, 'status', '--porcelain=v1', '-z', '--no-renames', '--untracked-files=all', '--', '.');
  const status = raw.toString('utf8');
  if (!raw.equals(Buffer.from(status))) throw new Error('Unsupported path encoding');
  diffFiles = status.split('\0').slice(0, -1).map((entry) => entry.slice(3));
  if (diffFiles.length > 4096) throw new Error('Changed-file limit');
} catch (error) {
  const detail = Number.isInteger(error.status) ? ` (exit ${error.status})`
    : /^[A-Z_]+$/.test(error.code ?? '') ? ` (${error.code})` : '';
  console.error(`FAIL: Unable to ${step} within the audit budget${detail}.`);
  process.exit(1);
}

const findings = [];
let findingCount = 0;
let scanned = 0;
let remaining = 48 * 1024 * 1024;
const addFinding = (finding) => {
  findingCount++;
  if (findings.length < maxFindings) findings.push(finding);
};
const secretRules = [
  ['aws-key', /(?:A3T[A-Z0-9]|AKIA|ASIA)[A-Z0-9]{16}/],
  ['github-token', /(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9_]{20,255}/],
  ['slack-token', /xox[baprs]-[0-9a-zA-Z-]{10,48}/],
  ['gcp-key', /AIza[0-9A-Za-z\-_]{35}/],
  ['stripe-key', /sk_(?:live|test)_[0-9a-zA-Z]{16,}/],
  ['db-uri-password', /(?:postgres|postgresql|mysql|mariadb|mongodb(?:\+srv)?|redis|rediss|amqp|amqps):\/\/[^:\s/${}<>]+:[^@\s/${}<>]{4,}@[^\s/]+/i],
  ['jwt-literal', /(?:^|[\s=:'"`])eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/],
  ['private-key', /-----BEGIN (?:RSA |EC |DSA |OPENSSH |PGP )?PRIVATE KEY-----/],
];
const disallowedPatternRe = /(?:\b(?:const|let|var|final)\s+(?:mock|fake|dummy|stub)\w*\s*(?::[^=]+)?=|\b(?:function|class)\s+\w*(?:mock|fake|dummy|stub)\w*|\b(?:dummy|fake|mock|stub)[-_]?(?:id|token|key|user|db|store|repo|repository)\b|TODO:\s*(?:implement|add|fix))/i;
const tamperRe = /\b(?:\.skip\s*\(|it\.skip|test\.skip|describe\.skip|xit\s*\(|xdescribe\s*\(|skip:\s*true|@pytest\.mark\.(?:skip|xfail)|@unittest\.skip|\bt\.Skip\b|expect\s*\(\s*true\s*\)\.toBe\s*\(\s*true\s*\)|expect\s*\(\s*true\s*,\s*isTrue\s*\)|\bassert(?:\.ok)?\s*\(\s*true\s*\))/;
const hardcodedUrlRe = /https?:\/\/(?:localhost|127\.0\.0\.1)(?::\d+)?/i;

for (const rel of diffFiles) {
  const full = path.join(repoRoot, rel);
  const label = /[\u0000-\u001f\u007f]/.test(rel) ? JSON.stringify(rel) : rel;
  let content;
  try {
    const info = fs.lstatSync(full, { throwIfNoEntry: false });
    if (!info) continue;
    const parent = fs.realpathSync.native(path.dirname(full));
    if (path.relative(parent, path.dirname(full)) !== '' || !info.isFile()) throw new Error('Unsupported file');
    const bytes = readBounded(full, Math.min(remaining, maxFileBytes));
    remaining -= bytes.length;
    content = bytes.toString('utf8');
    scanned++;
  } catch {
    addFinding(`${label} [UNVERIFIED] Changed file is outside the regular-file scan or size budget. Inspect it directly.`);
    continue;
  }

  const lines = content.split('\n');
  const testOrDoc = isExempt(rel);
  const docOrExample = isDocOrExample(rel);
  const isTestOnly = /(\.(?:test|spec)\.[cm]?[jt]sx?|_(?:test)\.(?:dart|go|py|rb)|(?:^|[\\/])test_.*\.py|(?:Test|Tests)\.(?:kt|java|swift))|(?:^|[\\/])(?:test|tests|__tests__|integration_test)[\\/]/i.test(rel);

  lines.forEach((line, idx) => {
    const ln = idx + 1;
    if (!docOrExample) {
      for (const [ruleId, ruleRe] of secretRules) {
        if (ruleRe.test(line)) {
          addFinding(`${label}:${ln} [SECRET:${ruleId}] Credential/key literal detected (<REDACTED>).`);
        }
      }
    }
    if (!testOrDoc) {
      if (disallowedPatternRe.test(line)) addFinding(`${label}:${ln} [FAKE/STUB] Mock/dummy/TODO pattern in production file.`);
      if (hardcodedUrlRe.test(line)) addFinding(`${label}:${ln} [CONFIG] Hardcoded localhost URL in production code—externalize to config.`);
    }
    if (isTestOnly && tamperRe.test(line) && !/aac\.test\.mjs$/i.test(rel)) {
      addFinding(`${label}:${ln} [TEST-TAMPER] Test skip or tautological assertion detected.`);
    }
  });
}

if (findingCount) {
  console.error(`FAIL (${findingCount} finding(s)):`);
  for (const f of findings) console.error(`- ${f}`);
  if (findingCount > maxFindings) console.error(`Showing the first ${maxFindings} findings. Resolve or scope the remaining files for verification.`);
  process.exit(1);
}

console.log(`PASS: Audited ${scanned} modified/untracked file(s) with zero secret, stub, or test-tamper violations.`);
