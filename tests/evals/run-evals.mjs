import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const cliPath = path.join(repoRoot, 'bin', 'cli.mjs');
const scanScript = path.join(repoRoot, '.agents', 'skills', 'index-project', 'scripts', 'scan-repo.mjs');
const boardScript = path.join(repoRoot, '.agents', 'skills', 'to-tickets', 'scripts', 'validate-board.mjs');
const policyRules = require(path.join(repoRoot, '.agents', 'policy-rules.cjs'));
const harnessConfig = require(path.join(repoRoot, '.agents', 'harness-config.cjs'));

function withTempDir(prefix, fn) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  try {
    return fn(dir);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

function writeFile(root, relPath, content) {
  const target = path.join(root, relPath);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, content, 'utf8');
}

function evalGreenfieldInit() {
  withTempDir('aac-eval-greenfield-', (dir) => {
    execFileSync(process.execPath, [cliPath, 'init', '--target', dir], { encoding: 'utf8' });

    const skillDir = path.join(dir, '.agents', 'skills', 'project-init');
    assert.equal(fs.existsSync(path.join(skillDir, 'SKILL.md')), true, 'project-init SKILL.md missing');
    for (const tpl of ['prd-template.md', 'architecture-template.md', 'schema-template.md', 'openapi-template.yaml']) {
      assert.equal(fs.existsSync(path.join(skillDir, 'resources', tpl)), true, `Missing template ${tpl}`);
    }

    const presetsDir = path.join(dir, '.agents', 'harness-presets');
    const presets = fs.readdirSync(presetsDir).filter((f) => f.endsWith('.json')).sort();
    assert.deepEqual(presets, ['flutter.json', 'go.json', 'jvm.json', 'node-ts.json', 'python-fastapi.json', 'rust.json']);

    const contextMd = fs.readFileSync(path.join(dir, 'CONTEXT.md'), 'utf8');
    assert.match(contextMd, /_\[To be indexed/i, 'init must ship an unindexed CONTEXT.md template');
    assert.doesNotMatch(contextMd, /@rafaelghif\/aac-core/, 'init must not leak AAC repo CONTEXT.md');
    assert.equal(fs.existsSync(path.join(dir, 'docs')), false, 'init must leave docs/ untouched until user scaffolds');
  });
}

function evalBrownfieldCodemapStale() {
  withTempDir('aac-eval-codemap-', (dir) => {
    writeFile(dir, 'package.json', JSON.stringify({ name: 'eval-app', version: '1.0.0', scripts: { test: 'node --test' } }));
    writeFile(dir, 'src/index.js', 'export function greet(name) { return `hi ${name}`; }\n');

    const writeRes = spawnSync(process.execPath, [scanScript, '--root', dir, '--write-codemap'], { encoding: 'utf8' });
    assert.equal(writeRes.status, 0, writeRes.stderr);

    const codemapPath = path.join(dir, '.agents', 'memory', 'CODEMAP.md');
    assert.equal(fs.existsSync(codemapPath), true, 'CODEMAP.md must be written');
    const codemap = fs.readFileSync(codemapPath, 'utf8');
    for (const marker of ['indexedAtCommit', 'manifestHash', 'schemaHash', 'fileCount']) {
      assert.ok(codemap.includes(marker), `CODEMAP.md missing ${marker}`);
    }

    const freshRes = spawnSync(process.execPath, [scanScript, '--root', dir, '--check-stale'], { encoding: 'utf8' });
    assert.equal(freshRes.status, 0, `Expected fresh exit 0, got ${freshRes.status}: ${freshRes.stderr}`);

    writeFile(dir, 'package.json', JSON.stringify({ name: 'eval-app', version: '1.1.0', scripts: { test: 'node --test' } }));
    const staleRes = spawnSync(process.execPath, [scanScript, '--root', dir, '--check-stale'], { encoding: 'utf8' });
    assert.equal(staleRes.status, 2, `Expected stale exit 2, got ${staleRes.status}`);
    assert.match(`${staleRes.stdout}\n${staleRes.stderr}`, /--write-codemap/, 'Stale output must include remediation command');

    const regenRes = spawnSync(process.execPath, [scanScript, '--root', dir, '--write-codemap'], { encoding: 'utf8' });
    assert.equal(regenRes.status, 0, regenRes.stderr);
    const afterRes = spawnSync(process.execPath, [scanScript, '--root', dir, '--check-stale'], { encoding: 'utf8' });
    assert.equal(afterRes.status, 0, `Expected fresh exit 0 after regen, got ${afterRes.status}`);
  });
}

function evalSqlWarnVsStrict() {
  const sql = 'DROP TABLE legacy_sessions;\n';
  const file = 'db/migrations/20261226_drop_legacy.sql';

  const warnCfg = harnessConfig.validateHarnessConfig({ version: 2 });
  const warnResult = policyRules.evaluateSqlMigration(sql, file, warnCfg);
  assert.ok(warnResult, 'warn mode must detect destructive SQL');
  assert.equal(warnResult.decision, 'ask');
  assert.match(warnResult.reason, /Expand-Migrate-Contract/);

  const strictCfg = harnessConfig.validateHarnessConfig({ version: 2, enforcement: { sqlGuard: 'strict' } });
  const strictResult = policyRules.evaluateSqlMigration(sql, file, strictCfg);
  assert.ok(strictResult, 'strict mode must detect destructive SQL');
  assert.equal(strictResult.decision, 'force_ask');

  const allowedCfg = harnessConfig.validateHarnessConfig({
    version: 2,
    enforcement: { sqlGuard: 'strict' },
    sqlGuard: { allowDestructive: true },
  });
  assert.equal(policyRules.evaluateSqlMigration(sql, file, allowedCfg), null);
}

function evalTicketScopeDrift() {
  withTempDir('aac-eval-scope-', (dir) => {
    const git = (...args) => execFileSync('git', args, { cwd: dir, stdio: 'pipe' });
    git('init', '-q');
    git('config', 'user.name', 'Eval Runner');
    git('config', 'user.email', 'eval@example.test');

    writeFile(dir, 'src/ok.js', 'export const ok = 1;\n');
    writeFile(dir, 'src/drift.js', 'export const drift = 1;\n');
    writeFile(dir, '.agents/memory/sprint/tickets/01-slice.md', [
      '# Ticket #1: Eval Slice',
      '',
      '- **Status**: `in-progress`',
      '',
      '### Exact File Touchpoints',
      '| Action | File Path |',
      '| :--- | :--- |',
      '| `MODIFY` | `src/ok.js` |',
      '',
      '### Do-Not-Invent',
      '- Keep scope narrow.',
      '',
    ].join('\n'));
    writeFile(dir, '.agents/memory/sprint/STATE.json', JSON.stringify({
      version: 2,
      feature: 'eval-scope',
      spec: '.agents/memory/specs/eval.md',
      goal: 'Check scope drift',
      verificationCommand: 'npm test',
      boardStatus: 'IN_PROGRESS',
      decisions: [],
      tickets: [{
        id: '#1',
        wave: 'Wave 1',
        title: 'Eval Slice',
        file: 'tickets/01-slice.md',
        status: 'in-progress',
        type: 'feature',
        sliceType: 'vertical',
        blockedBy: [],
        externalBlocker: null,
        outOfScope: [],
        doNotInvent: ['Keep scope narrow'],
        touchpoints: ['MODIFY src/ok.js'],
        steps: [{ text: 'Edit ok.js', done: false }],
        acceptance: [{ id: 'AC-01', ears: 'WHEN edited, THE module SHALL stay in scope.', passes: false, evidence: '', locked: true }],
        downstreamContracts: [],
        reviewVerdict: null,
        commitSha: null,
      }],
    }, null, 2));

    git('add', '.');
    git('commit', '-qm', 'baseline');

    writeFile(dir, 'src/drift.js', 'export const drift = 2;\n');
    const statePath = path.join(dir, '.agents', 'memory', 'sprint', 'STATE.json');

    const warnRes = spawnSync(process.execPath, [boardScript, statePath, '--check-scope'], { cwd: dir, encoding: 'utf8' });
    assert.equal(warnRes.status, 0, `warn mode must exit 0: ${warnRes.stderr}`);
    assert.match(`${warnRes.stdout}\n${warnRes.stderr}`, /src\/drift\.js/, 'warn output must list out-of-scope file');

    const strictRes = spawnSync(process.execPath, [boardScript, statePath, '--check-scope', '--strict'], { cwd: dir, encoding: 'utf8' });
    assert.equal(strictRes.status, 1, 'strict mode must exit 1 on out-of-scope edits');
    assert.match(`${strictRes.stdout}\n${strictRes.stderr}`, /src\/drift\.js/, 'strict output must list out-of-scope file');
  });
}

function evalPresetAndDoctor() {
  withTempDir('aac-eval-doctor-', (dir) => {
    const presetSrc = path.join(repoRoot, '.agents', 'harness-presets', 'node-ts.json');
    const presetRaw = fs.readFileSync(presetSrc, 'utf8');
    const validated = harnessConfig.validateHarnessConfig(JSON.parse(presetRaw));
    assert.equal(validated.version, 2);

    execFileSync(process.execPath, [cliPath, 'init', '--target', dir], { encoding: 'utf8' });
    writeFile(dir, 'package.json', JSON.stringify({ name: 'doctor-eval', version: '1.0.0', scripts: { test: 'node --test' } }));
    writeFile(dir, '.agents/harness.json', presetRaw);
    writeFile(dir, 'CONTEXT.md', '# Project Context\n\nIndexed doctor-eval repository.\n');
    writeFile(dir, 'docs/PRD.md', '# PRD\n\nApplication requirements.\n');

    const writeRes = spawnSync(process.execPath, [scanScript, '--root', dir, '--write-codemap'], { encoding: 'utf8' });
    assert.equal(writeRes.status, 0, writeRes.stderr);

    const doctorRes = spawnSync(process.execPath, [cliPath, 'doctor', '--target', dir, '--strict', '--json'], { encoding: 'utf8' });
    assert.equal(doctorRes.status, 0, `doctor --strict failed: ${doctorRes.stdout}\n${doctorRes.stderr}`);
    const report = JSON.parse(doctorRes.stdout);
    assert.equal(report.ok, true);
    assert.equal(report.status, 'pass');
    const checkIds = report.checks.map((c) => c.id).sort();
    assert.deepEqual(checkIds, ['codemap', 'context', 'harness-config', 'hooks', 'init-command', 'manifest', 'markdown-links']);
    assert.ok(report.checks.every((c) => c.status === 'pass'), `Expected all checks pass: ${JSON.stringify(report.checks)}`);
  });
}

const SCENARIOS = [
  ['greenfield-init', evalGreenfieldInit],
  ['brownfield-codemap-stale', evalBrownfieldCodemapStale],
  ['sql-warn-vs-strict', evalSqlWarnVsStrict],
  ['ticket-scope-drift', evalTicketScopeDrift],
  ['preset-and-doctor', evalPresetAndDoctor],
];

export function runEvals() {
  const started = Date.now();
  const results = [];
  for (const [name, fn] of SCENARIOS) {
    const t0 = Date.now();
    try {
      fn();
      results.push({ name, ok: true, durationMs: Date.now() - t0 });
    } catch (err) {
      results.push({ name, ok: false, durationMs: Date.now() - t0, error: err?.message || String(err) });
    }
  }
  const totalMs = Date.now() - started;
  const failed = results.filter((r) => !r.ok);
  return { ok: failed.length === 0, totalMs, results, failed };
}

const isDirectRun = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isDirectRun) {
  const summary = runEvals();
  for (const r of summary.results) {
    if (r.ok) {
      console.log(`PASS ${r.name} (${r.durationMs}ms)`);
    } else {
      console.error(`FAIL ${r.name} (${r.durationMs}ms): ${r.error}`);
    }
  }
  console.log(`Eval smoke: ${summary.results.length - summary.failed.length}/${summary.results.length} passed in ${summary.totalMs}ms`);
  if (!summary.ok || summary.totalMs >= 20000) {
    if (summary.totalMs >= 20000) {
      console.error(`FAIL eval:smoke exceeded 20000ms budget (${summary.totalMs}ms)`);
    }
    process.exit(1);
  }
}
