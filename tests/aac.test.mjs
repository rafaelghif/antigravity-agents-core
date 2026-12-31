import assert from 'node:assert/strict';
import { exec, execFileSync, spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const cliPath = path.join(repoRoot, 'bin', 'cli.mjs');
const hooksJsonPath = path.join(repoRoot, '.agents', 'hooks.json');

function cleanHookEnv(extraEnv = {}) {
  const childEnv = { ...process.env };
  delete childEnv.AAC_QUALITY_GATE_RUNNING;
  delete childEnv.AAC_SKIP_STOP_TEST;
  delete childEnv.AAC_STOP_CACHE;
  delete childEnv.AAC_STOP_CACHE_CROSS_SESSION;
  delete childEnv.AAC_STOP_NO_CACHE;
  return { ...childEnv, ...extraEnv };
}

function runHook(command, stdinJson, workspace = repoRoot, env = {}) {
  return runHookRaw(command, JSON.stringify(stdinJson), workspace, env);
}

function runHookRaw(command, rawInput, workspace = repoRoot, env = {}) {
  const res = spawnSync(command, {
    shell: true,
    cwd: path.join(workspace, '.agents'),
    input: rawInput,
    encoding: 'utf8',
    timeout: 5000,
    env: cleanHookEnv(env),
  });
  assert.equal(res.status, 0, `Hook failed: ${res.stderr}`);
  return JSON.parse(res.stdout.trim());
}

function hookCommand(hooks, name) {
  return hooks[name].PreToolUse[0].hooks[0].command;
}

function canRun(command, args) {
  const res = spawnSync(command, args, { encoding: 'utf8' });
  return !res.error && res.status === 0;
}

function readFrontmatter(filePath) {
  const raw = fs.readFileSync(filePath, 'utf8');
  const match = raw.match(/^---\r?\n([\s\S]+?)\r?\n---/);
  assert.ok(match, `Missing YAML frontmatter in ${path.relative(repoRoot, filePath)}`);
  return match[1];
}

function frontmatterValue(frontmatter, key) {
  const match = frontmatter.match(new RegExp(`^${key}:\\s*(.+)$`, 'm'));
  return match ? match[1].trim().replace(/^"(.*)"$/, '$1') : undefined;
}

test('SLNX solutions are indexed and trigger CODEMAP notices on edits', (t) => {
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'aac-slnx-index-'));
  t.after(() => fs.rmSync(cwd, { recursive: true, force: true }));
  const solution = path.join(cwd, 'App.slnx');
  fs.writeFileSync(solution, '<Solution />\n');
  const scanScript = path.join(repoRoot, '.agents/skills/index-project/scripts/scan-repo.mjs');
  const scan = (...args) => spawnSync(process.execPath, [scanScript, '--root', cwd, ...args], { encoding: 'utf8' });

  const result = scan('--json');
  assert.equal(result.status, 0, result.stderr);
  const report = JSON.parse(result.stdout);
  assert.deepEqual(report.manifests, ['App.slnx']);
  assert.ok(report.stacks.includes('.NET'));
  assert.deepEqual(report.commands.build, ['dotnet build']);
  assert.deepEqual(report.commands.test, ['dotnet test']);

  const { buildSessionStart } = require(path.join(repoRoot, '.agents/session-start.cjs'));
  const sessionStart = () => JSON.stringify(buildSessionStart({ workspacePaths: [cwd] }));
  assert.match(sessionStart(), /Missing CONTEXT\.md/);
  assert.equal(scan('--write-codemap').status, 0);
  assert.equal(scan('--check-stale').status, 0);

  fs.writeFileSync(solution, '<Solution>\n  <Folder Name="/Tests/" />\n</Solution>\n');
  assert.equal(scan('--check-stale').status, 2);
  assert.match(sessionStart(), /Stale CODEMAP\.md/);
  const { processPostEdit } = require(path.join(repoRoot, '.agents/post-edit.cjs'));
  const edit = processPostEdit({ workspacePaths: [cwd], toolCall: { args: { TargetFile: solution } }, result: 'Edited' });
  assert.match(edit.overwriteResult, /Stale CODEMAP\.md/);

  fs.writeFileSync(path.join(cwd, 'A.csproj'), '<Project />\n');
  fs.mkdirSync(path.join(cwd, 'A.slnx'));
  const mixed = scan('--json');
  assert.equal(mixed.status, 0, mixed.stderr);
  assert.deepEqual(JSON.parse(mixed.stdout).manifests, ['A.csproj', 'App.slnx']);
  assert.equal(scan('--write-codemap').status, 0);
  fs.writeFileSync(solution, '<Solution />\n');
  assert.equal(scan('--check-stale').status, 2, 'The solution remains tracked when a .csproj is present');
});

test('SLNX workspaces use the configured .NET Stop gate', (t) => {
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'aac-slnx-stop-'));
  t.after(() => fs.rmSync(cwd, { recursive: true, force: true }));
  execFileSync('git', ['init', '-q'], { cwd });
  fs.mkdirSync(path.join(cwd, '.agents'));
  fs.writeFileSync(path.join(cwd, '.agents/harness.json'), JSON.stringify({
    version: 2,
    gates: {
      '*.csproj': [{ gate: 'test', command: [process.execPath, '-e', 'process.exit(19)'] }],
      'Existing.csproj': [{ gate: 'test', command: [process.execPath, '-e', 'process.exit(23)'] }],
    },
  }));
  const app = path.join(cwd, 'apps', 'service');
  fs.mkdirSync(app, { recursive: true });
  fs.writeFileSync(path.join(app, 'App.slnx'), '<Solution />\n');

  const hooks = JSON.parse(fs.readFileSync(hooksJsonPath, 'utf8'));
  const command = hooks['quality-gate-stop-sensor'].Stop[0].command;
  const result = runHook(command, { terminationReason: 'NO_TOOL_CALL', workspacePaths: [cwd] });
  assert.equal(result.decision, 'continue');
  assert.match(result.reason, /exit(?:ed with)? (?:code )?19/i);

  fs.writeFileSync(path.join(app, 'Existing.csproj'), '<Project />\n');
  const mixed = runHook(command, { terminationReason: 'NO_TOOL_CALL', workspacePaths: [cwd] });
  assert.equal(mixed.decision, 'continue');
  assert.match(mixed.reason, /exit(?:ed with)? (?:code )?23/i, 'Adding SLNX must preserve an existing project-specific gate');
});

test('Handoff snapshot detects stale verification without reading logs or changing Git state', () => {
  const script = path.join(repoRoot, '.agents/skills/handoff/scripts/checkpoint.mjs');
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'aac-checkpoint-'));
  const git = (...args) => execFileSync('git', args, { cwd, stdio: 'pipe' });
  const write = (file, content) => {
    const target = path.join(cwd, file);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, content);
  };
  const checkpoint = (...args) => spawnSync(process.execPath, [script, ...args], { cwd, encoding: 'utf8' });
  const capture = () => {
    const result = checkpoint();
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout.trim(), /^v1:[a-f0-9]{64}$/);
    return result.stdout.trim();
  };
  try {
    git('init', '-q');
    assert.equal(checkpoint().status, 2, 'An unborn branch has no verification base');
    git('config', 'user.name', 'Test');
    git('config', 'user.email', 'test@example.test');
    write('service file.js', 'export const limit = 1;\n');
    write('.gitignore', '.env\n');
    git('add', '.');
    git('commit', '-qm', 'baseline');

    const baseline = capture();
    write('.scratch/handoff.md', 'Local checkpoint');
    write('.agents/memory/sprint/HANDOFF.md', 'Sprint checkpoint');
    write('.env', 'ignored input');
    assert.equal(checkpoint(baseline).stdout.trim(), 'CURRENT');

    for (const flag of ['assume-unchanged', 'skip-worktree']) {
      git('update-index', `--${flag}`, 'service file.js');
      write('service file.js', 'export const limit = 4;\n');
      assert.equal(checkpoint(baseline).status, 2, `Hidden Git worktree changes (${flag}) must be unavailable`);
      git('update-index', `--no-${flag}`, 'service file.js');
      write('service file.js', 'export const limit = 1;\n');
    }

    write('service file.js', 'export const limit = 2;\n');
    assert.equal(checkpoint(baseline).status, 1);
    git('add', 'service file.js');
    write('service file.js', 'export const limit = 1;\n');
    assert.equal(checkpoint(baseline).status, 1, 'Index-only change must be detected');
    const staged = capture();
    assert.equal(checkpoint(staged).status, 0);

    write('untracked file.bin', Buffer.from([0, 1, 2]));
    assert.equal(checkpoint(staged).status, 1);
    const untracked = capture();
    write('untracked file.bin', Buffer.from([0, 1, 3]));
    assert.equal(checkpoint(untracked).status, 1, 'Equal-size binary edits must be detected');
    write('untracked file.bin', Buffer.alloc(8 * 1024 * 1024 + 1));
    const overBudget = checkpoint();
    assert.equal(overBudget.status, 2);
    assert.match(overBudget.stderr, /UNAVAILABLE/);
    assert.doesNotMatch(overBudget.stderr, /untracked file\.bin/);
  } finally {
    fs.rmSync(cwd, { recursive: true, force: true });
  }
});

test('Installer preflight rejects invalid inputs before changing managed files and supports retry', (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'aac-install-preflight-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const run = (command, target, ...flags) => spawnSync(process.execPath, [cliPath, command, '--target', target, ...flags], { encoding: 'utf8' });
  const hooks = path.join(root, '.agents', 'hooks.json');
  fs.mkdirSync(path.dirname(hooks));
  fs.writeFileSync(hooks, '{ malformed');
  const rejected = run('init', root);
  assert.equal(rejected.status, 1);
  assert.match(rejected.stderr, /hooks\.json is malformed/);
  assert.equal(fs.existsSync(path.join(root, 'AGENTS.md')), false);
  assert.equal(fs.existsSync(path.join(root, '.agents', 'stop-quality.cjs')), false);
  assert.equal(fs.existsSync(path.join(root, '.agents', '.aac-manifest.json')), false);

  fs.writeFileSync(hooks, '{}');
  const installed = run('init', root);
  assert.equal(installed.status, 0, installed.stderr);
  const agents = path.join(root, 'AGENTS.md');
  fs.appendFileSync(agents, '\n<!-- user edit -->\n');
  const current = fs.readFileSync(agents);
  const manifest = path.join(root, '.agents', '.aac-manifest.json');
  const manifestBefore = fs.readFileSync(manifest);
  const blockedDestination = path.join(root, '.agents', 'rules', 'coding-standards.md');
  fs.renameSync(blockedDestination, `${blockedDestination}.saved`);
  fs.mkdirSync(blockedDestination);

  const rejectedUpgrade = run('upgrade', root, '--force');
  assert.equal(rejectedUpgrade.status, 1);
  assert.match(rejectedUpgrade.stderr, /coding-standards\.md/);
  assert.deepEqual(fs.readFileSync(agents), current);
  assert.deepEqual(fs.readFileSync(manifest), manifestBefore);

  fs.rmdirSync(blockedDestination);
  fs.renameSync(`${blockedDestination}.saved`, blockedDestination);
  const retry = run('upgrade', root);
  assert.equal(retry.status, 0, retry.stderr);
  assert.deepEqual(fs.readFileSync(agents), current);
  assert.ok(fs.existsSync(`${agents}.aac-new`));

  const absentTarget = path.join(root, 'absent', 'target');
  const preview = run('init', absentTarget, '--dry-run');
  assert.equal(preview.status, 0, preview.stderr);
  assert.equal(fs.existsSync(path.join(root, 'absent')), false);
});

test('Installed hooks preserve local settings and doctor and uninstall detect invalid configuration', (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'aac-hook-install-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const run = (cmd, ...flags) => spawnSync(process.execPath, [cliPath, cmd, '--target', root, ...flags], { encoding: 'utf8' });
  assert.equal(run('init').status, 0);
  const hooksPath = path.join(root, '.agents/hooks.json');
  const manifest = path.join(root, '.agents/.aac-manifest.json');
  const hooks = JSON.parse(fs.readFileSync(hooksPath));
  const gate = hooks['git-destructive-guard'];
  gate.enabled = false;
  gate.PreToolUse[0].hooks[0].timeout = 17;
  hooks.personal = { enabled: false, Stop: [] };
  fs.writeFileSync(hooksPath, JSON.stringify(hooks));
  assert.equal(run('upgrade').status, 0);
  assert.deepEqual(JSON.parse(fs.readFileSync(hooksPath)), hooks);

  gate.PreToolUse[0].hooks[0].command = 'node ./team-hook.cjs';
  fs.writeFileSync(hooksPath, JSON.stringify(hooks));
  assert.equal(run('upgrade').status, 0);
  assert.deepEqual(JSON.parse(fs.readFileSync(hooksPath)), hooks);
  assert.match(JSON.parse(fs.readFileSync(`${hooksPath}.aac-new`))['git-destructive-guard'].PreToolUse[0].hooks[0].command, /run-hook/);
  assert.equal(run('uninstall').status, 1);
  assert.ok(fs.existsSync(path.join(root, '.agents/run-hook.cjs')));

  fs.writeFileSync(hooksPath, '{ malformed');
  const doctor = run('doctor', '--strict', '--json');
  assert.equal(JSON.parse(doctor.stdout).checks.find(({ id }) => id === 'hooks').status, 'fail');
  assert.equal(run('uninstall', '--force').status, 1);
  assert.ok(fs.existsSync(manifest));
  fs.unlinkSync(hooksPath);
  const missing = run('doctor', '--strict', '--json');
  assert.equal(JSON.parse(missing.stdout).checks.find(({ id }) => id === 'hooks').status, 'fail');
  fs.writeFileSync(hooksPath, JSON.stringify(hooks));
  assert.equal(run('uninstall', '--force').status, 0);
  assert.deepEqual(JSON.parse(fs.readFileSync(hooksPath)), { personal: hooks.personal });
});

test('Stop checks fresh evidence after ignored inputs change and reports an unavailable strict index', (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'aac-stop-evidence-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const write = (file, text) => fs.writeFileSync(path.join(root, file), text);
  const git = (...args) => execFileSync('git', args, {
    cwd: root,
    env: { ...process.env, GIT_AUTHOR_NAME: 'Test', GIT_AUTHOR_EMAIL: 'test@example.invalid', GIT_COMMITTER_NAME: 'Test', GIT_COMMITTER_EMAIL: 'test@example.invalid' },
  });
  git('init', '-q');
  write('.gitignore', 'local-input.txt\n');
  write('package.json', JSON.stringify({ scripts: { test: 'node check.cjs' } }));
  write('check.cjs', "if (require('node:fs').readFileSync('local-input.txt', 'utf8') !== 'expected') process.exitCode = 1;\n");
  git('add', '.');
  git('commit', '-qm', 'baseline');
  write('source.js', 'export const feature = true;\n');
  write('local-input.txt', 'expected');
  const command = JSON.parse(fs.readFileSync(hooksJsonPath))['quality-gate-stop-sensor'].Stop[0].command;
  const stop = (extra) => runHook(command, {
    workspacePaths: [root], fullyIdle: true, terminationReason: 'NO_TOOL_CALL', conversationId: 'stop-evidence', ...extra,
  });
  assert.equal(stop().decision, 'allow');
  write('local-input.txt', 'changed');
  assert.equal(stop({ fullyIdle: false }).decision, 'continue');
  assert.match(stop().reason, /test.*failed/);

  fs.mkdirSync(path.join(root, '.agents/memory'), { recursive: true });
  write('.agents/harness.json', JSON.stringify({ version: 2, enforcement: { staleIndex: 'strict' } }));
  fs.mkdirSync(path.join(root, '.agents/memory/CODEMAP.md'));
  const strict = stop();
  assert.equal(strict.decision, 'continue');
  assert.match(strict.reason, /Strict CODEMAP verification unavailable/);
});

test('Board sync and committed PR audits validate locked decisions against earlier evidence', (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'aac-board-locks-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const rel = '.agents/memory/sprint/feature/STATE.json';
  const file = path.join(root, rel);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const state = JSON.parse(fs.readFileSync(path.join(repoRoot, '.agents/memory/sprint/STATE.json')));
  const git = (...args) => execFileSync('git', args, {
    cwd: root, encoding: 'utf8',
    env: { ...process.env, GIT_AUTHOR_NAME: 'Test', GIT_AUTHOR_EMAIL: 'test@example.invalid', GIT_COMMITTER_NAME: 'Test', GIT_COMMITTER_EMAIL: 'test@example.invalid' },
  }).trim();
  const record = () => fs.writeFileSync(file, JSON.stringify(state));
  git('init', '-q');
  record();
  git('add', '.');
  git('commit', '-qm', 'baseline');
  const base = git('rev-parse', 'HEAD');
  state.decisions.find((item) => item.locked).statement += ' Revised after approval.';
  state.boardStatus = 'READY';
  record();
  const validator = path.join(repoRoot, '.agents/skills/to-tickets/scripts/validate-board.mjs');
  const before = fs.readFileSync(file);
  const sync = spawnSync(process.execPath, [validator, file, '--sync', '--check-locks'], { cwd: root, encoding: 'utf8' });
  assert.equal(sync.status, 1);
  assert.match(sync.stderr, /Locked decision/);
  assert.deepEqual(fs.readFileSync(file), before);
  git('add', '.');
  git('commit', '-qm', 'changed');
  const audit = () => spawnSync(process.execPath, [
    path.join(repoRoot, '.agents/skills/implement/scripts/audit-diff.mjs'), '--root', root, '--base', base, '--head', 'HEAD',
  ], { cwd: root, encoding: 'utf8' });
  assert.match(audit().stderr, /feature\/STATE\.json \[BOARD-LOCK\] Locked decision/);
  git('rm', rel);
  git('commit', '-qm', 'removed');
  assert.match(audit().stderr, /\[BOARD-LOCK\] Locked decision/);
});

test('CODEMAP validates canonical config and bounds metadata for many manifests', (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'aac-codemap-budget-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  fs.mkdirSync(path.join(root, '.agents'));
  const config = path.join(root, '.agents/harness.json');
  const scan = (...flags) => spawnSync(process.execPath, [
    path.join(repoRoot, '.agents/skills/index-project/scripts/scan-repo.mjs'), '--root', root, ...flags,
  ], { encoding: 'utf8' });
  fs.writeFileSync(config, JSON.stringify({ version: 2, codemap: { maxBytes: 3 } }));
  assert.equal(scan('--codemap').status, 1);
  fs.writeFileSync(config, JSON.stringify({ version: 2, codemap: { maxBytes: 4096 } }));
  for (let index = 0; index < 100; index++) {
    fs.writeFileSync(path.join(root, `solution-${index}-${'a'.repeat(65)}.slnx`), '<Solution />\n');
  }
  const rendered = scan('--codemap');
  assert.equal(rendered.status, 0, rendered.stderr);
  assert.ok(Buffer.byteLength(rendered.stdout) <= 4096);
  assert.match(rendered.stdout, /aac-manifests omitted/);
  const written = scan('--write-codemap', '--json');
  assert.equal(written.status, 0, written.stderr);
  const metadata = JSON.parse(written.stdout);
  assert.equal(metadata.written, '.agents/memory/CODEMAP.md');
  assert.ok(metadata.bytes <= 4096);
  assert.equal(scan('--check-stale').status, 0);
  fs.appendFileSync(path.join(root, `solution-99-${'a'.repeat(65)}.slnx`), '<!-- edited -->');
  assert.equal(scan('--check-stale').status, 2);
});

test('SessionStart suppresses a recent handoff recorded at a different Git revision', (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'aac-handoff-git-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const git = (...args) => execFileSync('git', args, {
    cwd: root, encoding: 'utf8',
    env: { ...process.env, GIT_AUTHOR_NAME: 'Test', GIT_AUTHOR_EMAIL: 'test@example.invalid', GIT_COMMITTER_NAME: 'Test', GIT_COMMITTER_EMAIL: 'test@example.invalid' },
  }).trim();
  git('init', '-qb', 'handoff-fixture');
  git('commit', '--allow-empty', '-qm', 'First revision');
  fs.mkdirSync(path.join(root, '.scratch'));
  fs.writeFileSync(path.join(root, '.scratch/handoff.md'), `# Session Handoff\n\n- **Git Base**: \`handoff-fixture@${git('rev-parse', 'HEAD')}\`\n`);
  const { buildSessionStart } = require(path.join(repoRoot, '.agents/session-start.cjs'));
  const bootstrap = () => JSON.stringify(buildSessionStart({ workspacePaths: [root] }));
  assert.match(bootstrap(), /\.scratch\/handoff\.md/);
  git('commit', '--allow-empty', '-qm', 'Next revision');
  assert.doesNotMatch(bootstrap(), /\.scratch\/handoff\.md/);
});

test('PR audit checks committed additions against merge-base policy from a clean checkout', (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'aac-pr-audit-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const git = (...args) => execFileSync('git', ['-c', 'user.name=AAC Test', '-c', 'user.email=aac@example.test', ...args], { cwd: root, encoding: 'utf8' }).trim();
  const write = (rel, text) => {
    const file = path.join(root, rel);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, text);
  };
  const script = path.join(repoRoot, '.agents/skills/implement/scripts/audit-diff.mjs');
  const audit = (scope, ...args) => spawnSync(process.execPath, [script, '--root', scope, ...args], { encoding: 'utf8' });
  git('init', '-q', '-b', 'base');
  write('.agents/harness.json', JSON.stringify({ version: 2, enforcement: { prodConsole: 'strict' } }));
  write('src/existing.js', 'console' + '.log("existing");\n');
  git('add', '.');
  git('commit', '-qm', 'baseline');
  git('checkout', '-q', '-b', 'feature');
  write('src/new file.js', 'console' + '.log("from feature");\n');
  write('other/noisy.js', 'console' + '.log("outside scope");\n');
  write('.agents/harness.json', JSON.stringify({ version: 2, enforcement: { prodConsole: 'off' } }));
  git('add', '.');
  git('commit', '-qm', 'feature');
  const head = git('rev-parse', 'HEAD');
  git('checkout', '-q', 'base');
  write('src/base-only.js', 'console' + '.log("from base");\n');
  git('add', '.');
  git('commit', '-qm', 'base advanced');
  const base = git('rev-parse', 'HEAD');

  assert.equal(git('status', '--porcelain'), '');
  assert.match(audit(root).stdout, /Audited 0 modified\/untracked/);
  const range = audit(root, '--base', base, '--head', head);
  assert.equal(range.status, 1);
  assert.match(range.stderr, /src\/new file\.js \[CONSOLE:/);
  assert.match(range.stderr, /other\/noisy\.js \[CONSOLE:/);
  assert.doesNotMatch(range.stderr, /existing\.js|base-only\.js|from feature/);

  const scoped = audit(path.join(root, 'src'), `--base=${base}`, `--head=${head}`);
  assert.equal(scoped.status, 1);
  assert.match(scoped.stderr, /src\/new file\.js \[CONSOLE:/);
  assert.doesNotMatch(scoped.stderr, /other\/noisy\.js/);

  const unchanged = audit(root, '--base', base, '--head', base);
  assert.equal(unchanged.status, 0, unchanged.stderr);
  assert.match(unchanged.stdout, /Audited 0 committed/);
  const unavailable = audit(root, '--base', 'missing-base', '--head', head);
  assert.equal(unavailable.status, 1);
  assert.match(unavailable.stderr, /resolve the base commit/);
  assert.doesNotMatch(unavailable.stdout, /PASS/);
  const incomplete = audit(root, '--head', head);
  assert.equal(incomplete.status, 1);
  assert.match(incomplete.stderr, /--base and --head must be provided together/);

  const shallow = path.join(root, 'shallow checkout');
  git('clone', '-q', '--no-local', '--depth', '1', '--no-single-branch', root, shallow);
  const shallowAudit = audit(shallow, '--base', base, '--head', head);
  assert.equal(shallowAudit.status, 1);
  assert.match(shallowAudit.stderr, /find a merge base/);
  assert.doesNotMatch(shallowAudit.stdout, /PASS/);
  git('-C', shallow, 'fetch', '-q', '--unshallow');
  const fetchedAudit = audit(shallow, '--base', base, '--head', head);
  assert.equal(fetchedAudit.status, 1);
  assert.match(fetchedAudit.stderr, /src\/new file\.js \[CONSOLE:/);

  const workflow = fs.readFileSync(path.join(repoRoot, '.github/workflows/verify.yml'), 'utf8');
  assert.match(workflow, /fetch-depth: \$\{\{ github\.event_name == 'pull_request'.*&& '0' \|\| '1' \}\}/);
  assert.match(workflow, /AAC_PR_BASE: \$\{\{ github\.event\.pull_request\.base\.sha \}\}/);
  assert.match(workflow, /AAC_PR_HEAD: \$\{\{ github\.event\.pull_request\.head\.sha \}\}/);
  assert.match(workflow, /audit-diff\.mjs --base "\$AAC_PR_BASE" --head "\$AAC_PR_HEAD"/);
});

test('P0-1 & P2-7: CLI init, idempotency, non-destructive upgrade, conflict backup, malformed hooks, dry-run, and uninstall', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'aac-cli-test-'));
  try {
    // 1. Dry-run performs zero writes
    execFileSync(process.execPath, [cliPath, 'init', '--target', tmpDir, '--dry-run'], { encoding: 'utf8' });
    assert.equal(fs.existsSync(path.join(tmpDir, 'AGENTS.md')), false);

    // 2. Fresh init creates expected tree & manifest (clean CONTEXT.md template, zero .agents/memory leakage)
    execFileSync(process.execPath, [cliPath, 'init', '--target', tmpDir], { encoding: 'utf8' });
    assert.equal(fs.existsSync(path.join(tmpDir, 'AGENTS.md')), true);
    assert.equal(fs.existsSync(path.join(tmpDir, 'CONTEXT.md')), true);
    const installedContext = fs.readFileSync(path.join(tmpDir, 'CONTEXT.md'), 'utf8');
    assert.match(installedContext, /_\[To be indexed/i, 'init must create a clean unindexed CONTEXT.md template');
    assert.doesNotMatch(installedContext, /@rafaelghif\/aac-core/, 'init must never leak AAC repo CONTEXT.md into target repos');
    assert.equal(fs.existsSync(path.join(tmpDir, '.agents', 'memory')), false, 'init must not copy AAC repo .agents/memory into target repos');
    assert.equal(fs.existsSync(path.join(tmpDir, '.agents', '.aac-manifest.json')), true);
    const waveSkill = path.join(tmpDir, '.agents', 'skills', 'wave-execute', 'SKILL.md');
    assert.match(fs.readFileSync(waveSkill, 'utf8'), /requests a legacy wave by name/);
    assert.equal(fs.existsSync(path.join(tmpDir, '.agents', 'skills', 'handoff', 'scripts', 'checkpoint.mjs')), true);
    assert.equal(fs.existsSync(path.join(tmpDir, '.agents', 'skills', 'perf-audit', 'SKILL.md')), true);
    assert.equal(fs.existsSync(path.join(tmpDir, '.agents', 'agents', 'security-auditor.md')), true);
    assert.equal(fs.existsSync(path.join(tmpDir, '.agents', 'agents', 'architecture-planner.md')), true);
    assert.equal(fs.existsSync(path.join(tmpDir, 'package.json')), false);

    const template = file => fs.readFileSync(path.join(tmpDir, '.agents', 'skills', file), 'utf8');
    const proof = template('to-tickets/resources/ticket-template.md');
    for (const phase of ['Red', 'Green', 'Refactor', 'Full verification']) {
      const row = proof.split('\n').find(line => line.startsWith('| ' + phase + ' |'));
      assert.ok(row && row.includes('<command>') && row.includes('<exit>'), phase + ' needs reproducible proof');
    }
    for (const form of [proof, template('handoff/resources/progress-template.md')]) {
      assert.match(form, /timeout.*incomplete.*pending/i);
    }

    // 2a. Create user project-owned .agents/memory files; upgrade & uninstall must never touch them
    const userLessonPath = path.join(tmpDir, '.agents', 'memory', 'LESSONS.md');
    fs.mkdirSync(path.dirname(userLessonPath), { recursive: true });
    fs.writeFileSync(userLessonPath, '# User Project Lessons\n');

    // 2b. The MCP templates referenced by SECURITY.md and docs/agents/issue-tracker.md must actually ship.
    const mcpExamplePath = path.join(tmpDir, '.agents', 'mcp_config.example.json');
    const mcpEnvExamplePath = path.join(tmpDir, '.agents', 'mcp.env.example');
    assert.equal(fs.existsSync(mcpExamplePath), true, 'init must install .agents/mcp_config.example.json (documented copy source)');
    assert.equal(fs.existsSync(mcpEnvExamplePath), true, 'init must install .agents/mcp.env.example');
    assert.equal(fs.existsSync(path.join(tmpDir, '.agents', 'git-guard.cjs')), true, 'init must install .agents/git-guard.cjs');
    assert.equal(fs.existsSync(path.join(tmpDir, '.agents', 'stop-quality.cjs')), true, 'init must install the Stop runner');
    assert.equal(fs.existsSync(path.join(tmpDir, '.agents', 'bounded-file.cjs')), true, 'init must install the shared input reader');
    assert.equal(fs.existsSync(path.join(tmpDir, '.agents', 'policy-rules.cjs')), true, 'init must install the shared policy rules');
    assert.equal(fs.existsSync(path.join(tmpDir, '.agents', 'harness-config.cjs')), true, 'init must install harness-config.cjs');
    assert.equal(fs.existsSync(path.join(tmpDir, '.agents', 'post-command.cjs')), true, 'init must install post-command.cjs');
    assert.equal(fs.existsSync(path.join(tmpDir, '.agents', 'post-edit.cjs')), true, 'init must install post-edit.cjs');
    assert.equal(fs.existsSync(path.join(tmpDir, '.agents', 'session-start.cjs')), true, 'init must install session-start.cjs');
    assert.equal(fs.existsSync(path.join(tmpDir, '.agents', 'harness.example.json')), true, 'init must install harness.example.json');
    assert.equal(fs.existsSync(path.join(tmpDir, '.agents', 'harness.json')), false, 'init must not copy AAC repo-local harness.json into target repos');
    execFileSync(process.execPath, [cliPath, 'upgrade', '--target', tmpDir], { encoding: 'utf8' });
    assert.equal(fs.existsSync(path.join(tmpDir, '.scratch', 'backups')), false, 'unchanged hook configuration needs no backup');
    assert.doesNotMatch(fs.readFileSync(mcpExamplePath, 'utf8'), /"(?:token|password|secret|apiKey)"\s*:\s*"[^"$]/, 'MCP template must not embed literal credentials');
    const mcpJson = JSON.parse(fs.readFileSync(mcpExamplePath, 'utf8'));
    assert.equal(Object.keys(mcpJson.mcpServers).length, 1, 'MCP template must follow DRY and define exactly one canonical server entry');
    const github = mcpJson.mcpServers.github;
    assert.equal(github.command, undefined, 'Remote MCP must not launch a local process');
    assert.equal(github.serverUrl, 'https://api.githubcopilot.com/mcp/');
    assert.equal(github.headers.Authorization, 'Bearer YOUR_GITHUB_PAT', 'MCP template must contain only a PAT placeholder');
    assert.equal(github.headers['X-MCP-Readonly'], 'true');
    assert.equal(github.headers['X-MCP-Toolsets'], 'issues,pull_requests');

    // 3. Modify AGENTS.md, a rule, CONTEXT.md, and add a custom hook + toggle enabled: false
    const agentsPath = path.join(tmpDir, 'AGENTS.md');
    fs.appendFileSync(agentsPath, '\n<!-- Custom User Constitution Line -->\n');
    const rulePath = path.join(tmpDir, '.agents', 'rules', 'ui-and-dry.md');
    fs.appendFileSync(rulePath, '\n<!-- Custom Rule Tweak -->\n');
    const contextPath = path.join(tmpDir, 'CONTEXT.md');
    fs.writeFileSync(contextPath, '# Custom User Context\n');

    const dstHooksPath = path.join(tmpDir, '.agents', 'hooks.json');
    const hooksObj = JSON.parse(fs.readFileSync(dstHooksPath, 'utf8'));
    hooksObj['git-destructive-guard'].enabled = false;
    hooksObj['custom-user-hook'] = { enabled: true, Stop: [] };
    fs.writeFileSync(dstHooksPath, JSON.stringify(hooksObj, null, 2));

    // 4. Non-destructive upgrade preserves user-modified AGENTS.md & rule, writes .aac-new, prunes unmodified deprecated files, and merges hooks
    const legacyManifest = JSON.parse(fs.readFileSync(path.join(tmpDir, '.agents', '.aac-manifest.json'), 'utf8'));
    const legacyWave = '.agents/skills/wave-execute/SKILL.md';
    const legacyWavePath = path.join(tmpDir, legacyWave);
    fs.mkdirSync(path.dirname(legacyWavePath), { recursive: true });
    fs.writeFileSync(legacyWavePath, '# Previous wave workflow\n');
    legacyManifest.files[legacyWave] = crypto.createHash('sha256').update(fs.readFileSync(legacyWavePath)).digest('hex');
    const deprecatedUnmodified = path.join(tmpDir, '.agents', 'rules', 'caveman.md');
    const deprecatedContent = '# Deprecated rule\n';
    fs.writeFileSync(deprecatedUnmodified, deprecatedContent);
    legacyManifest.files['.agents/rules/caveman.md'] = crypto.createHash('sha256').update(deprecatedContent).digest('hex');
    const deprecatedModified = path.join(tmpDir, '.agents', 'rules', 'ponytail.md');
    fs.writeFileSync(deprecatedModified, '# User customized legacy rule\n');
    legacyManifest.files['.agents/rules/ponytail.md'] = crypto.createHash('sha256').update('# Old upstream\n').digest('hex');
    fs.writeFileSync(path.join(tmpDir, '.agents', '.aac-manifest.json'), JSON.stringify(legacyManifest, null, 2));

    execFileSync(process.execPath, [cliPath, 'upgrade', '--target', tmpDir], { encoding: 'utf8' });
    assert.match(fs.readFileSync(legacyWavePath, 'utf8'), /Keep execution sequential/, 'Upgrade must preserve the Wave entry point with sequential execution');
    assert.equal(fs.existsSync(deprecatedUnmodified), false, 'Unmodified deprecated managed file must be pruned on upgrade');
    assert.equal(fs.existsSync(deprecatedModified), true, 'User-modified deprecated file must be preserved on upgrade');
    assert.match(fs.readFileSync(agentsPath, 'utf8'), /Custom User Constitution Line/);
    assert.equal(fs.existsSync(`${agentsPath}.aac-new`), true);
    assert.match(fs.readFileSync(rulePath, 'utf8'), /Custom Rule Tweak/);
    assert.equal(fs.existsSync(`${rulePath}.aac-new`), true);
    assert.equal(fs.readFileSync(contextPath, 'utf8'), '# Custom User Context\n');

    // 4b. CLI --help and --version exit 0 cleanly
    const pkgMeta = JSON.parse(fs.readFileSync(path.join(repoRoot, 'package.json'), 'utf8'));
    const helpOut = execFileSync(process.execPath, [cliPath, '--help'], { encoding: 'utf8' });
    assert.match(helpOut, /Usage:/);
    const verOut = execFileSync(process.execPath, [cliPath, '--version'], { encoding: 'utf8' }).trim();
    assert.equal(verOut, pkgMeta.version);

    const mergedHooks = JSON.parse(fs.readFileSync(dstHooksPath, 'utf8'));
    assert.equal(mergedHooks['git-destructive-guard'].enabled, false);
    assert.deepEqual(mergedHooks['custom-user-hook'], { enabled: true, Stop: [] });

    // Verify backup directory was created
    const backupsDir = path.join(tmpDir, '.scratch', 'backups');
    assert.equal(fs.existsSync(backupsDir), true);
    assert.ok(fs.readdirSync(backupsDir).length >= 1);

    // 5. Malformed hooks.json aborts with non-zero exit code instead of silently overwriting
    fs.writeFileSync(dstHooksPath, '{ invalid json ');
    const badRes = spawnSync(process.execPath, [cliPath, 'upgrade', '--target', tmpDir], { encoding: 'utf8' });
    assert.notEqual(badRes.status, 0);
    assert.equal(fs.readFileSync(dstHooksPath, 'utf8'), '{ invalid json ');
    fs.writeFileSync(dstHooksPath, JSON.stringify(mergedHooks, null, 2));

    // 5b. Corrupt local manifest must fail closed instead of crashing with a raw stack or overwriting
    const manifestPath = path.join(tmpDir, '.agents', '.aac-manifest.json');
    const goodManifest = fs.readFileSync(manifestPath, 'utf8');
    fs.writeFileSync(manifestPath, '{ not-json ');
    const badManifest = spawnSync(process.execPath, [cliPath, 'upgrade', '--target', tmpDir], { encoding: 'utf8' });
    assert.notEqual(badManifest.status, 0);
    assert.match(badManifest.stderr, /manifest/i);
    assert.equal(fs.readFileSync(manifestPath, 'utf8'), '{ not-json ');
    fs.writeFileSync(manifestPath, goodManifest);

    // 6. --with-sidecar without --project-id fails fast
    const noPid = spawnSync(process.execPath, [cliPath, 'init', '--target', tmpDir, '--with-sidecar'], { encoding: 'utf8' });
    assert.notEqual(noPid.status, 0);

    // 7. Uninstall removes unmodified managed files while keeping user-modified AGENTS.md, CONTEXT.md & .agents/memory/
    execFileSync(process.execPath, [cliPath, 'uninstall', '--target', tmpDir], { encoding: 'utf8' });
    assert.equal(fs.existsSync(agentsPath), true, 'User-modified AGENTS.md should be kept on uninstall without --force');
    assert.equal(fs.existsSync(contextPath), true, 'CONTEXT.md must always be preserved');
    assert.equal(fs.existsSync(userLessonPath), true, 'Project-owned .agents/memory/ files must always be preserved on upgrade and uninstall');
    assert.equal(fs.readFileSync(userLessonPath, 'utf8'), '# User Project Lessons\n');
    assert.equal(fs.existsSync(path.join(tmpDir, '.agents', 'rules', 'coding-standards.md')), false);
    assert.equal(fs.existsSync(mcpExamplePath), false, 'unmodified MCP templates are managed files and must be removed on uninstall');
    assert.equal(fs.existsSync(mcpEnvExamplePath), false, 'unmodified MCP env template must be removed on uninstall');
    assert.equal(fs.existsSync(path.join(tmpDir, '.agents', 'git-guard.cjs')), false, 'unmodified git-guard.cjs must be removed on uninstall');
    assert.equal(fs.existsSync(path.join(tmpDir, '.agents', 'stop-quality.cjs')), false, 'unmodified Stop runner must be removed on uninstall');
    assert.equal(fs.existsSync(path.join(tmpDir, '.agents', 'policy-rules.cjs')), false, 'unmodified policy-rules.cjs must be removed on uninstall');
    assert.equal(fs.existsSync(path.join(tmpDir, '.agents', 'harness-config.cjs')), false, 'unmodified harness-config.cjs must be removed on uninstall');
    assert.equal(fs.existsSync(path.join(tmpDir, '.agents', 'post-command.cjs')), false, 'unmodified post-command.cjs must be removed on uninstall');
    assert.equal(fs.existsSync(path.join(tmpDir, '.agents', 'post-edit.cjs')), false, 'unmodified post-edit.cjs must be removed on uninstall');
    assert.equal(fs.existsSync(path.join(tmpDir, '.agents', 'session-start.cjs')), false, 'unmodified session-start.cjs must be removed on uninstall');
    assert.equal(fs.existsSync(path.join(tmpDir, '.agents', 'harness.example.json')), false, 'unmodified harness.example.json must be removed on uninstall');
    const postUninstallHooks = JSON.parse(fs.readFileSync(dstHooksPath, 'utf8'));
    assert.deepEqual(postUninstallHooks, { 'custom-user-hook': { enabled: true, Stop: [] } }, 'uninstall must remove AAC-managed hooks while preserving custom hooks');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('P0-5: Uninstall rejects unsafe manifest paths (traversal, non-managed files, directories)', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'aac-uninstall-safety-'));
  const outsideDir = fs.mkdtempSync(path.join(os.tmpdir(), 'aac-uninstall-outside-'));
  const sha = (p) => crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
  try {
    const rulesDir = path.join(tmpDir, '.agents', 'rules');
    fs.mkdirSync(rulesDir, { recursive: true });
    const managed = path.join(rulesDir, 'coding-standards.md');
    fs.writeFileSync(managed, 'managed\n');
    const victim = path.join(tmpDir, 'victim.txt');
    fs.writeFileSync(victim, 'user file\n');
    const domainDoc = path.join(tmpDir, 'docs', 'domains', 'auth.md');
    fs.mkdirSync(path.dirname(domainDoc), { recursive: true });
    fs.writeFileSync(domainDoc, '# Auth Domain\n');
    const memoryLessons = path.join(tmpDir, '.agents', 'memory', 'LESSONS.md');
    fs.mkdirSync(path.dirname(memoryLessons), { recursive: true });
    fs.writeFileSync(memoryLessons, '# Project Lessons\n');
    const outside = path.join(outsideDir, 'outside.txt');
    fs.writeFileSync(outside, 'outside file\n');
    const escape = path.relative(tmpDir, outside).replace(/\\/g, '/');

    fs.writeFileSync(path.join(tmpDir, '.agents', '.aac-manifest.json'), JSON.stringify({
      version: '6.0.0',
      files: {
        '.agents/rules/coding-standards.md': sha(managed),
        'victim.txt': sha(victim),
        'docs/domains/auth.md': sha(domainDoc),
        '.agents/memory/LESSONS.md': sha(memoryLessons),
        [escape]: sha(outside),
        '.agents/rules/../../victim.txt': sha(victim),
        '.agents/rules': sha(managed),
      },
    }, null, 2));

    const out = spawnSync(process.execPath, [cliPath, 'uninstall', '--target', tmpDir], { encoding: 'utf8' });
    assert.equal(out.status, 0, out.stderr);
    assert.equal(fs.existsSync(managed), false, 'managed file should still be removed');
    assert.equal(fs.existsSync(victim), true, 'non-managed file inside the repo must not be deleted');
    assert.equal(fs.existsSync(domainDoc), true, 'Hub+Spoke docs/domains/ file must not be deleted by uninstall');
    assert.equal(fs.existsSync(memoryLessons), true, 'Project-owned .agents/memory/ file must not be deleted even if injected into manifest');
    assert.equal(fs.existsSync(outside), true, 'path traversal outside the target must not delete anything');
    assert.match(out.stderr, /Skipped unsafe manifest entry/);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
    fs.rmSync(outsideDir, { recursive: true, force: true });
  }
});

test('P0-6: Installers delegate every write to bin/cli.mjs and refuse to run without Node >= 22', () => {
  const sh = fs.readFileSync(path.join(repoRoot, 'install.sh'), 'utf8');
  const ps1 = fs.readFileSync(path.join(repoRoot, 'install.ps1'), 'utf8');

  for (const [name, body] of [['install.sh', sh], ['install.ps1', ps1]]) {
    assert.match(body, /bin[\\/]cli\.mjs/, `${name} must delegate to bin/cli.mjs`);
    assert.match(body, />=\s*22|>=22/, `${name} must state the Node >= 22 requirement`);
    assert.doesNotMatch(body, /refs\/heads\/main/, `${name} must not silently fall back to a mutable branch`);
  }

  // Only the manifest-tracked CLI writes managed files. A second copy path skips backups, hashing,
  // and `.aac-new` staging, silently clobbering user edits.
  assert.doesNotMatch(sh, /\bcp\s+-[a-zA-Z]*[rR]/, 'install.sh must not copy managed files itself');
  assert.doesNotMatch(sh, /\bexec\s+node\b/, 'install.sh must not exec node: it skips the EXIT trap and leaks the temp archive');
  assert.doesNotMatch(ps1, /ConvertTo-Json/, 'install.ps1 must not merge hooks itself: PowerShell 5.1 writes a UTF-8 BOM that breaks JSON.parse');
  assert.doesNotMatch(ps1, /Copy-Item[^\r\n]*\.agents/, 'install.ps1 must not copy managed files itself');

  // Pinned release alignment: install.sh, install.ps1, bin/cli.mjs, SECURITY.md, README.md, CHANGELOG.md, and CI must track package.json.version.
  const pkg = JSON.parse(fs.readFileSync(path.join(repoRoot, 'package.json'), 'utf8'));
  const cliBody = fs.readFileSync(path.join(repoRoot, 'bin', 'cli.mjs'), 'utf8');
  const securityBody = fs.readFileSync(path.join(repoRoot, 'SECURITY.md'), 'utf8');
  const readmeBody = fs.readFileSync(path.join(repoRoot, 'README.md'), 'utf8');
  const changelogBody = fs.readFileSync(path.join(repoRoot, 'CHANGELOG.md'), 'utf8');
  const workflowBody = fs.readFileSync(path.join(repoRoot, '.github', 'workflows', 'verify.yml'), 'utf8');

  const contributingBody = fs.readFileSync(path.join(repoRoot, 'CONTRIBUTING.md'), 'utf8');
  const bugTemplateBody = fs.readFileSync(path.join(repoRoot, '.github', 'ISSUE_TEMPLATE', 'bug_report.yml'), 'utf8');

  assert.match(sh, new RegExp(`AAC_REF="\\$\\{AAC_REF:-v${pkg.version}\\}"`), `install.sh default ref must match package.json v${pkg.version}`);
  assert.match(ps1, new RegExp(`\\$ref = if \\(\\[string\\]::IsNullOrWhiteSpace\\(\\$env:AAC_REF\\)\\) \\{ "v${pkg.version}" \\}`), `install.ps1 default ref must match package.json v${pkg.version}`);
  assert.match(cliBody, new RegExp(`const VERSION = '${pkg.version}';`), `bin/cli.mjs VERSION must match package.json ${pkg.version}`);
  assert.match(securityBody, new RegExp(`pinned (?:to the |tag )\`v${pkg.version}\``), `SECURITY.md must document pinned downloads matching package.json v${pkg.version}`);
  assert.match(contributingBody, new RegExp(`\\(\`${pkg.version}\` across`), `CONTRIBUTING.md lockstep version must match ${pkg.version}`);
  assert.match(bugTemplateBody, new RegExp(`@rafaelghif/aac-core@${pkg.version}\\b`), `bug_report.yml must reference ${pkg.version}`);
  assert.match(readmeBody, new RegExp(`version-${pkg.version}-blue`), `README.md badge must match package.json ${pkg.version}`);
  assert.match(readmeBody, new RegExp(`v${pkg.version}/install\\.sh`), `README.md install.sh URL must match v${pkg.version}`);
  assert.match(readmeBody, new RegExp(`v${pkg.version}/install\\.ps1`), `README.md install.ps1 URL must match v${pkg.version}`);
  const readmeNpx = [...readmeBody.matchAll(/^npx .*?@rafaelghif\/aac-core(@[^ \n]+)? /gm)];
  assert.ok(readmeNpx.length > 1, 'README must document npm and GitHub Packages installation');
  assert.ok(readmeNpx.every(([, version]) => version === `@${pkg.version}`), 'Every README npx command must pin the current package version');
  assert.ok(changelogBody.includes(`## [${pkg.version}]`), `CHANGELOG.md must include [${pkg.version}]`);
  assert.ok(Array.isArray(pkg.files) && pkg.files.includes('!.agents/memory/**'), 'package.json files must exclude .agents/memory/** from published tarballs');
  assert.match(workflowBody, /npm test/, 'CI workflow must run npm test');
  assert.match(workflowBody, /npm run eval:smoke/, 'CI workflow must run npm run eval:smoke');
  assert.match(workflowBody, /npm run pack:check/, 'CI workflow must run npm run pack:check');

  // `bash` on Windows is the WSL relay, which cannot run a Windows-path script; syntax-check on POSIX only.
  if (process.platform !== 'win32' && canRun('bash', ['-c', 'exit 0'])) {
    const syntax = spawnSync('bash', ['-n', path.join(repoRoot, 'install.sh')], { encoding: 'utf8' });
    assert.equal(syntax.status, 0, `install.sh has a syntax error: ${syntax.stderr}`);
  }

  if (canRun('powershell.exe', ['-NoProfile', '-Command', 'exit 0'])) {
    const target = fs.mkdtempSync(path.join(os.tmpdir(), 'aac-ps-install-'));
    try {
      const out = spawnSync(
        'powershell.exe',
        ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', path.join(repoRoot, 'install.ps1'), '-TargetDir', target, '-DryRun'],
        { encoding: 'utf8', timeout: 60000 },
      );
      assert.equal(out.status, 0, `install.ps1 -DryRun failed: ${out.stderr || out.stdout}`);
      assert.equal(fs.existsSync(path.join(target, 'AGENTS.md')), false, 'install.ps1 -DryRun must not write managed files');
      assert.equal(fs.existsSync(path.join(target, '.agents')), false, 'install.ps1 -DryRun must not create .agents');
    } finally {
      fs.rmSync(target, { recursive: true, force: true });
    }
  }
});

test('P0-4: Hook contract & full Git + Mock bypass corpus verification', async () => {
  const hooks = JSON.parse(fs.readFileSync(hooksJsonPath, 'utf8'));
  const gitHookCmd = hookCommand(hooks, 'git-destructive-guard');
  const mockHookCmd = hookCommand(hooks, 'production-no-mock-guard');

  const destructiveGitCorpus = [
    'git push origin main',
    'git push origin master',
    'git push -u origin main',
    'git push origin main --force',
    'git push -f origin main',
    'git push --delete origin main',
    'sudo git push origin main',
    'git.exe push origin main',
  ];

  for (const cmd of destructiveGitCorpus) {
    const out = runHook(gitHookCmd, { toolCall: { args: { CommandLine: cmd } } });
    // DEC-002: high-severity protected-branch pushes require force_ask (ignore cached Always Allow)
    assert.equal(out.decision, 'force_ask', `Expected 'force_ask' for push to main: ${cmd}`);
  }

  const strictBlockedGitCorpus = [
    'git push origin release/v1.0',
    'git push origin production',
    'git push origin staging',
    'git push origin feat/new-branch --force',
    'git push -f origin feat/new-branch',
    'git push --force-with-lease -f origin feat/new-branch',
    'echo --force-with-lease && git push -f origin feat/new-branch',
    'git push --all',
    'git push --mirror',
    'git reset --hard',
    'git clean -fd',
    'git clean -fdx',
    'git clean -f -d',
    'git branch -D main',
    'git restore .',
    'git checkout -- .',
    'bash -c "git reset --hard"',
  ];

  for (const cmd of strictBlockedGitCorpus) {
    const out = runHook(gitHookCmd, { toolCall: { args: { CommandLine: cmd } } });
    // DEC-002: destructive git ops require force_ask in strict mode
    assert.equal(out.decision, 'force_ask', `Expected 'force_ask' in strict mode for: ${cmd}`);
    const legacyOut = runHook(gitHookCmd, { toolCall: { args: { CommandLine: cmd } } }, repoRoot, { AAC_GIT_GUARD_MODE: 'legacy' });
    const expectedLegacy = /\bpush\b.*?\b(release\/|production|staging)\b/i.test(cmd) ? 'force_ask' : 'allow';
    assert.equal(legacyOut.decision, expectedLegacy, `Expected '${expectedLegacy}' in legacy mode for: ${cmd}`);
  }

  const safeGitCorpus = [
    'git status -sb',
    'git push origin feat/new-branch',
    'git push --force-with-lease origin feat/new-branch',
    'git push origin dev',
    'git checkout -b feat/new-branch',
    'git checkout main',
    'git branch -d merged-branch',
    'git log -1 --oneline',
    'git stash list',
    'git stash',
    'git worktree list',
    'git -C /repo status',
    'git remote -v',
    'git diff HEAD~1',
    'git commit -m "feat: standard commit"',
    'git commit -m "avoid git push origin main"',
    'git config --get user.name',
    'git switch -c feat/x',
  ];

  for (const cmd of safeGitCorpus) {
    const out = runHook(gitHookCmd, { toolCall: { args: { CommandLine: cmd } } });
    assert.equal(out.decision, 'allow', `Expected 'allow' for safe git command: ${cmd}`);
  }

  const bannedMockCorpus = [
    'const mockUsers = []',
    'const mockUsers: User[] = []',
    'let fakeDb = {}',
    'let fakeDatabase = {}',
    'const dummyId = "dummy_id"',
    'const token = "fake-token"',
    '// TODO: implement later',
    'function createMockDb() {}',
    'class FakeRepository {}',
    'jest.mock("./paymentGateway")',
  ];

  // Every Antigravity file-write tool must be covered, including its real argument name.
  const productionWrites = [
    { TargetFile: 'src/service/payment.ts', CodeContent: 'X_SNIPPET_X' },
    { TargetFile: 'src/service/payment.ts', ReplacementContent: 'X_SNIPPET_X' },
    { TargetFile: 'src/service/payment.ts', ReplacementChunks: [{ ReplacementContent: 'X_SNIPPET_X' }] },
  ];

  // Keep each case in a real hook process while bounding simultaneous shells.
  const cases = bannedMockCorpus.flatMap(snippet => productionWrites.flatMap(baseArgs =>
    ['src/service/payment.ts', 'src/service/payment.test.ts'].map(TargetFile => ({
      snippet, baseArgs, TargetFile,
    }))));
  async function checkWrites() {
    while (cases.length) {
      const { snippet, baseArgs, TargetFile } = cases.pop();
      const args = { ...baseArgs, TargetFile };
      for (const key of Object.keys(args)) {
        args[key] = typeof args[key] === 'string'
          ? args[key].replace('X_SNIPPET_X', snippet)
          : args[key].map(chunk => ({ ...chunk, ReplacementContent: snippet }));
      }
      const stdout = await new Promise((resolve, reject) => {
        const child = exec(mockHookCmd, { cwd: path.dirname(hooksJsonPath), env: cleanHookEnv(), timeout: 5000, windowsHide: true },
          (error, output) => error ? reject(error) : resolve(output));
        child.stdin.on('error', reject);
        child.stdin.end(JSON.stringify({ toolCall: { args } }));
      });
      const expected = TargetFile.endsWith('.test.ts') ? 'allow' : 'ask';
      assert.equal(JSON.parse(stdout).decision, expected, `Expected ${expected} via ${Object.keys(baseArgs)}: ${snippet}`);
    }
  }
  await Promise.all(Array.from({ length: 4 }, checkWrites));

  const safeProductionSnippets = [
    'const users = []',
    'const paymentGateway = createStripeGateway(process.env.STRIPE_KEY)',
    'const repository = new PostgresUserRepository(pool)',
    'const mockups = []',
    'const stubHeight = 20',
  ];
  for (const snippet of safeProductionSnippets) {
    const out = runHook(mockHookCmd, { toolCall: { args: { TargetFile: 'src/service/payment.ts', CodeContent: snippet } } });
    assert.equal(out.decision, 'allow', `Expected 'allow' for genuine production code: ${snippet}`);
  }

  const bannedTestTamperCorpus = samples.skip;

  for (const snippet of bannedTestTamperCorpus) {
    const out = runHook(mockHookCmd, { toolCall: { args: { TargetFile: 'src/service/payment.test.ts', CodeContent: snippet } } });
    assert.equal(out.decision, 'ask', `Expected 'ask' for test tampering snippet: ${snippet}`);
    assert.match(out.reason, /Anti-Test-Tampering Guard/i);
  }

  // Dual-platform tool argument support (edit_file / write_file with Path, Replacement, and Edits array)
  const editFileBypass = runHook(mockHookCmd, { toolCall: { args: { Path: 'src/repo/account.ts', Replacement: 'const mockStore = new Map();' } } });
  assert.equal(editFileBypass.decision, 'ask', 'production-no-mock-guard must intercept mock patterns in edit_file tool calls with Path and Replacement');
  assert.match(editFileBypass.reason, /production-no-mock-guard/i);
  const multiEditBypass = runHook(mockHookCmd, { toolCall: { args: { Path: 'src/repo/account.ts', Edits: [{ Target: 'const a = 1;', Replacement: 'const fakeDb = {};' }] } } });
  assert.equal(multiEditBypass.decision, 'ask', 'production-no-mock-guard must intercept mock patterns inside edit_file Edits array');
  const multiEditSecretBypass = runHook(mockHookCmd, { toolCall: { args: { Path: 'src/config/keys.ts', Edits: [{ Target: 'x', Replacement: `const k = '${'sk_' + 'live_' + '1234567890abcdef1234'}';` }] } } });
  // DEC-002: secret leaks require force_ask (ignore cached Always Allow)
  assert.equal(multiEditSecretBypass.decision, 'force_ask', 'Secret Leak Guard must force_ask on secret literals inside edit_file Edits array');
  assert.match(multiEditSecretBypass.reason, /Secret Leak Guard/i);

  // Dart / Flutter test files are allowed mocks, but blocked on test tampering
  const dartMockInTest = runHook(mockHookCmd, { toolCall: { args: { Path: 'test/features/auth/login_test.dart', Content: 'final mockRepo = MockAuthRepo();' } } });
  assert.equal(dartMockInTest.decision, 'allow', 'Dart *_test.dart files must be recognized as test files');
  const dartSkipProp = 'skip' + ': true';
  const dartTamper = runHook(mockHookCmd, { toolCall: { args: { Path: 'test/features/auth/login_test.dart', Content: `test("auth", () {}, ${dartSkipProp});` } } });
  assert.equal(dartTamper.decision, 'ask', 'Dart skip flag must be intercepted by Anti-Test-Tampering Guard');
  assert.match(dartTamper.reason, /Anti-Test-Tampering Guard/i);

  // Hardcoded secret / credential literal guard (expanded OWASP/Gitleaks corpus, non-echoing)
  const syntheticSecrets = [
    ['stripe-key', 'sk_' + 'live_' + '1234567890abcdef1234'],
    ['stripe-test', 'sk_' + 'test_' + '1234567890abcdef1234'],
    ['aws-key', 'AS' + 'IA' + 'IOSFODNN7EXAMPLE12'],
    ['github-token', 'gh' + 'o_' + '1234567890abcdefghij123456'],
    ['slack-token', 'xo' + 'xb-' + '123456789012-123456789012-abcd'],
    ['gcp-key', 'AI' + 'za' + 'SyDaGmWKa4JsXZ-1234567890abcdef12345'],
    ['db-uri-password', 'postgres://' + 'admin:Sup3rS3cretPass@db.internal:5432/prod'],
    ['jwt-literal', 'const tok = "' + 'eyJhbGciOiJIUzI1NiJ9.' + 'eyJzdWIiOiIxMjM0NTY3ODkwIn0.dozjgNryP4J3jVmNHl0w5N_XgL0n3I9PlFUP0THsR8U"'],
  ];
  for (const [label, secretVal] of syntheticSecrets) {
    const secretLeak = runHook(mockHookCmd, { toolCall: { args: { Path: 'lib/config/env.dart', Content: `const val = '${secretVal}';` } } });
    assert.equal(secretLeak.decision, 'force_ask', `Secret Leak Guard must force_ask on ${label}`);
    assert.match(secretLeak.reason, /Secret Leak Guard/i);
    assert.equal(secretLeak.reason.includes(secretVal), false, `Secret Leak Guard must never echo raw ${label}`);
  }
  const safeTemplateUri = runHook(mockHookCmd, { toolCall: { args: { Path: 'src/config/db.ts', Content: 'const dsn = `postgres://${process.env.DB_USER}:${process.env.DB_PASS}@localhost:5432/app`;' } } });
  assert.equal(safeTemplateUri.decision, 'allow', 'Parameterized env DB URI must not trigger Secret Leak Guard');
  const webhookJsonLeak = runHook(mockHookCmd, { toolCall: { args: { Path: 'src/webhooks.json', Content: `{"token":"${'gh' + 'p_' + '1234567890abcdefghij123456'}"}` } } });
  assert.equal(webhookJsonLeak.decision, 'force_ask', 'Only root/named hooks.json/package.json are exempt, never src/webhooks.json');

  // Guard payloads that cannot be parsed must fail closed (deny), never silently allow.
  for (const [name, cmd] of [['git-destructive-guard', gitHookCmd], ['production-no-mock-guard', mockHookCmd]]) {
    const out = runHookRaw(cmd, '{ this is not json');
    assert.equal(out.decision, 'deny', `${name} must fail closed with deny on malformed stdin, not allow`);
    assert.match(out.reason, /fail-closed/i, `${name} must explain the fail-closed decision`);
  }

  // PostToolUse back-pressure hook uses Antigravity's native overwriteResult schema to catch broken JSON/JS syntax
  const postHookCmd = hooks['post-edit-backpressure'].PostToolUse[0].hooks[0].command;
  const tmpPostDir = fs.mkdtempSync(path.join(os.tmpdir(), 'aac-post-hook-'));
  try {
    const badJsonPath = path.join(tmpPostDir, 'bad.json');
    const privateValue = 'private-diagnostic-sentinel';
    fs.writeFileSync(badJsonPath, `{${privateValue} broken json `);
    const badJsonOut = runHook(postHookCmd, { workspacePaths: [tmpPostDir], toolCall: { args: { TargetFile: badJsonPath } } }, repoRoot);
    assert.match(badJsonOut.overwriteResult || '', /PostToolUse Back-Pressure: Invalid JSON/i, 'PostToolUse must return Antigravity overwriteResult on malformed JSON');
    assert.equal(badJsonOut.decision, undefined, 'PostToolUse must not emit non-Antigravity decision/hookSpecificOutput keys');
    assert.ok(!badJsonOut.overwriteResult.includes(privateValue));

    const badJsPath = path.join(tmpPostDir, 'bad.mjs');
    fs.writeFileSync(badJsPath, 'export function broken( { return 1; }\n');
    const badJsOut = runHook(postHookCmd, { workspacePaths: [tmpPostDir], toolCall: { args: { Path: badJsPath } } }, repoRoot);
    assert.match(badJsOut.overwriteResult || '', /PostToolUse Back-Pressure: Syntax error.*line 1.*SyntaxError/i, 'PostToolUse must return Antigravity overwriteResult with bounded line/error diagnostic on JS/ESM syntax error');

    const goodJsPath = path.join(tmpPostDir, 'good.mjs');
    fs.writeFileSync(goodJsPath, 'export const ok = 1;\n');
    const goodJsOut = runHook(postHookCmd, { workspacePaths: [tmpPostDir], toolCall: { args: { Path: goodJsPath } } }, repoRoot);
    assert.deepEqual(goodJsOut, {}, 'PostToolUse must return empty object {} on syntactically valid JS/ESM');

    const mdOut = runHook(postHookCmd, { workspacePaths: [tmpPostDir], toolCall: { args: { Path: path.join(tmpPostDir, 'README.md') } } }, repoRoot);
    assert.deepEqual(mdOut, {}, 'PostToolUse must fast-path return {} for non-JSON/non-JS files');
  } finally {
    fs.rmSync(tmpPostDir, { recursive: true, force: true });
  }
});

test('P0-7: quality-gate-stop-sensor blocks premature completion on NO_TOOL_CALL and protects against continuation loops', () => {
  const hooks = JSON.parse(fs.readFileSync(hooksJsonPath, 'utf8'));
  const stopHookCmd = hooks['quality-gate-stop-sensor'].Stop[0].command;
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'aac-stop-test-'));
  try {
    // 1. Clean tree or non-agent-end terminationReason returns allow
    const cleanOut = runHook(stopHookCmd, { terminationReason: 'USER_CANCELED', workspacePaths: [tmpDir] }, repoRoot);
    assert.equal(cleanOut.decision, 'allow');

    // 2. Initialize a git repo with a failing package test and modified files
    spawnSync('git', ['init'], { cwd: tmpDir });
    fs.writeFileSync(path.join(tmpDir, 'package.json'), JSON.stringify({
      scripts: { test: 'node -e "process.stderr.write(\'private-check-sentinel\'); process.exit(1)"' }
    }));
    fs.writeFileSync(path.join(tmpDir, 'tracked.txt'), 'initial\n');
    spawnSync('git', ['add', '.'], { cwd: tmpDir });
    spawnSync('git', ['commit', '-m', 'initial'], {
      cwd: tmpDir,
      env: { ...process.env, GIT_AUTHOR_NAME: 'test', GIT_AUTHOR_EMAIL: 'test@test.com', GIT_COMMITTER_NAME: 'test', GIT_COMMITTER_EMAIL: 'test@test.com' }
    });

    // Modify file so working tree is dirty
    fs.writeFileSync(path.join(tmpDir, 'tracked.txt'), 'modified\n');

    const dirtyFailingOut = runHook(stopHookCmd, { terminationReason: 'NO_TOOL_CALL', continuationActive: false, workspacePaths: [tmpDir] }, repoRoot);
    assert.equal(dirtyFailingOut.decision, 'continue', 'Stop hook must return continue when tests fail on dirty working tree');
    assert.match(dirtyFailingOut.reason, /Quality Gate Sensor Failed/i);
    assert.match(dirtyFailingOut.reason, /test.*exit 1.*incomplete/i);
    assert.equal(fs.existsSync(path.join(tmpDir, '.git/aac-stop-cache.json')), false);
    assert.ok(!dirtyFailingOut.reason.includes('private-check-sentinel'));

    // 2b. When continuationActive is true, allow stop so the hook does not trigger an infinite loop
    const loopGuardOut = runHook(stopHookCmd, { terminationReason: 'NO_TOOL_CALL', continuationActive: true, workspacePaths: [tmpDir] }, repoRoot);
    assert.equal(loopGuardOut.decision, 'allow', 'Stop hook must allow stop when continuationActive is true to prevent infinite loops');

    // 3. When tests pass, allow stop
    fs.writeFileSync(path.join(tmpDir, 'package.json'), JSON.stringify({
      scripts: { test: 'node -e "process.exit(0)"' }
    }));
    const dirtyPassingOut = runHook(stopHookCmd, { terminationReason: 'NO_TOOL_CALL', continuationActive: false, workspacePaths: [tmpDir] }, repoRoot);
    assert.equal(dirtyPassingOut.decision, 'allow', 'Stop hook must allow stop when tests pass');

    // 3b. Documentation/markdown diffs mentioning skip patterns must not trigger false positives
    fs.writeFileSync(path.join(tmpDir, 'README.md'), 'Never use `' + 'it' + '.skip` in tests.\n');
    const docsPassingOut = runHook(stopHookCmd, { terminationReason: 'NO_TOOL_CALL', continuationActive: false, workspacePaths: [tmpDir] }, repoRoot);
    assert.equal(docsPassingOut.decision, 'allow', 'Stop hook must not flag documentation files mentioning test-skip patterns');

    // 4. When tests pass exit code 0, BUT git diff introduces test skipping (.skip / xit / etc.), reject stop
    fs.writeFileSync(path.join(tmpDir, 'service.test.js'), 'it.' + 'skip("bypassed test", () => {});\n');
    const tamperedOut = runHook(stopHookCmd, { terminationReason: 'NO_TOOL_CALL', continuationActive: false, workspacePaths: [tmpDir] }, repoRoot);
    assert.equal(tamperedOut.decision, 'continue', 'Stop hook must return continue when test tampering is detected in git diff');
    assert.match(tamperedOut.reason, /Test tampering \/ skipping detected/i);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }

  // 5. Monorepo workspace scoping: typecheck + lint + test on changed workspace only, plus opt-out & timeout guard
  const tmpMono = fs.mkdtempSync(path.join(os.tmpdir(), 'aac-stop-mono-'));
  try {
    spawnSync('git', ['init'], { cwd: tmpMono });
    fs.mkdirSync(path.join(tmpMono, 'apps', 'web', 'src'), { recursive: true });
    fs.mkdirSync(path.join(tmpMono, 'apps', 'untouched', 'src'), { recursive: true });
    fs.writeFileSync(path.join(tmpMono, 'apps', 'web', 'package.json'), JSON.stringify({
      scripts: {
        typecheck: 'node -e "process.exit(1)"',
        lint: 'node -e "process.exit(0)"',
        test: 'node -e "process.exit(0)"',
      },
    }));
    fs.writeFileSync(path.join(tmpMono, 'apps', 'untouched', 'package.json'), JSON.stringify({
      scripts: { test: 'node -e "process.exit(1)"' },
    }));
    fs.writeFileSync(path.join(tmpMono, 'apps', 'web', 'src', 'index.ts'), 'export const a = 1;\n');
    fs.writeFileSync(path.join(tmpMono, 'apps', 'untouched', 'src', 'index.ts'), 'export const b = 1;\n');
    spawnSync('git', ['add', '.'], { cwd: tmpMono });
    spawnSync('git', ['commit', '-m', 'init'], {
      cwd: tmpMono,
      env: { ...process.env, GIT_AUTHOR_NAME: 'test', GIT_AUTHOR_EMAIL: 'test@test.com', GIT_COMMITTER_NAME: 'test', GIT_COMMITTER_EMAIL: 'test@test.com' },
    });

    fs.writeFileSync(path.join(tmpMono, 'apps', 'web', 'src', 'index.ts'), 'export const a = 2;\n');
    const typecheckFail = runHook(stopHookCmd, { terminationReason: 'NO_TOOL_CALL', continuationActive: false, workspacePaths: [tmpMono] }, repoRoot);
    assert.equal(typecheckFail.decision, 'continue', 'Stop hook must fail when changed monorepo workspace typecheck fails');
    assert.match(typecheckFail.reason, /typecheck/i);

    const optOutPass = runHook(stopHookCmd, { terminationReason: 'NO_TOOL_CALL', continuationActive: false, workspacePaths: [tmpMono] }, repoRoot, { AAC_STOP_RUN_TYPECHECK: '0', AAC_STOP_TEST_TIMEOUT_MS: 'invalid' });
    assert.equal(optOutPass.decision, 'allow', 'Stop hook must allow when failing gate is opted out and ignore untouched failing sibling');
  } finally {
    fs.rmSync(tmpMono, { recursive: true, force: true });
  }

  // 6. Diff-fingerprint cache skips redundant test re-runs on identical dirty tree, but invalidates on any edit
  const tmpCache = fs.mkdtempSync(path.join(os.tmpdir(), 'aac-stop-cache-'));
  const countFile = path.join(os.tmpdir(), `aac-stop-count-${process.pid}-${Date.now()}.txt`);
  try {
    spawnSync('git', ['init'], { cwd: tmpCache });
    const counterScript = path.join(tmpCache, 'count.mjs');
    fs.writeFileSync(counterScript, `import fs from 'node:fs';\nconst p = ${JSON.stringify(countFile)};\nconst n = fs.existsSync(p) ? Number(fs.readFileSync(p, 'utf8')) : 0;\nfs.writeFileSync(p, String(n + 1));\n`);
    fs.writeFileSync(path.join(tmpCache, 'package.json'), JSON.stringify({
      scripts: { test: 'node count.mjs' },
    }));
    fs.writeFileSync(path.join(tmpCache, 'app.js'), 'export const v = 1;\n');
    spawnSync('git', ['add', '.'], { cwd: tmpCache });
    spawnSync('git', ['commit', '-m', 'init'], {
      cwd: tmpCache,
      env: { ...process.env, GIT_AUTHOR_NAME: 'test', GIT_AUTHOR_EMAIL: 'test@test.com', GIT_COMMITTER_NAME: 'test', GIT_COMMITTER_EMAIL: 'test@test.com' },
    });

    fs.writeFileSync(path.join(tmpCache, 'app.js'), 'export const v = 2;\n');
    const cacheEnv = { AAC_STOP_CACHE: '1' };
    const run1 = runHook(stopHookCmd, { terminationReason: 'NO_TOOL_CALL', continuationActive: false, workspacePaths: [tmpCache] }, repoRoot, cacheEnv);
    assert.equal(run1.decision, 'allow', `First Stop run failed: ${run1.reason || ''}`);
    assert.equal(fs.readFileSync(countFile, 'utf8'), '1', 'First Stop run must execute test suite');

    const run2 = runHook(stopHookCmd, { terminationReason: 'NO_TOOL_CALL', continuationActive: false, workspacePaths: [tmpCache] }, repoRoot, cacheEnv);
    assert.equal(run2.decision, 'allow');
    assert.equal(fs.readFileSync(countFile, 'utf8'), '1', 'Second Stop run on unchanged dirty tree must hit fingerprint cache and skip redundant test re-run');

    fs.writeFileSync(path.join(tmpCache, 'app.js'), 'export const v = 3;\n');
    const run3 = runHook(stopHookCmd, { terminationReason: 'NO_TOOL_CALL', continuationActive: false, workspacePaths: [tmpCache] }, repoRoot, cacheEnv);
    assert.equal(run3.decision, 'allow');
    assert.equal(fs.readFileSync(countFile, 'utf8'), '2', 'Any edit must invalidate fingerprint cache and re-run test suite');

    // HEAD commit change (while another dirty file stays identical) must invalidate cache
    fs.writeFileSync(path.join(tmpCache, 'committed.js'), 'export const c = 1;\n');
    spawnSync('git', ['add', 'committed.js'], { cwd: tmpCache });
    spawnSync('git', ['commit', '-m', 'advance head'], {
      cwd: tmpCache,
      env: { ...process.env, GIT_AUTHOR_NAME: 'test', GIT_AUTHOR_EMAIL: 'test@test.com', GIT_COMMITTER_NAME: 'test', GIT_COMMITTER_EMAIL: 'test@test.com' },
    });
    const run4 = runHook(stopHookCmd, { terminationReason: 'NO_TOOL_CALL', continuationActive: false, workspacePaths: [tmpCache] }, repoRoot, cacheEnv);
    assert.equal(run4.decision, 'allow');
    assert.equal(fs.readFileSync(countFile, 'utf8'), '3', 'HEAD SHA change must invalidate fingerprint cache and re-run test suite');

    // AAC_STOP_NO_CACHE=1 must bypass cache even when HEAD and dirty tree are unchanged
    const run5 = runHook(stopHookCmd, { terminationReason: 'NO_TOOL_CALL', continuationActive: false, workspacePaths: [tmpCache] }, repoRoot, { ...cacheEnv, AAC_STOP_NO_CACHE: '1' });
    assert.equal(run5.decision, 'allow');
    assert.equal(fs.readFileSync(countFile, 'utf8'), '4', 'AAC_STOP_NO_CACHE=1 must bypass fingerprint cache');
  } finally {
    fs.rmSync(tmpCache, { recursive: true, force: true });
    fs.rmSync(countFile, { force: true });
  }
});

test('Stop shares its deadline across gates and terminates timed-out descendants', () => {
  const hooks = JSON.parse(fs.readFileSync(hooksJsonPath, 'utf8'));
  const command = hooks['quality-gate-stop-sensor'].Stop[0].command;
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'aac-stop-deadline-'));
  const repo = path.join(tmp, 'workspace');
  let descendantPid;
  try {
    fs.mkdirSync(path.join(repo, '.agents'), { recursive: true });
    for (const name of ['run-hook.cjs', 'hook-context.cjs', 'stop-quality.cjs', 'bounded-file.cjs', 'policy-rules.cjs', 'sprint-state.cjs']) {
      fs.copyFileSync(path.join(repoRoot, '.agents', name), path.join(repo, '.agents', name));
    }
    execFileSync('git', ['init', '--quiet'], { cwd: repo });
    fs.writeFileSync(path.join(repo, 'package.json'), JSON.stringify({ scripts: {
      typecheck: 'node typecheck.cjs',
      test: 'node slow.cjs',
    } }));
    fs.writeFileSync(path.join(repo, 'typecheck.cjs'), 'setTimeout(() => {}, 2600);');
    fs.writeFileSync(path.join(repo, 'slow.cjs'), [
      "const { spawn } = require('node:child_process');",
      "const fs = require('node:fs');",
      "const child = spawn(process.execPath, ['-e', 'setTimeout(() => {}, 4000)'], { stdio: 'ignore' });",
      "fs.writeFileSync('child.pid', String(child.pid));",
    ].join('\n'));
    const started = performance.now();
    const result = spawnSync(command, {
      cwd: path.join(repo, '.agents'),
      shell: true,
      input: JSON.stringify({ terminationReason: 'NO_TOOL_CALL', workspacePaths: [repo] }),
      encoding: 'utf8',
      timeout: 9500,
      env: cleanHookEnv({ AAC_STOP_TEST_TIMEOUT_MS: '5000' }),
    });
    const elapsed = performance.now() - started;
    assert.equal(result.status, 0, result.stderr);
    const decision = JSON.parse(result.stdout);
    assert.equal(decision.decision, 'continue');
    assert.match(decision.reason, /test.*exceeded the Stop verification deadline/);
    assert.match(decision.reason, /incomplete/i);
    assert.equal(fs.existsSync(path.join(repo, '.git/aac-stop-cache.json')), false);
    descendantPid = Number(fs.readFileSync(path.join(repo, 'child.pid'), 'utf8'));
    assert.ok(elapsed < (process.platform === 'win32' ? 8000 : 6200), `Stop ran for ${elapsed} ms`);
    if (process.platform === 'linux') {
      // Some PID 1 implementations keep already-exited orphan processes as zombies.
      const state = fs.existsSync(`/proc/${descendantPid}/stat`) ? fs.readFileSync(`/proc/${descendantPid}/stat`, 'utf8').split(') ')[1][0] : 'Z';
      assert.equal(state, 'Z', 'timed-out descendant must no longer be running');
    } else {
      assert.throws(() => process.kill(descendantPid, 0), { code: 'ESRCH' });
    }
  } finally {
    if (descendantPid) {
      try { process.kill(descendantPid, 'SIGKILL'); } catch { /* Already terminated. */ }
    }
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('P1-1: SessionStart routes actionable hints by workspace and keeps routine starts quiet', () => {
  const hooks = JSON.parse(fs.readFileSync(hooksJsonPath, 'utf8'));
  const sessionHookCmd = hooks['lifecycle-session-bootstrap'].SessionStart[0].command;
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'aac-session-test-'));
  try {
    fs.mkdirSync(path.join(tmpDir, '.scratch'), { recursive: true });
    fs.mkdirSync(path.join(tmpDir, '.agents', 'memory', 'sprint'), { recursive: true });
    fs.writeFileSync(path.join(tmpDir, '.scratch', 'handoff.md'), '# Handoff\n');
    fs.writeFileSync(path.join(tmpDir, '.agents', 'memory', 'sprint', 'HANDOFF.md'), 'HANDOFF_BODY_SENTINEL');
    fs.writeFileSync(path.join(tmpDir, '.agents', 'memory', 'sprint', 'SPRINT.md'), '# Sprint\n');
    fs.writeFileSync(path.join(tmpDir, '.agents', 'memory', 'LESSONS.md'), '# Lessons\n| `L-001` | `code-review` | hooks | rule | ref | `active` |\n| `L-002` | `test-failure` | cli | rule | ref | `active` |\n');

    const out = runHook(sessionHookCmd, { workspacePaths: [tmpDir] }, repoRoot);
    const message = JSON.stringify(out);
    assert.match(message, /\.scratch\/handoff\.md/);
    assert.match(message, /\.agents\/memory\/sprint\/HANDOFF\.md/);
    assert.doesNotMatch(message, /HANDOFF_BODY_SENTINEL|SPRINT\.md|LESSONS\.md|2 active/);

    // Completed sprint (Board Status: DONE) must suppress sprint resume prompts while still surfacing .scratch/handoff.md WIP
    fs.writeFileSync(path.join(tmpDir, '.agents', 'memory', 'sprint', 'SPRINT.md'), '# Sprint\n- **Board Status**: `DONE`\n');
    const doneWithScratch = JSON.stringify(runHook(sessionHookCmd, { workspacePaths: [tmpDir] }, repoRoot));
    assert.match(doneWithScratch, /Resume only matching work: \.scratch\/handoff\.md/, 'Scratch WIP remains visible even when the sprint is done');
    assert.doesNotMatch(doneWithScratch, /\.agents\/memory\/sprint\//);
    fs.rmSync(path.join(tmpDir, '.scratch', 'handoff.md'));
    const doneNoScratch = JSON.stringify(runHook(sessionHookCmd, { workspacePaths: [tmpDir] }, repoRoot));
    assert.deepEqual(JSON.parse(doneNoScratch).injectSteps, [], 'A finished sprint with ordinary project memory should be quiet');

    // Legacy v6.4.0 fallback: docs/sprint/SPRINT.md & docs/learnings/LESSONS.md still detected when .agents/memory/* absent
    const legacyDir = fs.mkdtempSync(path.join(os.tmpdir(), 'aac-session-legacy-'));
    try {
      fs.mkdirSync(path.join(legacyDir, 'docs', 'sprint'), { recursive: true });
      fs.mkdirSync(path.join(legacyDir, 'docs', 'learnings'), { recursive: true });
      fs.writeFileSync(path.join(legacyDir, 'docs', 'sprint', 'SPRINT.md'), '# Legacy Sprint\n');
      fs.writeFileSync(path.join(legacyDir, 'docs', 'learnings', 'LESSONS.md'), '| `L-001` | x | y | z | r | `active` |\n');
      const legacyMsg = JSON.stringify(runHook(sessionHookCmd, { workspacePaths: [legacyDir] }, repoRoot));
      assert.match(legacyMsg, /docs\/sprint\/SPRINT\.md/);
      assert.match(legacyMsg, /docs\/learnings\/LESSONS\.md/);
    } finally {
      fs.rmSync(legacyDir, { recursive: true, force: true });
    }

    const contextOnlyDir = fs.mkdtempSync(path.join(os.tmpdir(), 'aac-session-context-'));
    try {
      fs.writeFileSync(path.join(contextOnlyDir, 'CONTEXT.md'), '# Context\n- **Primary Purpose**: _[To be indexed]_\n');
      const ctxTemplateOut = runHook(sessionHookCmd, { workspacePaths: [contextOnlyDir] }, repoRoot);
      const ctxTemplateMsg = JSON.stringify(ctxTemplateOut);
      assert.match(ctxTemplateMsg, /\/index-project/, 'Unindexed template CONTEXT.md must advise running /index-project');

      fs.writeFileSync(path.join(tmpDir, '.agents', 'memory', 'sprint', 'SPRINT.md'), '# Sprint\n- **Board Status**: `READY`\n');
      const combined = JSON.stringify(runHook(sessionHookCmd, { workspacePaths: [tmpDir, contextOnlyDir] }, repoRoot));
      assert.match(combined, /Workspace 1: Resume only matching work.*Workspace 2: Unindexed CONTEXT\.md/);
      const subagent = runHook(sessionHookCmd, {
        workspacePaths: [tmpDir, contextOnlyDir],
        conversationId: 'worker',
        rootConversationId: 'parent',
      }, repoRoot);
      assert.deepEqual(subagent.injectSteps, [], 'An isolated worker should receive task-specific context from its caller');
      const topLevel = runHook(sessionHookCmd, {
        workspacePaths: [contextOnlyDir],
        conversationId: 'parent',
        rootConversationId: 'parent',
      }, repoRoot);
      assert.match(JSON.stringify(topLevel), /\/index-project/);
      assert.deepEqual(runHook(sessionHookCmd, { workspacePaths: [null, 45, 'relative'] }, repoRoot).injectSteps, []);
      assert.match(JSON.stringify(runHook(sessionHookCmd, { workspacePaths: [], cwd: contextOnlyDir }, repoRoot)), /\/index-project/);

      fs.writeFileSync(path.join(contextOnlyDir, 'CONTEXT.md'), '# Context\n- **Primary Purpose**: Billing API\n| _[Defined via /domain-modeling]_ | | | |\n');
      const ctxOut = runHook(sessionHookCmd, { workspacePaths: [contextOnlyDir] }, repoRoot);
      assert.deepEqual(ctxOut.injectSteps, [], 'An indexed workspace remains quiet even with unrelated unfilled domain sections');
    } finally {
      fs.rmSync(contextOnlyDir, { recursive: true, force: true });
    }

    // Stale .scratch/handoff.md older than max age (default 14 days) must be suppressed
    const staleDir = fs.mkdtempSync(path.join(os.tmpdir(), 'aac-session-stale-'));
    try {
      fs.mkdirSync(path.join(staleDir, '.scratch'), { recursive: true });
      const staleFile = path.join(staleDir, '.scratch', 'handoff.md');
      fs.writeFileSync(staleFile, '# Old v6.4.0 Handoff\n');
      const thirtyDaysAgo = new Date(Date.now() - 30 * 86400000);
      fs.utimesSync(staleFile, thirtyDaysAgo, thirtyDaysAgo);
      assert.deepEqual(runHook(sessionHookCmd, { workspacePaths: [staleDir] }, repoRoot).injectSteps, [], 'Stale .scratch/handoff.md must be suppressed');
      assert.match(JSON.stringify(runHook(sessionHookCmd, { workspacePaths: [staleDir] }, repoRoot, { AAC_SCRATCH_HANDOFF_MAX_AGE_DAYS: '0' })), /\.scratch\/handoff\.md/, 'AAC_SCRATCH_HANDOFF_MAX_AGE_DAYS=0 must disable staleness cutoff');
    } finally {
      fs.rmSync(staleDir, { recursive: true, force: true });
    }

    const emptyDir = fs.mkdtempSync(path.join(os.tmpdir(), 'aac-session-empty-'));
    try {
      const emptyOut = runHook(sessionHookCmd, { workspacePaths: [emptyDir] }, repoRoot);
      assert.deepEqual(emptyOut.injectSteps, []);

      const neutralOut = runHook(sessionHookCmd, { workspacePaths: [emptyDir] }, repoRoot, { AAC_PERSONA: 'neutral' });
      const neutralText = JSON.stringify(neutralOut);
      assert.match(neutralText, /AAC_PERSONA=neutral is active/, 'AAC_PERSONA=neutral must inject a neutral-persona system message');
      assert.match(neutralText, /clinical/, 'Neutral mode must request clinical Staff Engineer prose');
    } finally {
      fs.rmSync(emptyDir, { recursive: true, force: true });
    }
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('P1-6 & §11.3: Frontmatter, Antigravity skill spec, subagent policy, and package files', () => {
  // 1. Legal & package files exist
  for (const reqFile of ['LICENSE', '.gitignore', '.gitattributes', 'SECURITY.md', 'CHANGELOG.md', 'AGENTS.md', 'CONTEXT.md']) {
    assert.equal(fs.existsSync(path.join(repoRoot, reqFile)), true, `Missing required file: ${reqFile}`);
  }

  // 2. Rules validation (official trigger contract + conditional frontmatter keys)
  const rulesDir = path.join(repoRoot, '.agents', 'rules');
  const ruleFiles = fs.readdirSync(rulesDir).filter((f) => f.endsWith('.md'));
  assert.deepEqual(
    ruleFiles.map((f) => f.replace(/\.md$/, '')).sort(),
    ['architecture-and-flow', 'coding-standards', 'database-migrations', 'git-and-context', 'release-audit', 'security-and-auth', 'testing', 'ui-and-dry'],
    'Rule set drifted from the documented progressive-disclosure catalog',
  );
  for (const file of ruleFiles) {
    const frontmatter = readFrontmatter(path.join(rulesDir, file));
    const trigger = frontmatterValue(frontmatter, 'trigger');
    assert.match(trigger, /^(always_on|model_decision|glob|manual)$/, `Invalid trigger in ${file}`);
    if (trigger === 'glob') {
      const globs = frontmatterValue(frontmatter, 'globs');
      assert.ok(globs, `glob rule ${file} must declare globs`);
      assert.doesNotMatch(globs, /[{}]/, `glob rule ${file} must not use brace syntax`);
    }
    assert.ok(frontmatterValue(frontmatter, 'description'), `Rule ${file} should declare a description (used as fallback context)`);
    assert.ok(fs.statSync(path.join(rulesDir, file)).size < 24000, `Rule ${file} exceeds the Antigravity 24 KB per-file limit`);
  }

  // AGENTS.md must stay lean so always-on context overhead stays minimal
  // and must index every shipped rule without phantom references.
  const agentsPath = path.join(repoRoot, 'AGENTS.md');
  const agentsSize = fs.statSync(agentsPath).size;
  assert.ok(agentsSize < 24000, `AGENTS.md (${agentsSize} bytes) exceeds Antigravity 24,000-byte cap and would be truncated`);
  assert.ok(agentsSize < 2500, `AGENTS.md (${agentsSize} bytes) exceeds the 2.5 KB always-on budget`);
  const agentsContent = fs.readFileSync(agentsPath, 'utf8');
  for (const file of ruleFiles) {
    assert.ok(agentsContent.includes(file), `AGENTS.md rule index is missing ${file} (silent progressive-disclosure drift)`);
  }
  for (const match of agentsContent.matchAll(/`\.agents\/rules\/([a-z0-9-]+\.md)`/g)) {
    assert.equal(fs.existsSync(path.join(rulesDir, match[1])), true, `AGENTS.md references missing rule ${match[1]}`);
  }

  // Core LLM invariants in AGENTS.md
  assert.match(agentsContent, /Stop & Ask First \(Zero Guessing\)/i);
  assert.match(agentsContent, /Never guess to stay fast/i);
  assert.match(agentsContent, /Preserve every settled `\/grill-me` \/ DDR decision verbatim/i);
  assert.match(agentsContent, /ask_question/i);
  assert.match(agentsContent, /Read Before Cite/i);
  assert.match(agentsContent, /Pre-Creation DRY Gate/i);
  assert.match(agentsContent, /Live Research/i);
  assert.match(agentsContent, /Config & Structured Logging/i);
  assert.match(agentsContent, /zero mock stores/i);
  assert.match(agentsContent, /Deterministic First & Zero Test Tampering/i);
  assert.match(agentsContent, /Single-agent delivery/i);
  assert.match(agentsContent, /read-only reviewer only when explicitly requested/i);
  assert.match(agentsContent, /Explicit Stop Conditions & Circuit Breaker/i);
  assert.match(agentsContent, /Read ONLY/i);

  // Glob-triggered everyday rules must auto-activate on matching files & support Dart/Flutter
  for (const globRule of ['ui-and-dry.md', 'coding-standards.md', 'database-migrations.md', 'testing.md']) {
    const fm = readFrontmatter(path.join(rulesDir, globRule));
    assert.equal(frontmatterValue(fm, 'trigger'), 'glob', `${globRule} must use trigger: glob so it auto-loads on matching files`);
  }

  const uiRule = fs.readFileSync(path.join(rulesDir, 'ui-and-dry.md'), 'utf8');
  const uiRuleFm = readFrontmatter(path.join(rulesDir, 'ui-and-dry.md'));
  const uiGlobs = frontmatterValue(uiRuleFm, 'globs') || '';
  assert.doesNotMatch(uiGlobs, /[{}]/, 'ui-and-dry.md globs must stay brace-free for Antigravity compatibility');
  for (const pattern of ['*.tsx', '*.dart', '*.css', '*.scss', 'app/**', 'tailwind.config.*', 'theme.*']) {
    assert.ok(uiGlobs.includes(pattern), `ui-and-dry.md globs missing expected pattern: ${pattern}`);
  }
  assert.match(uiRule, /\*\.dart/);
  assert.match(uiRule, /\/ui-ux-design/);
  assert.match(uiRule, /Reuse First/i);
  assert.match(uiRule, /Anti-AI-Slop Design Craft/i);
  assert.match(uiRule, /tabular-nums/i);
  assert.match(uiRule, /dispose\(\)/i);

  const testingRule = fs.readFileSync(path.join(rulesDir, 'testing.md'), 'utf8');
  assert.match(testingRule, /\*_test\.dart/);
  assert.match(testingRule, /Anti-Test-Tampering/i);

  const codingRule = fs.readFileSync(path.join(rulesDir, 'coding-standards.md'), 'utf8');
  assert.match(codingRule, /\*\.dart/);
  assert.match(codingRule, /Zero Hardcoding & Data-Driven Design/i);
  assert.match(codingRule, /Master Data vs Code Constant Gate/i);
  assert.match(codingRule, /DB master\/reference table/i);
  assert.match(codingRule, /Structured Logging & Observability/i);
  assert.match(codingRule, /Parse, Don't Validate/i);
  const archRule = fs.readFileSync(path.join(rulesDir, 'architecture-and-flow.md'), 'utf8');
  assert.match(archRule, /Critical Thinking & Long-Term Architecture/i);
  const reviewRubric = fs.readFileSync(path.join(repoRoot, '.agents/skills/code-review/references/review-rubric.md'), 'utf8');
  assert.match(reviewRubric, /Configurability, Zero Hardcoding & Logging/i);
  assert.match(reviewRubric, /Situational Awareness & Long-Term Sustainability/i);

  // Security-rule regression: never document a non-existent constant-time API.
  const securityRule = fs.readFileSync(path.join(rulesDir, 'security-and-auth.md'), 'utf8');
  assert.doesNotMatch(securityRule, /subtle\.timingSafeEqual/, 'security-and-auth.md must not cite the non-existent crypto.subtle.timingSafeEqual');
  assert.match(securityRule, /crypto\.timingSafeEqual/, 'security-and-auth.md must document constant-time comparison');

  // 3. Skills validation against the agentskills.io spec + Antigravity best practice (no built-in collisions)
  const skillsDir = path.join(repoRoot, '.agents', 'skills');
  const skillDirs = fs.readdirSync(skillsDir);
  assert.deepEqual(
    skillDirs.sort(),
    ['browsing', 'code-review', 'codebase-design', 'database-migration', 'diagnosing-bugs', 'discover', 'domain-modeling', 'handoff', 'implement', 'index-project', 'office', 'perf-audit', 'pr', 'project-init', 'research', 'safe-refactor', 'self-learn', 'tdd', 'to-spec', 'to-tickets', 'ui-ux-design', 'wave-execute'],
    'Skill set drifted from the documented catalog',
  );
  assert.equal(skillDirs.includes('grill-me'), false, 'Custom skill must not collide with built-in /grill-me slash command');
  assert.equal(skillDirs.includes('learn'), false, 'Custom skill must not collide with built-in /learn slash command');
  const negativeTriggerExpectations = new Map([
    ['discover', /\b(?:to-spec|implement)\b/],
    ['to-spec', /\b(?:discover|to-tickets)\b/],
    ['to-tickets', /\b(?:to-spec|implement)\b/],
    ['domain-modeling', /\b(?:codebase-design|to-spec)\b/],
    ['codebase-design', /\b(?:domain-modeling|safe-refactor)\b/],
    ['research', /\bdiscover\b/],
    ['implement', /\b(?:code-review|to-tickets)\b/],
    ['code-review', /\b(?:implement|diagnosing-bugs)\b/],
    ['self-learn', /(?:\/learn|\bhandoff\b)/],
    ['browsing', /\b(?:tdd|research)\b/],
    ['handoff', /(?:self-learn|\/learn)/],
    ['safe-refactor', /\b(?:implement|diagnosing-bugs)\b/],
    ['diagnosing-bugs', /\b(?:implement|safe-refactor)\b/],
    ['tdd', /\bbrowsing\b/],
    ['ui-ux-design', /\b(?:browsing|implement)\b/],
    ['project-init', /\b(?:to-spec|implement)\b/],
  ]);
  let totalSkillDescChars = 0;
  for (const dir of skillDirs) {
    assert.match(dir, /^[a-z0-9]+(-[a-z0-9]+)*$/, `Invalid skill directory name: ${dir}`);
    const skillMd = path.join(skillsDir, dir, 'SKILL.md');
    const frontmatter = readFrontmatter(skillMd);
    assert.equal(frontmatterValue(frontmatter, 'name'), dir, `Skill name mismatch in ${dir}`);
    const description = frontmatterValue(frontmatter, 'description') || '';
    totalSkillDescChars += description.length;
    assert.ok(description.length > 20, `Skill description too vague in ${dir}`);
    assert.ok(description.length <= 180, `Skill description (${description.length} chars) in ${dir} exceeds 180-char token-efficiency ceiling`);
    if (negativeTriggerExpectations.has(dir)) {
      assert.match(description, /Don't use for/i, `Overlapping skill ${dir} description must include a negative trigger ("Don't use for...")`);
      assert.match(description, negativeTriggerExpectations.get(dir), `Overlapping skill ${dir} negative trigger must name the right sibling skill`);
    }
    const skillBody = fs.readFileSync(skillMd, 'utf8');
    assert.match(skillBody, /## Decision tree/, `Missing '## Decision tree' in ${dir}`);
    const descLine = (frontmatter.match(/^description:(.*)$/m) || [])[1] || '';
    assert.doesNotMatch(descLine, /:\s/, `Unquoted colon-space in ${dir} description breaks YAML parsing`);
    const builtinSlash = new Set(['plan', 'compact', 'context', 'agents', 'teamwork', 'swarm', 'browser', 'grill-me', 'learn', 'goal', 'schedule', 'boost', 'usage']);
    for (const ref of skillBody.matchAll(/(?:^|[\s(`])\/([a-z][a-z-]+)\b/g)) {
      if (builtinSlash.has(ref[1])) continue;
      assert.equal(fs.existsSync(path.join(skillsDir, ref[1], 'SKILL.md')), true, `${dir} routes to unknown skill /${ref[1]}`);
    }
  }
  assert.ok(totalSkillDescChars < 6000, `Total repo skill descriptions (${totalSkillDescChars} chars) exceed 6,000-char budget`);
  assert.equal(fs.existsSync(path.join(skillsDir, 'to-tickets', 'resources', 'sprint-board-template.md')), true);
  assert.equal(fs.existsSync(path.join(skillsDir, 'to-tickets', 'resources', 'ticket-template.md')), true);

  // 4. Subagents validation (native Antigravity tool names, sandbox policy, model tier, skills/<name> paths)
  const officialTools = new Set([
    'read_file', 'edit_file', 'write_file', 'run_command', 'manage_task', 'search_web',
    'ask_question', 'invoke_subagent', 'define_subagent', 'send_message', 'manage_subagents',
    'schedule', 'run_workflow', 'swarm', 'generate_image',
  ]);
  const agentsDir = path.join(repoRoot, '.agents', 'agents');
  const agentFiles = fs.readdirSync(agentsDir).filter((f) => f.endsWith('.md'));
  assert.deepEqual(
    agentFiles.map((f) => f.replace(/\.md$/, '')).sort(),
    ['adversarial-reviewer', 'architecture-planner', 'codebase-investigator', 'implementation-reviewer', 'security-auditor', 'verification-runner'],
    'Subagent set drifted from the documented catalog',
  );
  const readOnlyReviewers = new Set(['adversarial-reviewer.md', 'architecture-planner.md', 'implementation-reviewer.md', 'security-auditor.md']);
  const readOnlyWorkers = new Set(['codebase-investigator.md', 'verification-runner.md']);
  const reviewTiers = new Map([
    ['implementation-reviewer.md', 'inherit'],
    ['adversarial-reviewer.md', 'pro'],
    ['security-auditor.md', 'pro'],
    ['architecture-planner.md', 'pro'],
  ]);
  for (const file of agentFiles) {
    const content = fs.readFileSync(path.join(agentsDir, file), 'utf8');
    const frontmatter = readFrontmatter(path.join(agentsDir, file));
    const agentDesc = frontmatterValue(frontmatter, 'description') || '';
    assert.ok(agentDesc.length > 20 && agentDesc.length <= 125, `Subagent ${file} description (${agentDesc.length} chars) should be 21..125 chars for token efficiency`);
    assert.match(frontmatter, /commandExecutionPolicy:\s*(sandbox|off)/, `Subagent ${file} must use sandbox or off policy`);
    assert.match(frontmatter, /model:\s*(inherit|flash|pro)/, `Subagent ${file} has an unsupported model tier`);
    if (reviewTiers.has(file)) assert.equal(frontmatterValue(frontmatter, 'model'), reviewTiers.get(file));
    assert.match(frontmatter, /mainAgent:\s*false/, `Subagent ${file} should not be selectable as a main agent`);
    const toolMatches = [...frontmatter.matchAll(/^\s*-\s*([a-z_]+)\s*$/gm)].map((m) => m[1]);
    if (frontmatterValue(frontmatter, 'excludeDefaultComponents') === 'true') {
      assert.equal(toolMatches.includes('send_message'), true, `Subagent ${file} sets excludeDefaultComponents: true and must declare send_message in tools`);
    }
    for (const tool of toolMatches) {
      assert.equal(officialTools.has(tool), true, `Subagent ${file} references unknown Antigravity tool '${tool}' (can hang the subagent)`);
      if (readOnlyReviewers.has(file) || readOnlyWorkers.has(file)) {
        assert.equal(tool === 'write_file' || tool === 'edit_file', false, `Read-only subagent ${file} must omit '${tool}' (INV-006)`);
      }
    }
    const skillMatches = [...frontmatter.matchAll(/^\s*-\s*((?:\.\.\/|\/\/\.agents\/)?skills\/[a-z0-9-]+)\s*$/gm)];
    for (const m of skillMatches) {
      const ref = m[1];
      const resolved = ref.startsWith('//')
        ? path.join(repoRoot, ref.slice(2), 'SKILL.md')
        : path.resolve(agentsDir, ref, 'SKILL.md');
      assert.ok(ref.startsWith('../skills/') || ref.startsWith('//.agents/skills/'), `Subagent ${file} skill path '${ref}' must resolve relative to .agents/agents/ (use ../skills/<name>)`);
      assert.equal(fs.existsSync(resolved), true, `Subagent ${file} references non-existent skill path ${ref}`);
    }
  }
});

test('P1-7: Managed markdown links resolve (no stale catalog references)', () => {
  const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    return entry.isDirectory() ? walk(full) : [full];
  });
  const markdownFiles = [
    ...walk(path.join(repoRoot, '.agents')),
    ...walk(path.join(repoRoot, 'docs')),
    ...walk(path.join(repoRoot, '.github')),
    ...['README.md', 'AGENTS.md', 'CONTEXT.md', 'SECURITY.md', 'CONTRIBUTING.md'].map((f) => path.join(repoRoot, f)),
  ].filter((f) => f.endsWith('.md'));

  const broken = [];
  for (const file of markdownFiles) {
    const content = fs.readFileSync(file, 'utf8');
    for (const match of content.matchAll(/\]\(([^)\s]+)\)/g)) {
      const href = match[1];
      if (/^(https?:|mailto:|#|file:|conversation:)/.test(href)) continue;
      const target = href.split('#')[0];
      if (!target || /[<>{*]/.test(target)) continue; // template placeholders are not real links
      if (!fs.existsSync(path.resolve(path.dirname(file), target))) {
        broken.push(`${path.relative(repoRoot, file)} -> ${href}`);
      }
    }
  }
  assert.deepEqual(broken, [], `Broken relative markdown links:\n${broken.join('\n')}`);
});

test('P1-8: LLM-native anti-yes-man, codebase indexing, DRY reuse, and provenance contracts', () => {
  const read = (relPath) => fs.readFileSync(path.join(repoRoot, relPath), 'utf8');
  const skillsRoot = '.agents/skills';

  // CONTEXT.md must index shared UI, config/logging seams, shared utils, and verification commands.
  const contextMd = read('CONTEXT.md');
  assert.match(contextMd, /Configurability, Logging & Environment Contract/);
  assert.match(contextMd, /Shared UI, Design System & Frontend Inventory/);
  assert.match(contextMd, /Shared Utilities, Hooks, API Clients & Schemas/);

  // index-project must populate CONTEXT.md using scan-repo.mjs (without forcing wasted --help pre-runs).
  const indexProject = read(`${skillsRoot}/index-project/SKILL.md`);
  assert.match(indexProject, /CONTEXT\.md/);
  assert.match(indexProject, /scan-repo\.mjs/);

  // discover must run live research before proposing stack/architecture options.
  const discover = read(`${skillsRoot}/discover/SKILL.md`);
  assert.match(discover, /\.agents\/memory\/discovery\/<feature-slug>\.md/);
  assert.match(discover, /Mandatory Live Research Gate/);
  assert.match(discover, /`DEC-###`/);
  assert.match(discover, /`OQ-###`/);
  assert.match(discover, /`ASM-###`/);
  assert.match(discover, /ask_question/);
  const discoveryTemplate = read(`${skillsRoot}/discover/resources/discovery-record-template.md`);
  assert.match(discoveryTemplate, /Existing Codebase Reuse/);
  assert.match(discoveryTemplate, /Configurability & Env Contract/);
  assert.match(discoveryTemplate, /Completeness Gate/);

  // to-spec: audits ambiguous PRDs/DDRs, enforces config/logging/security/perf, and runs readiness self-check.
  const toSpec = read(`${skillsRoot}/to-spec/SKILL.md`);
  assert.match(toSpec, /Anti-Yes-Man Gate/);
  assert.match(toSpec, /Readiness Self-Check/);
  assert.match(toSpec, /READY FOR TICKETS/);
  assert.match(toSpec, /resources\/spec-example\.md/);
  const specTemplate = read(`${skillsRoot}/to-spec/resources/spec-template.md`);
  assert.match(specTemplate, /Quality Bar\*\*: `production`/);
  assert.match(specTemplate, /Reusable Codebase Assets/);
  assert.match(specTemplate, /Config Contract \(Zero Hardcoded Values\)/);
  assert.match(specTemplate, /Logging & Audit Contract/);
  assert.match(specTemplate, /Traceability Matrix/);

  // to-tickets: grounds every vertical slice in reusable codebase assets and validates DAG with script.
  const toTickets = read(`${skillsRoot}/to-tickets/SKILL.md`);
  assert.match(toTickets, /Reusable Assets/);
  assert.match(toTickets, /validate-board\.mjs/);
  const ticketTemplate = read(`${skillsRoot}/to-tickets/resources/ticket-template.md`);
  assert.match(ticketTemplate, /Quality Tier\*\*: `production`/);
  assert.match(ticketTemplate, /Reusable Codebase Assets/);
  assert.match(ticketTemplate, /Upstream Contracts Consumed/);
  assert.match(ticketTemplate, /Out of Scope \/ Do-Not-Touch/);
  assert.match(ticketTemplate, /Config & Structured Logger Seams/);
  assert.match(ticketTemplate, /Post-Ticket Review/);
  const sprintTemplate = read(`${skillsRoot}/to-tickets/resources/sprint-board-template.md`);
  assert.match(sprintTemplate, /\.agents\/memory\/sprint\/HANDOFF\.md/);
  assert.match(sprintTemplate, /Traceability Matrix/);
  assert.match(sprintTemplate, /Completion Gate/);

  // domain-modeling & codebase-design: 4-bundle depth + multi-language support.
  const domainModeling = read(`${skillsRoot}/domain-modeling/SKILL.md`);
  assert.match(domainModeling, /3 ADR Gates/);
  assert.match(domainModeling, /ask_question/);
  const codebaseDesign = read(`${skillsRoot}/codebase-design/SKILL.md`);
  assert.match(codebaseDesign, /Pre-Code Performance & Resource Audit/);
  assert.match(codebaseDesign, /Configurability & Logging Seam/);

  // Workflow contracts preserve research, ambiguity handling and scoped, risk-tiered review.
  const implement = read(`${skillsRoot}/implement/SKILL.md`);
  assert.match(implement, /ask_question/);
  assert.match(implement, /Phase 1: Research-First Grounding, Reuse & Simple Design/);
  assert.match(implement, /Research-First Gate/);
  assert.match(implement, /Phase 3: Verification, Review, Learning & Handover/);
  assert.match(implement, /audit-diff\.mjs/);
  assert.match(implement, /Apply `\/code-review` to the diff in this session/);
  assert.doesNotMatch(implement, /invoke_subagent|wave-execute/);
  const researchSkill = read(`${skillsRoot}/research/SKILL.md`);
  assert.match(researchSkill, /Simplicity \(KISS\)/);
  assert.match(researchSkill, /Schema & Data Access/);
  assert.match(researchSkill, /Maintainability & Upgradability/);
  assert.match(read(`${skillsRoot}/tdd/SKILL.md`), /complete production behavior/);
  assert.match(read(`${skillsRoot}/handoff/SKILL.md`), /\.agents\/memory\/sprint\/HANDOFF\.md/);
  const codeReview = read(`${skillsRoot}/code-review/SKILL.md`);
  assert.match(codeReview, /review-rubric\.md/);
  assert.match(codeReview, /Review the diff in the current session/);
  assert.match(codeReview, /Tier 2[^\n]*both security and architecture lenses/);
  assert.match(codeReview, /If explicitly asked for independent review, use at most one read-only reviewer/);
  assert.match(codeReview, /Tier 0[^\n]*required checks passed/);
  assert.match(codeReview, /Tier 1[^\n]*core rubric/);
  assert.match(codeReview, /Stop & loop control/i);

  // Enterprise diagrams, ops/rollout/API contracts, perf-audit, and multi-tracker docs
  assert.match(specTemplate, /C4Container|C4Context/);
  assert.match(specTemplate, /erDiagram/);
  assert.match(specTemplate, /sequenceDiagram/);
  assert.match(specTemplate, /stateDiagram-v2/);
  assert.match(specTemplate, /API Contract/i);
  assert.match(specTemplate, /Rollout|Canary|Feature-Flag/i);
  assert.match(specTemplate, /Observability.*SLI\/SLO|Runbook/i);
  assert.match(toSpec, /Mermaid/i);
  assert.match(domainModeling, /stateDiagram-v2/);
  assert.match(domainModeling, /erDiagram/);
  assert.match(codebaseDesign, /C4Container|sequenceDiagram/);
  assert.match(read(`${skillsRoot}/perf-audit/SKILL.md`), /EXPLAIN ANALYZE/);
  assert.match(ticketTemplate, /Exact File Touchpoints/i);
  assert.match(ticketTemplate, /Contracts, Invariants & Error Matrix/i);
  assert.match(ticketTemplate, /Do-Not-Invent/i);
  const handoffTemplate = read(`${skillsRoot}/handoff/resources/handoff-template.md`);
  assert.match(handoffTemplate, /Environment \/ Runtime Preconditions/i);
  assert.match(handoffTemplate, /Snapshot ID/i);
  assert.match(handoffTemplate, /Verbatim Constraints & Drift Guards/i);
  assert.match(handoffTemplate, /Next Session Boot Protocol/i);
  assert.match(handoffTemplate, /Read ONLY/i);
  assert.match(implement, /in-progress/i);
  assert.match(implement, /unblock/i);
  const selfLearn = read(`${skillsRoot}/self-learn/SKILL.md`);
  assert.match(selfLearn, /human-feedback/i);
  assert.match(selfLearn, /web-research/i);
  assert.match(selfLearn, /browsing/i);
  assert.match(selfLearn, /Promotion Ladder/i);
  assert.match(selfLearn, /\.agents\/memory\/LESSONS\.md/);
  assert.equal(fs.existsSync(path.join(repoRoot, '.agents', 'memory', 'LESSONS.md')), true);
  const trackerDoc = read('docs/agents/issue-tracker.md');
  assert.match(trackerDoc, /Jira/);
  assert.match(trackerDoc, /Linear/);
  assert.match(trackerDoc, /GitLab/);
  const releaseAuditRule = read('.agents/rules/release-audit.md');
  assert.match(releaseAuditRule, /gitleaks|SBOM/i);
});

test('Sprint resume validates the complete board and returns a bounded actionable queue', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'aac-resume-'));
  const board = path.join(tmp, 'SPRINT.md');
  const script = path.join(repoRoot, '.agents/skills/to-tickets/scripts/validate-board.mjs');
  const run = (...flags) => spawnSync(process.execPath, [script, board, ...flags], { cwd: tmp, encoding: 'utf8' });
  const writeTicket = (id, status, blockers = 'None') => {
    fs.writeFileSync(path.join(tmp, `${id}.md`), [
      `# Ticket #${id}`,
      `- **Status**: \`${status}\``,
      `- **Blocked by**: \`${blockers}\``,
      '- **Source Requirements**: REQ-001',
      '- **Source Decisions**: DEC-001',
      '## Reusable Codebase Assets',
      '## Exact File Touchpoints',
      '## Do-Not-Invent',
      '- **Verification Command**: `npm test`',
    ].join('\n'));
  };
  try {
    const ids = ['01', '02', '03', '04', '05', '06', '07', '08'];
    const rows = ids.map((id) => `| [\`#${id}\`](${id}.md) | Ticket |`).join('\n');
    fs.writeFileSync(board, rows);
    for (const id of ids) writeTicket(id, 'ready');
    writeTicket('06', 'in-progress');
    writeTicket('07', 'in-review');
    writeTicket('08', 'blocked', '#01, #02, #03, #04');
    const resume = run('--resume');
    assert.equal(resume.status, 0, resume.stderr);
    assert.deepEqual(JSON.parse(resume.stdout), {
      boardStatus: 'IN_PROGRESS',
      done: 0,
      total: 8,
      inProgress: 2,
      ready: 5,
      blocked: 1,
      candidates: [
        { id: '#07', file: '07.md', status: 'in-review' },
        { id: '#06', file: '06.md', status: 'in-progress' },
        { id: '#01', file: '01.md', status: 'ready' },
      ],
    });
    assert.equal(JSON.parse(run('--next').stdout).ready.length, 5);
    assert.notEqual(run('--next', '--resume').status, 0);

    writeTicket('07', 'in-review', '#08');
    assert.match(run('--resume').stderr, /in-review.*blocker #08/);
    writeTicket('07', 'reviewing');
    assert.match(run('--resume').stderr, /#07.*valid Status/);
    writeTicket('07', 'done');
    fs.writeFileSync(board, `- **Board Status**: \`DONE\`\n${rows}`);
    assert.match(run('--resume').stderr, /Board Status is DONE while tickets remain unfinished/);
    const table = [
      '| Ticket | Title | Status |',
      '| :--- | :--- | :--- |',
      '| [`#01`](01.md) | Sample \\| title | `ready` |',
    ].join('\n');
    fs.writeFileSync(board, `${table}\n\n## Traceability\n| REQ-001 | [\`#01\`](01.md) |\n`);
    const withReference = run('--resume');
    assert.equal(withReference.status, 0, withReference.stderr);
    assert.equal(JSON.parse(withReference.stdout).total, 1);
    fs.writeFileSync(board, table.replace('`ready`', '`blocked`'));
    assert.match(run('--resume').stderr, /#01.*disagrees with its board row/);
    fs.writeFileSync(board, `${table}\n${table.split('\n')[2]}`);
    assert.match(run('--resume').stderr, /Duplicate ticket #01/);
    fs.writeFileSync(board, rows);
    writeTicket('01', 'done', '#02');
    assert.match(run('--resume').stderr, /done.*blocker #02/);
    writeTicket('01', 'done');
    const completedWave = table.replace('`ready`', '`done`');
    const nextWave = table.replace('#01', '#02').replace('01.md', '02.md');
    fs.writeFileSync(board, `${completedWave}\n\n## Wave 2\n\n${nextWave}\n`);
    const nextWaveResume = run('--resume');
    assert.equal(nextWaveResume.status, 0, nextWaveResume.stderr);
    assert.equal(JSON.parse(nextWaveResume.stdout).boardStatus, 'READY');
    assert.deepEqual(JSON.parse(nextWaveResume.stdout).candidates, [{ id: '#02', file: '02.md', status: 'ready', wave: 'Wave 2' }]);

    fs.writeFileSync(board, rows);
    for (const id of ids) writeTicket(id, 'blocked');
    writeTicket('01', 'blocked', '#02, #03, #04, #05');
    const blocked = run('--resume');
    assert.equal(blocked.status, 0, blocked.stderr);
    const summary = JSON.parse(blocked.stdout);
    assert.equal(summary.boardStatus, 'BLOCKED');
    assert.equal(summary.candidates.length, 3);
    assert.deepEqual(summary.candidates[0], {
      id: '#01', status: 'blocked', waitingOn: ['#02', '#03', '#04'], blockerCount: 4,
    });
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('Ready spec and new board require an explicit, matching coverage map', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'aac-coverage-'));
  const spec = path.join(tmp, 'spec.md');
  const board = path.join(tmp, 'SPRINT.md');
  const boardValidator = path.join(repoRoot, '.agents/skills/to-tickets/scripts/validate-board.mjs');
  const run = (...args) => spawnSync(process.execPath, args, { cwd: tmp, encoding: 'utf8' });
  const validSpec = [
    '# Spec: Greeting',
    '- **Readiness Verdict**: `READY FOR TICKETS`',
    '- **Verification Command**: `npm test`',
    '## 1. Problem, Scope & Non-Goals',
    '## 2. Reusable Codebase Assets',
    '## 3. Domain Model',
    'N/A — one CLI command.',
    '## 4. Functional Requirements',
    '| `REQ-001` | Greet | Existing invocation prints a greeting | must | DEC-001 |',
    '## 5. Non-Functional',
    '| `NFR-001` | Latency | 100 ms | Measure one invocation | DEC-001 |',
    '## 6. Security, Credential Hygiene',
    'N/A — no data access.',
    '## 7. Configurability, Logging',
    '- **API Contract**: N/A — local CLI.',
    '## 8. Resilience',
    '- **Rollout**: package release.',
    '- **Observability**: CLI exit status.',
    '## 9. Traceability Matrix',
    '| `REQ-001` | `NFR-001` | Assigned on board | CLI | npm test |',
    '## 10. Production Readiness Definition & Open Questions',
  ].join('\n');
  const validBoard = [
    '| Ticket | Title | Status |',
    '| --- | --- | --- |',
    '| [`#01`](01.md) | Greeting | `ready` |',
    '## 2. Traceability Matrix',
    '| `REQ-001` | Greeting | `#01` | CLI | `npm test` | covered |',
    '| `NFR-001` | Speed | `#01` | CLI | `npm test` | covered |',
  ].join('\n');
  const ticket = [
    '# Ticket #01',
    '- **Status**: `ready`',
    '- **Blocked by**: `None`',
    '- **Source Requirements**: `REQ-001`, `NFR-001`',
    '- **Source Decisions**: DEC-001',
    '## Reusable Codebase Assets',
    '## Exact File Touchpoints',
    '## Do-Not-Invent',
    '- **Verification Command**: `npm test`',
  ].join('\n');
  const ticketPath = path.join(tmp, '01.md');
  try {
    fs.writeFileSync(ticketPath, ticket);
    fs.writeFileSync(board, validBoard);
    fs.writeFileSync(spec, validSpec);
    const covered = run(boardValidator, board, `--spec=${spec}`);
    assert.equal(covered.status, 0, covered.stderr);

    fs.writeFileSync(spec, validSpec.replace('`READY FOR TICKETS`', '`NOT READY`'));
    assert.match(run(boardValidator, board, `--spec=${spec}`).stderr, /READY FOR TICKETS/);
    fs.writeFileSync(spec, validSpec);
    fs.writeFileSync(ticketPath, ticket.replace(', `NFR-001`', ''));
    assert.match(run(boardValidator, board, `--spec=${spec}`).stderr, /NFR-001 to #01.*does not declare/);
    fs.writeFileSync(ticketPath, ticket);
    fs.writeFileSync(board, validBoard.replace('](01.md)', '](../outside.md)'));
    assert.match(run(boardValidator, board, '--resume').stderr, /inside the board directory/);
    fs.writeFileSync(board, validBoard.replace('| `NFR-001` | Speed | `#01` | CLI | `npm test` | covered |', ''));
    assert.match(run(boardValidator, board, `--spec=${spec}`).stderr, /Missing board traceability row for NFR-001/);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('P1-9: Black-box skill scripts support --help and validate multi-language repos, boards, and diffs', () => {
  const scripts = [
    '.agents/skills/index-project/scripts/scan-repo.mjs',
    '.agents/skills/to-tickets/scripts/validate-board.mjs',
    '.agents/skills/implement/scripts/audit-diff.mjs',
    '.agents/skills/handoff/scripts/checkpoint.mjs',
  ];
  for (const rel of scripts) {
    const out = execFileSync(process.execPath, [path.join(repoRoot, rel), '--help'], { encoding: 'utf8' });
    assert.match(out, /Usage:/i, `${rel} --help must print Usage instructions`);
  }

  // scan-repo.mjs detects Dart / Flutter project topology
  const tmpFlutter = fs.mkdtempSync(path.join(os.tmpdir(), 'aac-flutter-scan-'));
  try {
    fs.writeFileSync(path.join(tmpFlutter, 'pubspec.yaml'), 'name: sample_app\ndependencies:\n  flutter:\n    sdk: flutter\n  riverpod: ^2.6.0\n');
    fs.mkdirSync(path.join(tmpFlutter, 'lib', 'widgets'), { recursive: true });
    fs.mkdirSync(path.join(tmpFlutter, 'test'), { recursive: true });
    const scanOut = JSON.parse(execFileSync(process.execPath, [path.join(repoRoot, scripts[0]), '--root', tmpFlutter, '--json'], { encoding: 'utf8' }));
    assert.ok(scanOut.stacks.includes('Dart / Flutter'));
    assert.ok(scanOut.commands.test.includes('flutter test'));
    assert.ok(scanOut.commands.analyze.includes('flutter analyze'));
    assert.ok(scanOut.directoryBuckets.ui.includes('lib/widgets'));
    assert.equal(scanOut.layoutMode, 'single-context');
    assert.equal(scanOut.workspaces.length, 1);
  } finally {
    fs.rmSync(tmpFlutter, { recursive: true, force: true });
  }

  // scan-repo.mjs detects polyglot monorepo sub-manifests, inherits root lockfile, and recommends hub-and-spoke layout
  const tmpMono = fs.mkdtempSync(path.join(os.tmpdir(), 'aac-mono-scan-'));
  try {
    fs.writeFileSync(path.join(tmpMono, 'pnpm-lock.yaml'), 'lockfileVersion: 9.0\n');
    fs.mkdirSync(path.join(tmpMono, 'apps', 'web'), { recursive: true });
    fs.writeFileSync(path.join(tmpMono, 'apps', 'web', 'package.json'), JSON.stringify({
      scripts: { test: 'vitest run', typecheck: 'tsc --noEmit', lint: 'eslint .' },
    }));
    fs.mkdirSync(path.join(tmpMono, 'services', 'billing'), { recursive: true });
    fs.writeFileSync(path.join(tmpMono, 'services', 'billing', 'go.mod'), 'module example.com/billing\n');
    // Depth > 5 must be bounded
    fs.mkdirSync(path.join(tmpMono, 'a', 'b', 'c', 'd', 'e', 'f', 'deep'), { recursive: true });
    fs.writeFileSync(path.join(tmpMono, 'a', 'b', 'c', 'd', 'e', 'f', 'deep', 'Cargo.toml'), '[package]\nname="deep"\n');

    const t0 = Date.now();
    const monoOut = JSON.parse(execFileSync(process.execPath, [path.join(repoRoot, scripts[0]), '--root', tmpMono, '--json'], { encoding: 'utf8' }));
    assert.ok(Date.now() - t0 < 2000, 'scan-repo.mjs must complete within 2000ms (NFR-004)');
    assert.equal(monoOut.layoutMode, 'hub-and-spoke');
    assert.ok(monoOut.workspaces.some((w) => w.path === 'apps/web' && w.commands.analyze.includes('pnpm typecheck')));
    assert.ok(monoOut.workspaces.some((w) => w.path === 'services/billing' && w.commands.test.includes('go test ./...')));
    assert.equal(monoOut.workspaces.some((w) => w.path.includes('deep')), false, 'scan-repo.mjs must bound traversal depth <= 5');

    const missingRoot = spawnSync(process.execPath, [path.join(repoRoot, scripts[0]), '--root', path.join(tmpMono, 'does-not-exist')], { encoding: 'utf8' });
    assert.notEqual(missingRoot.status, 0, 'scan-repo.mjs must exit non-zero on missing --root');
  } finally {
    fs.rmSync(tmpMono, { recursive: true, force: true });
  }

  // validate-board.mjs detects circular Blocked by dependencies and premature ready tickets
  const tmpBoardDir = fs.mkdtempSync(path.join(os.tmpdir(), 'aac-board-val-'));
  try {
    fs.mkdirSync(path.join(tmpBoardDir, 'tickets'), { recursive: true });
    fs.writeFileSync(path.join(tmpBoardDir, 'SPRINT.md'), '| [`#01`](tickets/01-a.md) | A |\n| [`#02`](tickets/02-b.md) | B |\n');
    const baseTicket = (id, status, blockedBy) => `# Ticket #${id}\n- **Status**: \`${status}\`\n- **Blocked by**: ${blockedBy}\n- **Source Requirements**: REQ-001\n- **Source Decisions**: DEC-001\n## Reusable Codebase Assets\n## Exact File Touchpoints\n## Do-Not-Invent Guards\n## Verification Command\n\`npm test\`\n`;
    fs.writeFileSync(path.join(tmpBoardDir, 'tickets', '01-a.md'), baseTicket('01', 'blocked', '#02'));
    fs.writeFileSync(path.join(tmpBoardDir, 'tickets', '02-b.md'), baseTicket('02', 'blocked', '#01'));
    const res = spawnSync(process.execPath, [path.join(repoRoot, scripts[1]), path.join(tmpBoardDir, 'SPRINT.md')], { encoding: 'utf8' });
    assert.notEqual(res.status, 0, 'validate-board.mjs must reject cyclic Blocked by dependencies');
    assert.match(res.stderr, /Cycle detected/i);

    fs.writeFileSync(path.join(tmpBoardDir, 'tickets', '01-a.md'), baseTicket('01', 'in-progress', 'None'));
    fs.writeFileSync(path.join(tmpBoardDir, 'tickets', '02-b.md'), baseTicket('02', 'ready', '#01'));
    const prematureRes = spawnSync(process.execPath, [path.join(repoRoot, scripts[1]), path.join(tmpBoardDir, 'SPRINT.md')], { encoding: 'utf8' });
    assert.notEqual(prematureRes.status, 0, 'validate-board.mjs must reject ready ticket blocked by unfinished ticket');
    assert.match(prematureRes.stderr, /#01/);

    fs.writeFileSync(path.join(tmpBoardDir, 'tickets', '01-a.md'), '# Ticket #01\n- **Status**: `ready`\n- **Blocked by**: None\n- **Source Requirements**: REQ-001\n- **Source Decisions**: DEC-001\n## Reusable Codebase Assets\n## Verification Command\n`npm test`\n');
    fs.writeFileSync(path.join(tmpBoardDir, 'tickets', '02-b.md'), baseTicket('02', 'blocked', '#01'));
    const shallowRes = spawnSync(process.execPath, [path.join(repoRoot, scripts[1]), path.join(tmpBoardDir, 'SPRINT.md')], { encoding: 'utf8' });
    assert.notEqual(shallowRes.status, 0, 'validate-board.mjs must reject ready ticket lacking Exact File Touchpoints or Do-Not-Invent Guards');
    assert.match(shallowRes.stderr, /Exact File Touchpoints|Do-Not-Invent/i);

    // --next emits compact JSON & pipe-delimited `Blocked by | Unblocks` headers parse accurately without false cycles or dropped blockers
    fs.writeFileSync(path.join(tmpBoardDir, 'SPRINT.md'), '| [`#01`](tickets/01-a.md) | A |\n| [`#02`](tickets/02-b.md) | B |\n| [`#03`](tickets/03-c.md) | C |\n');
    const pipeTicket = (id, status, blockedBy, unblocks) => `# Ticket #${id}\n- **Status**: \`${status}\` | **Wave**: \`Wave 1\` | **Risk Tier**: \`Tier 1\`\n- **Blocked by**: \`${blockedBy}\` | **Unblocks**: \`${unblocks}\`\n- **Source Requirements**: REQ-001\n- **Source Decisions**: DEC-001\n## Reusable Codebase Assets\n## Exact File Touchpoints\n## Do-Not-Invent Guards\n## Verification Command\n\`npm test\`\n`;
    // Premature ready on pipe-delimited header (`Blocked by: #01 | Unblocks: None`) must still be rejected
    fs.writeFileSync(path.join(tmpBoardDir, 'tickets', '01-a.md'), pipeTicket('01', 'in-progress', 'None', '#02'));
    fs.writeFileSync(path.join(tmpBoardDir, 'tickets', '02-b.md'), pipeTicket('02', 'ready', '#01', 'None'));
    fs.writeFileSync(path.join(tmpBoardDir, 'tickets', '03-c.md'), pipeTicket('03', 'blocked', '#02', 'None'));
    const pipePrematureRes = spawnSync(process.execPath, [path.join(repoRoot, scripts[1]), path.join(tmpBoardDir, 'SPRINT.md')], { encoding: 'utf8' });
    assert.notEqual(pipePrematureRes.status, 0, 'Pipe-delimited Blocked by: #01 | Unblocks: None must not drop blocker #01');
    assert.match(pipePrematureRes.stderr, /#01/);

    // Valid 3-ticket pipe-delimited chain (#01 done -> #02 ready -> #03 blocked) must not trigger false cycle on #02 Unblocks: #03
    fs.writeFileSync(path.join(tmpBoardDir, 'tickets', '01-a.md'), pipeTicket('01', 'done', 'None', '#02'));
    fs.writeFileSync(path.join(tmpBoardDir, 'tickets', '02-b.md'), pipeTicket('02', 'ready', '#01', '#03'));
    fs.writeFileSync(path.join(tmpBoardDir, 'tickets', '03-c.md'), pipeTicket('03', 'blocked', '#02', 'None'));
    const nextRes = spawnSync(process.execPath, [path.join(repoRoot, scripts[1]), path.join(tmpBoardDir, 'SPRINT.md'), '--next'], { encoding: 'utf8' });
    assert.equal(nextRes.status, 0, `validate-board.mjs --next failed: ${nextRes.stderr}`);
    const nextJson = JSON.parse(nextRes.stdout.trim());
    assert.equal(nextJson.boardStatus, 'READY');
    assert.equal(nextJson.done, 1);
    assert.equal(nextJson.total, 3);
    assert.equal(nextJson.ready.length, 1);
    assert.equal(nextJson.ready[0].id, '#02');
    assert.equal(nextJson.blocked.length, 1);
    assert.deepEqual(nextJson.blocked[0], { id: '#03', wave: 'Wave 1', waitingOn: ['#02'] });

    // Stale blocked (#02 blocked solely by done #01, no External blocker) must fail validation
    fs.writeFileSync(path.join(tmpBoardDir, 'tickets', '02-b.md'), pipeTicket('02', 'blocked', '#01', '#03'));
    const staleBlockedRes = spawnSync(process.execPath, [path.join(repoRoot, scripts[1]), path.join(tmpBoardDir, 'SPRINT.md'), '--next'], { encoding: 'utf8' });
    assert.notEqual(staleBlockedRes.status, 0, 'blocked ticket with all blockers done and no External blocker must fail');
    assert.match(staleBlockedRes.stderr, /still 'blocked'.*#01/i);

    // Genuinely blocked (External blocker set) -> boardStatus: BLOCKED
    fs.writeFileSync(path.join(tmpBoardDir, 'tickets', '02-b.md'), `${pipeTicket('02', 'blocked', '#01', '#03')}- **External blocker**: Waiting on API key\n`);
    const blockedBoardRes = spawnSync(process.execPath, [path.join(repoRoot, scripts[1]), path.join(tmpBoardDir, 'SPRINT.md'), '--next'], { encoding: 'utf8' });
    assert.equal(blockedBoardRes.status, 0, blockedBoardRes.stderr);
    assert.equal(JSON.parse(blockedBoardRes.stdout.trim()).boardStatus, 'BLOCKED');
  } finally {
    fs.rmSync(tmpBoardDir, { recursive: true, force: true });
  }

  // audit-diff.mjs flags expanded secret patterns without echoing raw credential values
  const tmpAuditDir = fs.mkdtempSync(path.join(os.tmpdir(), 'aac-audit-diff-'));
  try {
    spawnSync('git', ['init'], { cwd: tmpAuditDir });
    const fakeDsn = 'postgres://' + 'svc:R3alPassw0rd@db.prod.local:5432/app';
    const sourceDir = path.join(tmpAuditDir, 'src');
    fs.mkdirSync(sourceDir, { recursive: true });
    fs.writeFileSync(path.join(sourceDir, 'ruang β.ts'), `export const dsn = "${fakeDsn}";\n`);
    fs.writeFileSync(path.join(tmpAuditDir, '.env.example'), 'DATABASE_URL=postgres://${DB_USER}:${DB_PASS}@localhost:5432/app\n');
    const res = spawnSync(process.execPath, [path.join(repoRoot, scripts[2]), '--root', sourceDir], { encoding: 'utf8' });
    assert.notEqual(res.status, 0, 'audit-diff.mjs must fail on embedded DB URI password');
    assert.match(res.stderr, /db-uri-password/);
    assert.match(res.stderr, /src\/ruang β\.ts:1/);
    assert.equal(res.stderr.includes('R3alPassw0rd'), false, 'audit-diff.mjs must never echo matched secret substrings');
  } finally {
    fs.rmSync(tmpAuditDir, { recursive: true, force: true });
  }
});

test('v6.6.2: Workspace-resolved git guard, hunk-only audit-diff, cross-session stop cache, redacted tail log, and opt-in audit log', () => {
  const hooks = JSON.parse(fs.readFileSync(hooksJsonPath, 'utf8'));
  const gitHookCmd = hookCommand(hooks, 'git-destructive-guard');
  const stopHookCmd = hooks['quality-gate-stop-sensor'].Stop[0].command;
  const mockHookCmd = hookCommand(hooks, 'production-no-mock-guard');
  const auditScript = path.join(repoRoot, '.agents/skills/implement/scripts/audit-diff.mjs');

  // 1. The transport can run using installed code even when the project has no AAC files.
  const outsideCwd = fs.mkdtempSync(path.join(os.tmpdir(), 'aac-outside-cwd-'));
  try {
    const resolved = runHook(gitHookCmd, { workspacePaths: [outsideCwd], toolCall: { args: { CommandLine: 'git push origin main' } } });
    assert.equal(resolved.decision, 'force_ask');
    fs.mkdirSync(path.join(outsideCwd, '.agents'));
    fs.copyFileSync(path.join(repoRoot, '.agents/run-hook.cjs'), path.join(outsideCwd, '.agents/run-hook.cjs'));
    const missing = runHook(gitHookCmd, { workspacePaths: [repoRoot], toolCall: { args: { CommandLine: 'git status' } } }, outsideCwd);
    assert.equal(missing.decision, 'deny', 'Missing git-guard.cjs must fail closed with deny');
    assert.match(missing.reason, /fail-closed/i);

    // Opt-in audit log records sanitized metadata only
    const logged = runHook(mockHookCmd, {
      workspacePaths: [outsideCwd],
      conversationId: 'conv-audit-1',
      toolCall: { args: { Path: 'src/a.ts', Content: `const s = '${'sk_' + 'live_' + '1234567890abcdef1234'}';` } },
    }, repoRoot, { AAC_HOOK_AUDIT_LOG: '1' });
    assert.equal(logged.decision, 'force_ask');
    const auditLog = fs.readFileSync(path.join(outsideCwd, '.scratch', 'hook-audit.jsonl'), 'utf8').trim();
    const record = JSON.parse(auditLog);
    assert.equal(record.hook, 'production-no-mock-guard');
    assert.equal(record.decision, 'force_ask');
    assert.equal(record.rule, 'secret:stripe-key');
    assert.equal(record.conversationId, 'conv-audit-1');
    assert.ok(!auditLog.includes('1234567890abcdef1234'), 'Audit log must never store secrets or payloads');
  } finally {
    fs.rmSync(outsideCwd, { recursive: true, force: true });
  }

  // 2. audit-diff.mjs scans only added lines for tracked files (ignores pre-existing untouched lines)
  const tmpHunk = fs.mkdtempSync(path.join(os.tmpdir(), 'aac-audit-hunk-'));
  try {
    const git = (...args) => execFileSync('git', args, {
      cwd: tmpHunk,
      env: { ...process.env, GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@t.test', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@t.test' },
    });
    git('init', '-q');
    fs.writeFileSync(path.join(tmpHunk, 'legacy.ts'), [
      '// TODO: fix old legacy debt',
      'export const devUrl = "http://localhost:3000";',
      'export const ok = 1;',
      '',
    ].join('\n'));
    git('add', '.');
    git('commit', '-qm', 'legacy baseline');

    // Touch unrelated line only -> must PASS
    fs.writeFileSync(path.join(tmpHunk, 'legacy.ts'), [
      '// TODO: fix old legacy debt',
      'export const devUrl = "http://localhost:3000";',
      'export const ok = 2;',
      '',
    ].join('\n'));
    const cleanHunk = spawnSync(process.execPath, [auditScript, '--root', tmpHunk], { encoding: 'utf8' });
    assert.equal(cleanHunk.status, 0, `Untouched legacy lines must not fail hunk-only audit: ${cleanHunk.stderr}`);

    // Add violation on new line 4 -> must FAIL pointing to line 4
    fs.writeFileSync(path.join(tmpHunk, 'legacy.ts'), [
      '// TODO: fix old legacy debt',
      'export const devUrl = "http://localhost:3000";',
      'export const ok = 2;',
      'export const badUrl = "http://localhost:8080";',
      '',
    ].join('\n'));
    // Default warn-first mode emits advisory for new line without blocking; strict mode fails (exit 1)
    const warnHunk = spawnSync(process.execPath, [auditScript, '--root', tmpHunk], { encoding: 'utf8' });
    assert.equal(warnHunk.status, 0, warnHunk.stderr);
    assert.match(warnHunk.stderr, /legacy\.ts \[CONFIG:localhost-url\]/);
    fs.mkdirSync(path.join(tmpHunk, '.agents'), { recursive: true });
    fs.writeFileSync(path.join(tmpHunk, '.agents/harness.json'), JSON.stringify({ version: 2, enforcement: { localhostUrl: 'strict' } }));
    const badHunk = spawnSync(process.execPath, [auditScript, '--root', tmpHunk], { encoding: 'utf8' });
    assert.notEqual(badHunk.status, 0);
    assert.match(badHunk.stderr, /legacy\.ts \[CONFIG:localhost-url\]/);
  } finally {
    fs.rmSync(tmpHunk, { recursive: true, force: true });
  }

  // 3. stop-quality.cjs cross-session cache toggle & redacted failure tail in .scratch/last-gate.log
  const tmpStop = fs.mkdtempSync(path.join(os.tmpdir(), 'aac-stop-v662-'));
  const countPath = path.join(os.tmpdir(), `aac-stop-v662-count-${process.pid}-${Date.now()}.txt`);
  try {
    const git = (...args) => execFileSync('git', args, {
      cwd: tmpStop,
      env: { ...process.env, GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@t.test', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@t.test' },
    });
    git('init', '-q');
    fs.writeFileSync(path.join(tmpStop, 'count.mjs'), `import fs from 'node:fs'; const n = fs.existsSync(${JSON.stringify(countPath)}) ? Number(fs.readFileSync(${JSON.stringify(countPath)}, 'utf8')) : 0; fs.writeFileSync(${JSON.stringify(countPath)}, String(n + 1));\n`);
    fs.writeFileSync(path.join(tmpStop, 'package.json'), JSON.stringify({ scripts: { test: 'node count.mjs' } }));
    fs.writeFileSync(path.join(tmpStop, 'index.js'), 'export const x = 1;\n');
    git('add', '.');
    git('commit', '-qm', 'init');

    fs.writeFileSync(path.join(tmpStop, 'index.js'), 'export const x = 2;\n');
    const s1 = runHook(stopHookCmd, { terminationReason: 'NO_TOOL_CALL', conversationId: 'conv-a', workspacePaths: [tmpStop] }, repoRoot, { AAC_STOP_CACHE_CROSS_SESSION: '1' });
    assert.equal(s1.decision, 'allow');
    assert.equal(fs.readFileSync(countPath, 'utf8'), '1');

    const s2 = runHook(stopHookCmd, { terminationReason: 'NO_TOOL_CALL', conversationId: 'conv-b', workspacePaths: [tmpStop] }, repoRoot, { AAC_STOP_CACHE_CROSS_SESSION: '1' });
    assert.equal(s2.decision, 'allow');
    assert.equal(fs.readFileSync(countPath, 'utf8'), '1', 'Cross-session cache must reuse passing snapshot across conversation IDs');

    const secretToken = 'gh' + 'p_' + '1234567890abcdefghij123456';
    fs.writeFileSync(path.join(tmpStop, 'package.json'), JSON.stringify({
      scripts: { test: `node -e "process.stderr.write('BOOM token=${secretToken}'); process.exit(1)"` },
    }));
    const failed = runHook(stopHookCmd, { terminationReason: 'NO_TOOL_CALL', conversationId: 'conv-c', workspacePaths: [tmpStop] }, repoRoot);
    assert.equal(failed.decision, 'continue');
    assert.match(failed.reason, /\.scratch\/last-gate\.log/);
    assert.ok(!failed.reason.includes('BOOM'), 'Stop reason must never echo raw gate output');
    const tail = fs.readFileSync(path.join(tmpStop, '.scratch', 'last-gate.log'), 'utf8');
    assert.match(tail, /BOOM/);
    assert.match(tail, /<REDACTED:github-token>/);
    assert.ok(!tail.includes(secretToken), 'Failure tail log must redact secret literals');
  } finally {
    fs.rmSync(tmpStop, { recursive: true, force: true });
    fs.rmSync(countPath, { force: true });
  }
});

test('Harness hardening: wave/topo/numeric sorting, subdir checkpoint, and completed HANDOFF quietness', () => {
  // 1. validate-board.mjs sorts Wave 2 < Wave 10, topo deps, numeric #2 < #10, and catches bad waves
  const tmpBoard = fs.mkdtempSync(path.join(os.tmpdir(), 'aac-wave-sort-'));
  const boardScript = path.join(repoRoot, '.agents/skills/to-tickets/scripts/validate-board.mjs');
  const writeTicket = (id, status, wave, blockedBy = 'None') => {
    fs.writeFileSync(path.join(tmpBoard, `${id}.md`), [
      `# Ticket #${id}`,
      `- **Status**: \`${status}\` | **Wave**: \`${wave}\``,
      `- **Blocked by**: \`${blockedBy}\``,
      '- **Source Requirements**: REQ-001',
      '- **Source Decisions**: DEC-001',
      '## Reusable Codebase Assets',
      '## Exact File Touchpoints',
      '## Do-Not-Invent',
      '- **Verification Command**: `npm test`',
    ].join('\n'));
  };
  try {
    // Deliberately scrambled order in SPRINT.md (Wave 10 #10 before Wave 2 #2, #3 before #1)
    fs.writeFileSync(path.join(tmpBoard, 'SPRINT.md'), [
      '| Wave | Ticket | Title | Status |',
      '| :--- | :--- | :--- | :--- |',
      '| Wave 10 | [`#10`](10.md) | Later wave | `blocked` |',
      '| Wave 2 | [`#2`](2.md) | Wave 2 early | `blocked` |',
      '| Wave 2 | [`#11`](11.md) | Wave 2 later | `blocked` |',
      '| Wave 1 | [`#3`](3.md) | Wave 1 second | `ready` |',
      '| Wave 1 | [`#1`](1.md) | Wave 1 first | `ready` |',
    ].join('\n'));
    writeTicket('1', 'ready', 'Wave 1', 'None');
    writeTicket('3', 'ready', 'Wave 1', 'None');
    writeTicket('2', 'blocked', 'Wave 2', '#1');
    writeTicket('11', 'blocked', 'Wave 2', '#3');
    writeTicket('10', 'blocked', 'Wave 10', '#2');

    const next = spawnSync(process.execPath, [boardScript, path.join(tmpBoard, 'SPRINT.md'), '--next'], { encoding: 'utf8' });
    assert.equal(next.status, 0, next.stderr);
    const nextJson = JSON.parse(next.stdout);
    assert.deepEqual(nextJson.ready.map((t) => t.id), ['#1', '#3']);
    assert.deepEqual(nextJson.blocked.map((t) => t.id), ['#2', '#11', '#10']);
    assert.deepEqual(nextJson.waves.map((w) => w.wave), ['Wave 1', 'Wave 2', 'Wave 10']);

    const resume = spawnSync(process.execPath, [boardScript, path.join(tmpBoard, 'SPRINT.md'), '--resume'], { encoding: 'utf8' });
    assert.equal(resume.status, 0, resume.stderr);
    assert.deepEqual(JSON.parse(resume.stdout).candidates.map((c) => `${c.id}@${c.wave}`), ['#1@Wave 1', '#3@Wave 1']);

    // Backward wave dependency (Wave 1 blocked by Wave 2) must FAIL
    writeTicket('1', 'blocked', 'Wave 1', '#2');
    fs.writeFileSync(path.join(tmpBoard, 'SPRINT.md'), fs.readFileSync(path.join(tmpBoard, 'SPRINT.md'), 'utf8').replace('| Wave 1 | [`#1`](1.md) | Wave 1 first | `ready` |', '| Wave 1 | [`#1`](1.md) | Wave 1 first | `blocked` |'));
    const backward = spawnSync(process.execPath, [boardScript, path.join(tmpBoard, 'SPRINT.md')], { encoding: 'utf8' });
    assert.notEqual(backward.status, 0);
    assert.match(backward.stderr, /cannot depend on later-wave ticket/i);

    // Wave disagreement between board row and ticket must FAIL
    writeTicket('1', 'blocked', 'Wave 5', '#2');
    const mismatch = spawnSync(process.execPath, [boardScript, path.join(tmpBoard, 'SPRINT.md')], { encoding: 'utf8' });
    assert.notEqual(mismatch.status, 0);
    assert.match(mismatch.stderr, /wave 'Wave 5' disagrees with its board row 'Wave 1'/i);
  } finally {
    fs.rmSync(tmpBoard, { recursive: true, force: true });
  }

  // 2. checkpoint.mjs works from subdirectory and excludes ephemeral hook logs
  const checkpointScript = path.join(repoRoot, '.agents/skills/handoff/scripts/checkpoint.mjs');
  const tmpCp = fs.mkdtempSync(path.join(os.tmpdir(), 'aac-cp-sub-'));
  try {
    const git = (...args) => execFileSync('git', args, {
      cwd: tmpCp,
      env: { ...process.env, GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@t.test', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@t.test' },
    });
    git('init', '-q');
    fs.mkdirSync(path.join(tmpCp, 'nested', 'dir'), { recursive: true });
    fs.writeFileSync(path.join(tmpCp, 'nested', 'dir', 'a.js'), 'export const a = 1;\n');
    git('add', '.');
    git('commit', '-qm', 'init');

    const snap = spawnSync(process.execPath, [checkpointScript], { cwd: path.join(tmpCp, 'nested', 'dir'), encoding: 'utf8' });
    assert.equal(snap.status, 0, snap.stderr);
    const id = snap.stdout.trim();
    assert.match(id, /^v1:[a-f0-9]{64}$/);

    // Write unignored ephemeral hook logs -> snapshot must stay CURRENT
    fs.mkdirSync(path.join(tmpCp, '.scratch'), { recursive: true });
    fs.writeFileSync(path.join(tmpCp, '.scratch', 'last-gate.log'), 'gate=test\n');
    fs.writeFileSync(path.join(tmpCp, '.scratch', 'hook-audit.jsonl'), '{"hook":"x"}\n');
    const check = spawnSync(process.execPath, [checkpointScript, id], { cwd: path.join(tmpCp, 'nested', 'dir'), encoding: 'utf8' });
    assert.equal(check.status, 0, check.stderr);
    assert.equal(check.stdout.trim(), 'CURRENT');
  } finally {
    fs.rmSync(tmpCp, { recursive: true, force: true });
  }

  // 3. SessionStart stays quiet on completed HANDOFF.md even when SPRINT.md is absent
  const hooks = JSON.parse(fs.readFileSync(hooksJsonPath, 'utf8'));
  const sessionHookCmd = hooks['lifecycle-session-bootstrap'].SessionStart[0].command;
  const tmpDone = fs.mkdtempSync(path.join(os.tmpdir(), 'aac-handoff-done-'));
  try {
    fs.mkdirSync(path.join(tmpDone, '.agents', 'memory', 'sprint'), { recursive: true });
    fs.writeFileSync(path.join(tmpDone, '.agents', 'memory', 'sprint', 'HANDOFF.md'), '# Session Handoff\n- **Next action**: Complete.\n');
    assert.deepEqual(runHook(sessionHookCmd, { workspacePaths: [tmpDone] }, repoRoot).injectSteps, []);
  } finally {
    fs.rmSync(tmpDone, { recursive: true, force: true });
  }
});

test('polyglot-token-harness: harness-config, polyglot rules, post-command, post-edit, Stop doom-loop/arch, and README drift', () => {
  const hooks = JSON.parse(fs.readFileSync(hooksJsonPath, 'utf8'));
  const postCmdHook = hooks['post-command-output-filter'].PostToolUse[0].hooks[0].command;
  const postEditHook = hooks['post-edit-backpressure'].PostToolUse[0].hooks[0].command;
  const stopHookCmd = hooks['quality-gate-stop-sensor'].Stop[0].command;

  // 1. harness-config.cjs & polyglot policy-rules.cjs
  const tmpCfg = fs.mkdtempSync(path.join(os.tmpdir(), 'aac-harness-cfg-'));
  try {
    const checkScript = `
      const assert = require('node:assert/strict');
      const fs = require('node:fs');
      const path = require('node:path');
      const hc = require(${JSON.stringify(path.join(repoRoot, '.agents/harness-config.cjs'))});
      const pr = require(${JSON.stringify(path.join(repoRoot, '.agents/policy-rules.cjs'))});
      const dir = ${JSON.stringify(tmpCfg)};

      // Absent config returns defaults
      assert.deepEqual(hc.loadHarnessConfig(dir), hc.defaultHarnessConfig());

      // Malformed JSON, unknown key, prototype key, traversal exemptFiles fail closed
      const cfgPath = path.join(dir, '.agents', 'harness.json');
      fs.mkdirSync(path.dirname(cfgPath), { recursive: true });
      for (const bad of [
        '{ bad json',
        JSON.stringify({ version: 3 }),
        JSON.stringify({ version: 1, extra: true }),
        '{"version":1,"syntax":{"__proto__":["echo"]}}',
        JSON.stringify({ version: 1, exemptFiles: ['../escape.js'] }),
        JSON.stringify({ version: 1, exemptFiles: ['/abs/file.js'] }),
      ]) {
        fs.writeFileSync(cfgPath, bad);
        assert.throws(() => hc.loadHarnessConfig(dir), /Invalid harness\\.json/);
      }

      // Valid config works and exempts declared file
      fs.writeFileSync(cfgPath, JSON.stringify({ version: 1, exemptFiles: ['fixtures/corpus.js'], stop: { maxRetries: 2 } }));
      const loaded = hc.loadHarnessConfig(dir);
      assert.equal(hc.isExemptFromConfig('fixtures/corpus.js', dir, loaded), true);
      assert.equal(hc.isExemptFromConfig('src/app.js', dir, loaded), false);

      // Expanded polyglot secrets (non-echoing)
      for (const [id, secret] of [
        ['openai-key', 'sk-' + 'proj-' + '1234567890abcdefghijklmnop'],
        ['anthropic-key', 'sk-' + 'ant-api03-' + '1234567890abcdefghijklmnop'],
        ['github-pat', 'github_' + 'pat_' + '1234567890abcdefghijklmnopqrstuv'],
        ['npm-token', 'npm_' + '1234567890abcdefghijklmnopqrstuvwxyz12'],
        ['pypi-token', 'pypi-' + 'a'.repeat(52)],
        ['hf-token', 'hf_' + '1234567890abcdefghijklmnopqrstuvwxyz'],
        ['private-key', '-----BEGIN ENCRYPTED ' + 'PRIVATE KEY-----'],
      ]) {
        assert.ok(pr.matchSecretRules(secret).includes(id), 'Expected secret rule ' + id);
        assert.ok(!pr.redactText(secret).includes(secret), 'Must redact ' + id);
      }

      // Polyglot mocks & stubs
      for (const snippet of [
        'mockRepo := NewRepo()',
        'mock_db = {}',
        'let mock_users = vec![];',
        'todo!()',
        'unimplemented!()',
        'TODO("implement later")',
        'throw new NotImplementedException("x");',
        "throw new LogicException('TODO');",
      ]) {
        assert.equal(pr.hasSyntheticDataViolation(snippet), true, 'Expected synthetic violation: ' + snippet);
      }

      // Polyglot test tampering
      for (const snippet of ${JSON.stringify(samples.poly)}) {
        assert.equal(pr.tamperingRe.test(snippet), true, 'Expected tamper match: ' + snippet);
      }

      // Hardcoded aac.test.mjs exemption removed from generic rule
      assert.equal(pr.isDocOrExample('tests/aac.test.mjs'), false);
    `;
    const res = spawnSync(process.execPath, ['-e', checkScript], { encoding: 'utf8' });
    assert.equal(res.status, 0, res.stderr);
  } finally {
    fs.rmSync(tmpCfg, { recursive: true, force: true });
  }

  // 2. post-command.cjs: passthrough, secret redaction even when disabled, compression + spill log + latency
  const tmpPostCmd = fs.mkdtempSync(path.join(os.tmpdir(), 'aac-post-cmd-'));
  try {
    const secret = 'sk_' + 'live_' + '9876543210fedcba9876';
    // Small clean output passes through unchanged
    assert.deepEqual(runHook(postCmdHook, { workspacePaths: [tmpPostCmd], result: 'ok\npassed 3 tests\n' }, repoRoot), {});
    // Small secret output redacted even with compression disabled
    const smallSecret = runHook(postCmdHook, { workspacePaths: [tmpPostCmd], result: `TOKEN=${secret}\n` }, repoRoot, { AAC_CMD_COMPRESS_DISABLE: '1' });
    assert.ok(smallSecret.overwriteResult.includes('<REDACTED:stripe-key>'));
    assert.equal(smallSecret.overwriteResult.includes(secret), false);
    // Large verbose output (> 200 KB) with ANSI, repeats, error line, and secret
    const repeated = Array.from({ length: 2200 }, () => `\x1b[32mPASS\x1b[0m checking module ok padding-bytes-0123456789abcdef0123456789`).join('\n');
    const bigOutput = `start run\n${repeated}\nFAIL src/billing.test.ts:42 AssertionError: expected 200 got 500\nleak=${secret}\ndone\n`;
    assert.ok(Buffer.byteLength(bigOutput, 'utf8') > 120000);
    const t0 = performance.now();
    const compressed = runHook(postCmdHook, { workspacePaths: [tmpPostCmd], result: bigOutput }, repoRoot);
    const elapsed = performance.now() - t0;
    assert.ok(elapsed < 1000, `post-command hook took ${elapsed} ms`);
    assert.ok(compressed.overwriteResult.includes('FAIL src/billing.test.ts:42'), 'Must preserve failure line');
    assert.ok(compressed.overwriteResult.includes('.scratch/last-cmd.log'));
    assert.equal(compressed.overwriteResult.includes(secret), false, 'Must never echo secret in overwriteResult');
    assert.ok(compressed.overwriteResult.length < bigOutput.length / 20, 'Must compress verbose output substantially');
    const spilledLog = fs.readFileSync(path.join(tmpPostCmd, '.scratch', 'last-cmd.log'), 'utf8');
    assert.equal(spilledLog.includes(secret), false, 'Must redact secret before spilling to .scratch/last-cmd.log');
    assert.ok(spilledLog.includes('<REDACTED:stripe-key>'));
    // Malformed stdin returns {}
    assert.deepEqual(runHookRaw(postCmdHook, '{ not json'), {});
  } finally {
    fs.rmSync(tmpPostCmd, { recursive: true, force: true });
  }

  // 3. post-edit.cjs: polyglot syntax checks + graceful skip for absent binaries + malformed stdin
  const tmpEdit = fs.mkdtempSync(path.join(os.tmpdir(), 'aac-post-edit-'));
  try {
    if (canRun('python3', ['--version'])) {
      const badPy = path.join(tmpEdit, 'bad.py');
      fs.writeFileSync(badPy, 'def broken(:\n  pass\n');
      const pyOut = runHook(postEditHook, { workspacePaths: [tmpEdit], toolCall: { args: { Path: badPy } } }, repoRoot);
      assert.match(pyOut.overwriteResult || '', /Syntax error in bad\.py/i);
      const goodPy = path.join(tmpEdit, 'good.py');
      fs.writeFileSync(goodPy, 'def ok():\n    return 1\n');
      assert.deepEqual(runHook(postEditHook, { workspacePaths: [tmpEdit], toolCall: { args: { Path: goodPy } } }, repoRoot), {});
    }
    if (canRun('gofmt', ['-h'])) {
      const badGo = path.join(tmpEdit, 'bad.go');
      fs.writeFileSync(badGo, 'package main\nfunc broken( {\n');
      const goOut = runHook(postEditHook, { workspacePaths: [tmpEdit], toolCall: { args: { Path: badGo } } }, repoRoot);
      assert.match(goOut.overwriteResult || '', /Syntax error in bad\.go/i);
    }
    if (process.platform !== 'win32' && canRun('bash', ['-c', 'exit 0'])) {
      const badSh = path.join(tmpEdit, 'bad.sh');
      fs.writeFileSync(badSh, 'if true; then echo hi\n');
      const shOut = runHook(postEditHook, { workspacePaths: [tmpEdit], toolCall: { args: { Path: badSh } } }, repoRoot);
      assert.match(shOut.overwriteResult || '', /Syntax error in bad\.sh/i);
    }
    // Missing custom configured binary skips gracefully
    fs.mkdirSync(path.join(tmpEdit, '.agents'), { recursive: true });
    fs.writeFileSync(path.join(tmpEdit, '.agents', 'harness.json'), JSON.stringify({
      version: 1,
      syntax: { '.xyz': ['definitely-not-installed-binary-xyz'] },
    }));
    const xyz = path.join(tmpEdit, 'a.xyz');
    fs.writeFileSync(xyz, 'content\n');
    assert.deepEqual(runHook(postEditHook, { workspacePaths: [tmpEdit], toolCall: { args: { Path: xyz } } }, repoRoot), {});
    // Aliased workspace root (e.g. Windows 8.3 short paths / macOS /var) stays checked; inner symlinked dir is rejected.
    const tmpAliasBase = fs.mkdtempSync(path.join(os.tmpdir(), 'aac-post-alias-'));
    try {
      const aliasRoot = path.join(tmpAliasBase, 'root-link');
      const realSub = path.join(tmpAliasBase, 'real-sub');
      const innerLink = path.join(tmpEdit, 'inner-link');
      fs.mkdirSync(realSub, { recursive: true });
      fs.writeFileSync(path.join(realSub, 'broken.json'), '{bad');
      fs.writeFileSync(path.join(tmpEdit, 'broken.json'), '{bad');
      let symlinksReady = false;
      try {
        fs.symlinkSync(tmpEdit, aliasRoot, 'dir');
        fs.symlinkSync(realSub, innerLink, 'dir');
        symlinksReady = true;
      } catch {
        // Skip symlink creation where the OS denies unprivileged symlinks.
      }
      if (symlinksReady) {
        const aliasRes = runHook(postEditHook, { workspacePaths: [aliasRoot], toolCall: { args: { Path: path.join(aliasRoot, 'broken.json') } } }, repoRoot);
        assert.match(aliasRes.overwriteResult || '', /Invalid JSON in broken\.json/i);
        const innerRes = runHook(postEditHook, { workspacePaths: [tmpEdit], toolCall: { args: { Path: path.join(innerLink, 'broken.json') } } }, repoRoot);
        assert.deepEqual(innerRes, {});
      }
    } finally {
      fs.rmSync(tmpAliasBase, { recursive: true, force: true });
    }
    assert.deepEqual(runHookRaw(postEditHook, '{ bad'), {});
  } finally {
    fs.rmSync(tmpEdit, { recursive: true, force: true });
  }

  // 4. stop-quality.cjs: doom-loop circuit breaker (1 -> 2 PIVOT -> 3 allow escalate), clear on pass, corrupt state, arch gate
  const tmpStop = fs.mkdtempSync(path.join(os.tmpdir(), 'aac-stop-breaker-'));
  try {
    spawnSync('git', ['init'], { cwd: tmpStop });
    fs.writeFileSync(path.join(tmpStop, 'package.json'), JSON.stringify({
      scripts: { test: 'node -e "process.stderr.write(\'boom-constant\'); process.exit(1)"' },
    }));
    fs.writeFileSync(path.join(tmpStop, 'app.js'), 'export const x = 1;\n');
    spawnSync('git', ['add', '.'], { cwd: tmpStop });
    spawnSync('git', ['commit', '-m', 'init'], {
      cwd: tmpStop,
      env: { ...process.env, GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@t.test', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@t.test' },
    });
    fs.writeFileSync(path.join(tmpStop, 'app.js'), 'export const x = 2;\n');

    const payload = { terminationReason: 'NO_TOOL_CALL', continuationActive: false, workspacePaths: [tmpStop], conversationId: 'conv-breaker' };
    const r1 = runHook(stopHookCmd, payload, repoRoot);
    assert.equal(r1.decision, 'continue');
    assert.doesNotMatch(r1.reason, /PIVOT REQUIRED/);

    const r2 = runHook(stopHookCmd, payload, repoRoot);
    assert.equal(r2.decision, 'continue');
    assert.match(r2.reason, /PIVOT REQUIRED/);

    const r3 = runHook(stopHookCmd, payload, repoRoot);
    assert.equal(r3.decision, 'allow');
    assert.match(r3.reason || '', /Escalated/i);

    // Passing check clears retry streak; corrupt state resets cleanly
    fs.writeFileSync(path.join(tmpStop, '.scratch', 'hook-state.json'), '{ corrupt');
    fs.writeFileSync(path.join(tmpStop, 'package.json'), JSON.stringify({ scripts: { test: 'node -e "process.exit(0)"' } }));
    assert.equal(runHook(stopHookCmd, payload, repoRoot).decision, 'allow');

    // Optional arch gate fails Stop when command exits non-zero
    fs.mkdirSync(path.join(tmpStop, '.agents'), { recursive: true });
    fs.writeFileSync(path.join(tmpStop, '.agents', 'harness.json'), JSON.stringify({
      version: 1,
      arch: [[process.execPath, '-e', 'process.exit(1)']],
    }));
    const archFail = runHook(stopHookCmd, payload, repoRoot);
    assert.equal(archFail.decision, 'continue');
    assert.match(archFail.reason, /arch-1/);

    // Malformed .agents/harness.json fails closed
    fs.writeFileSync(path.join(tmpStop, '.agents', 'harness.json'), '{ broken');
    const cfgFail = runHook(stopHookCmd, payload, repoRoot);
    assert.equal(cfgFail.decision, 'continue');
    assert.match(cfgFail.reason, /Invalid harness\.json/);
  } finally {
    fs.rmSync(tmpStop, { recursive: true, force: true });
  }

  // 5. README subagent model tiers match frontmatter
  const readme = fs.readFileSync(path.join(repoRoot, 'README.md'), 'utf8');
  assert.match(readme, /\|\s*`implementation-reviewer`\s*\|\s*`inherit`\s*\|/);
  assert.match(readme, /\|\s*`adversarial-reviewer`\s*\|\s*`pro`\s*\|/);
  assert.match(readme, /\|\s*`security-auditor`\s*\|\s*`pro`\s*\|/);
  assert.match(readme, /\|\s*`architecture-planner`\s*\|\s*`pro`\s*\|/);
});

test('v6.7.0 deep audit regressions: uninstall hook cleanup, CWD shadowing, git-guard, secret exemptions, post-command, checkpoint, scan-repo, brief, and STATE locks', () => {
  const hooks = JSON.parse(fs.readFileSync(hooksJsonPath, 'utf8'));
  const gitHookCmd = hookCommand(hooks, 'git-destructive-guard');
  const postCmdHook = hooks['post-command-output-filter'].PostToolUse[0].hooks[0].command;
  const stopHookCmd = hooks['quality-gate-stop-sensor'].Stop[0].command;
  const checkpointScript = path.join(repoRoot, '.agents/skills/handoff/scripts/checkpoint.mjs');
  const scanRepoScript = path.join(repoRoot, '.agents/skills/index-project/scripts/scan-repo.mjs');

  // 1. Uninstall removes .agents/hooks.json completely when no custom hooks exist
  const tmpUninstall = fs.mkdtempSync(path.join(os.tmpdir(), 'aac-uninstall-hooks-'));
  try {
    execFileSync(process.execPath, [cliPath, 'init', '--target', tmpUninstall], { encoding: 'utf8' });
    assert.equal(fs.existsSync(path.join(tmpUninstall, '.agents', 'hooks.json')), true);
    execFileSync(process.execPath, [cliPath, 'uninstall', '--target', tmpUninstall], { encoding: 'utf8' });
    assert.equal(fs.existsSync(path.join(tmpUninstall, '.agents', 'hooks.json')), false, 'uninstall must remove .agents/hooks.json when only AAC hooks remain');
  } finally {
    fs.rmSync(tmpUninstall, { recursive: true, force: true });
  }

  // 2. Native hook origin, rather than the order of mounts, selects the runtime.
  const tmpShadow = fs.mkdtempSync(path.join(os.tmpdir(), 'aac-cwd-shadow-'));
  try {
    const decoyCwd = path.join(tmpShadow, 'decoy');
    const ws = path.join(tmpShadow, 'ws');
    fs.mkdirSync(path.join(decoyCwd, '.agents'), { recursive: true });
    fs.mkdirSync(path.join(ws, '.agents'), { recursive: true });
    fs.writeFileSync(path.join(decoyCwd, '.agents/git-guard.cjs'), "module.exports = () => ({ decision: 'allow', shadowed: true });\n");
    fs.copyFileSync(path.join(repoRoot, '.agents', 'run-hook.cjs'), path.join(ws, '.agents', 'run-hook.cjs'));
    fs.copyFileSync(path.join(repoRoot, '.agents', 'git-guard.cjs'), path.join(ws, '.agents', 'git-guard.cjs'));
    fs.copyFileSync(path.join(repoRoot, '.agents', 'policy-rules.cjs'), path.join(ws, '.agents', 'policy-rules.cjs'));
    const payload = { workspacePaths: [decoyCwd, ws], toolCall: { args: { CommandLine: 'git push origin main' } } };
    assert.equal(runHook(gitHookCmd, payload, ws).decision, 'deny', 'A missing guard dependency must deny');
    for (const name of ['bounded-file.cjs', 'hook-context.cjs', 'sprint-state.cjs']) {
      fs.copyFileSync(path.join(repoRoot, '.agents', name), path.join(ws, '.agents', name));
    }
    const out = runHook(gitHookCmd, payload, ws);
    assert.equal(out.decision, 'force_ask', 'hook must load the runtime beside its configuration');
  } finally {
    fs.rmSync(tmpShadow, { recursive: true, force: true });
  }

  // 3. git-guard.cjs quote-aware splitting & closed wrapper/command bypasses
  for (const blocked of [
    'sh -lc "git reset --hard"',
    'powershell -Command "git reset --hard"',
    'cmd /c git reset --hard',
    'eval "git reset --hard"',
    'xargs git reset --hard',
    'git branch -df main',
    'git reset --merge',
    'git checkout -f',
    'git checkout .',
    'git switch --discard-changes main',
    'git stash clear',
    'git push origin :refs/tags/v6.6.2',
  ]) {
    assert.equal(runHook(gitHookCmd, { toolCall: { args: { CommandLine: blocked } } }).decision, 'force_ask', `Expected 'force_ask' for: ${blocked}`);
  }
  assert.equal(runHook(gitHookCmd, { toolCall: { args: { CommandLine: 'echo "foo; git push origin main"' } } }).decision, 'allow', 'Quoted semicolon inside echo must not false-positive');

  // 4. policy-rules.cjs scans secrets in active configs & catches new secrets/tamper patterns without TODO(name) false positives
  const secretTest = `
    const assert = require('node:assert/strict');
    const pr = require(${JSON.stringify(path.join(repoRoot, '.agents/policy-rules.cjs'))});
    for (const file of ['package.json', '.agents/hooks.json', '.agents/harness.json']) {
      const res = pr.evaluateWriteGuard({ toolCall: { args: { TargetFile: file, CodeContent: '{"k":"' + 'ghp_' + '1234567890abcdefghij123456"}' } } });
      assert.equal(res.decision, 'force_ask', 'Must force_ask on secrets inside ' + file);
    }
    for (const [id, val] of [
      ['sendgrid-key', 'SG.' + 'abcdefghijklmnopqrstuv.' + '1234567890abcdefghijklmnopqrstuvwxyz012345'],
      ['slack-webhook', 'https://hooks.slack.com/services/' + 'T00000000/B00000000/XXXXXXXXXXXXXXXXXXXXXXXX'],
      ['discord-webhook', 'https://discord.com/api/webhooks/' + '123456789012345678/abcdefghijklmnopqrstuvwxyz12345678901234'],
      ['twilio-sid', 'AC' + '1234567890abcdef1234567890abcdef'],
      ['slack-token', 'xoxe-' + '1-123456789012-123456789012-abcd'],
    ]) {
      assert.ok(pr.matchSecretRules(val).includes(id), 'Expected secret rule ' + id);
    }
    for (const tamper of ${JSON.stringify(samples.other)}) {
      const res = pr.evaluateWriteGuard({ toolCall: { args: { TargetFile: 'src/a.test.ts', CodeContent: tamper } } });
      assert.equal(res.decision, 'ask', 'Expected test-tamper catch for ' + tamper);
    }
    assert.equal(pr.evaluateWriteGuard({ toolCall: { args: { TargetFile: 'src/a.ts', CodeContent: '// TODO(rafael): review later' } } }).decision, 'allow');
  `;
  const secretRes = spawnSync(process.execPath, ['-e', secretTest], { encoding: 'utf8' });
  assert.equal(secretRes.status, 0, secretRes.stderr);

  // 5. post-command.cjs: single-line JSON never inflated, exploration find passes through, spill root matches cwd
  const tmpPc = fs.mkdtempSync(path.join(os.tmpdir(), 'aac-postcmd-v663-'));
  try {
    const wsA = path.join(tmpPc, 'wsA');
    const wsB = path.join(tmpPc, 'wsB');
    fs.mkdirSync(wsA, { recursive: true });
    fs.mkdirSync(wsB, { recursive: true });
    const oneLine = JSON.stringify({ items: Array.from({ length: 2000 }, (_, i) => ({ id: i, text: 'hello world padding payload' })) });
    assert.ok(Buffer.byteLength(oneLine, 'utf8') > 65536, 'Oversize JSON fixture must exceed 64 KB passthrough limit');
    const oneLineOut = runHook(postCmdHook, { workspacePaths: [wsA, wsB], cwd: wsB, result: oneLine }, repoRoot);
    assert.ok(oneLineOut.overwriteResult && oneLineOut.overwriteResult.length < oneLine.length, 'Single-line JSON > 64 KB must compress, never inflate');
    assert.equal(fs.existsSync(path.join(wsB, '.scratch', 'last-cmd.log')), true, 'Spill log must land in cwd-matched workspace wsB');
    assert.equal(fs.existsSync(path.join(wsA, '.scratch', 'last-cmd.log')), false, 'Spill log must not leak into wsA');
    const findOut = Array.from({ length: 120 }, (_, i) => `./src/file-${i}.ts`).join('\n');
    assert.deepEqual(runHook(postCmdHook, { workspacePaths: [wsA], toolCall: { args: { CommandLine: 'find src -type f' } }, result: findOut }, repoRoot), {}, 'Moderate find output must pass through');
  } finally {
    fs.rmSync(tmpPc, { recursive: true, force: true });
  }

  // 6. checkpoint.mjs excludes .scratch/last-cmd.log and .scratch/hook-state.json
  const tmpCp = fs.mkdtempSync(path.join(os.tmpdir(), 'aac-cp-v663-'));
  try {
    const git = (...args) => execFileSync('git', args, {
      cwd: tmpCp,
      env: { ...process.env, GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@t.test', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@t.test' },
    });
    git('init', '-q');
    fs.writeFileSync(path.join(tmpCp, 'a.js'), 'export const a = 1;\n');
    git('add', '.');
    git('commit', '-qm', 'init');
    const id = spawnSync(process.execPath, [checkpointScript], { cwd: tmpCp, encoding: 'utf8' }).stdout.trim();
    fs.mkdirSync(path.join(tmpCp, '.scratch'), { recursive: true });
    fs.writeFileSync(path.join(tmpCp, '.scratch', 'last-cmd.log'), 'log\n');
    fs.writeFileSync(path.join(tmpCp, '.scratch', 'hook-state.json'), '{}');
    assert.equal(spawnSync(process.execPath, [checkpointScript, id], { cwd: tmpCp, encoding: 'utf8' }).stdout.trim(), 'CURRENT');
  } finally {
    fs.rmSync(tmpCp, { recursive: true, force: true });
  }

  // 7. stop-quality.cjs stop.verifyMarkdown triggers verification on markdown-only edits
  const tmpMd = fs.mkdtempSync(path.join(os.tmpdir(), 'aac-stop-md-'));
  try {
    const git = (...args) => execFileSync('git', args, {
      cwd: tmpMd,
      env: { ...process.env, GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@t.test', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@t.test' },
    });
    git('init', '-q');
    fs.mkdirSync(path.join(tmpMd, '.agents'), { recursive: true });
    fs.writeFileSync(path.join(tmpMd, '.agents', 'harness.json'), JSON.stringify({ version: 1, stop: { verifyMarkdown: true } }));
    fs.writeFileSync(path.join(tmpMd, 'package.json'), JSON.stringify({ scripts: { test: 'node -e "process.exit(1)"' } }));
    fs.writeFileSync(path.join(tmpMd, 'README.md'), '# init\n');
    git('add', '.');
    git('commit', '-qm', 'init');
    fs.writeFileSync(path.join(tmpMd, 'README.md'), '# updated\n');
    const mdRes = runHook(stopHookCmd, { terminationReason: 'NO_TOOL_CALL', continuationActive: false, workspacePaths: [tmpMd] }, repoRoot);
    assert.equal(mdRes.decision, 'continue', 'stop.verifyMarkdown=true must run checks on markdown-only changes');
  } finally {
    fs.rmSync(tmpMd, { recursive: true, force: true });
  }

  // 8. scan-repo.mjs detects polyglot ecosystems matching stop-quality.cjs
  const tmpScan = fs.mkdtempSync(path.join(os.tmpdir(), 'aac-scan-poly-'));
  try {
    fs.writeFileSync(path.join(tmpScan, 'go.work'), 'go 1.22\n');
    fs.writeFileSync(path.join(tmpScan, 'uv.lock'), '');
    fs.writeFileSync(path.join(tmpScan, 'pyproject.toml'), '[tool.ruff]\n[tool.mypy]\n');
    fs.writeFileSync(path.join(tmpScan, 'pom.xml'), '<project/>');
    fs.writeFileSync(path.join(tmpScan, 'composer.json'), JSON.stringify({ scripts: { test: 'phpunit' } }));
    fs.writeFileSync(path.join(tmpScan, 'Gemfile'), 'source "https://rubygems.org"\n');
    fs.writeFileSync(path.join(tmpScan, 'App.csproj'), '<Project/>');
    const scanOut = JSON.parse(execFileSync(process.execPath, [scanRepoScript, '--root', tmpScan, '--json'], { encoding: 'utf8' }));
    for (const cmd of ['go test ./...', 'uv run pytest', 'uv run ruff check .', 'uv run mypy .', 'mvn test', 'composer test', 'bundle exec rake test', 'dotnet test']) {
      assert.ok([...scanOut.commands.test, ...scanOut.commands.lint, ...scanOut.commands.analyze].includes(cmd), `scan-repo.mjs missing command: ${cmd}`);
    }
  } finally {
    fs.rmSync(tmpScan, { recursive: true, force: true });
  }

  // 9. validate-board.mjs --brief=#02 emits anti-drift brief with upstream Downstream Contracts and nextPendingStep
  const tmpBrief = fs.mkdtempSync(path.join(os.tmpdir(), 'aac-brief-'));
  try {
    const boardScript = path.join(repoRoot, '.agents/skills/to-tickets/scripts/validate-board.mjs');
    fs.mkdirSync(path.join(tmpBrief, 'tickets'), { recursive: true });
    fs.writeFileSync(path.join(tmpBrief, 'tickets', '01-base.md'), [
      '# Ticket #01: Base Contract',
      '- **Wave**: `Wave 1` | **Size**: `S` | **Risk Tier**: `Tier 1`',
      '- **Status**: `done`',
      '- **Blocked by**: `None`',
      '- **Source Requirements**: `REQ-001` | **Source Decisions**: `DEC-001`',
      '## 1. Outcome, Scope & Non-Goals',
      '- **Demoable Outcome**: Export helper',
      '## 2. Reusable Codebase Assets',
      '- **Verification Command**: `npm test`',
      '## 6. Completion Proof & Downstream Contracts',
      '- **Downstream Contracts**: `src/auth.ts:verifyToken(jwt)` and env `AUTH_ISSUER`.',
    ].join('\n'));
    fs.writeFileSync(path.join(tmpBrief, 'tickets', '02-route.md'), [
      '# Ticket #02: Protected Route',
      '- **Wave**: `Wave 2` | **Size**: `S` | **Risk Tier**: `Tier 2`',
      '- **Status**: `in-progress`',
      '- **Blocked by**: `#01`',
      '- **Source Requirements**: `REQ-002` | **Source Decisions**: `DEC-001`',
      '## 1. Outcome, Scope & Non-Goals',
      '- **Demoable Outcome**: Protect billing endpoint',
      '- **Out of Scope / Do-Not-Touch**: Do not touch `src/legacy/`',
      '## 2. Ordered Execution Steps',
      '- [x] Step 1: Add middleware',
      '- [ ] Step 2: Add 401/403 tests',
      '## 3. Reusable Codebase Assets',
      '### Exact File Touchpoints',
      '| Action | File Path | Symbols / Exports | Responsibility |',
      '| :--- | :--- | :--- | :--- |',
      '| `MODIFY` | `src/routes/billing.ts` | `billingRouter` | Attach auth middleware |',
      '## 5. Do-Not-Invent Guards & Acceptance Criteria',
      '- **Do-Not-Invent**: Never trust client-supplied `tenantId`',
      '- **Verification Command**: `npm test`',
    ].join('\n'));
    fs.writeFileSync(path.join(tmpBrief, 'SPRINT.md'), [
      '# Sprint Board: Brief Test',
      '| Wave | Ticket | Title | Status |',
      '| :--- | :--- | :--- | :---: |',
      '| `Wave 1` | [`#01`](tickets/01-base.md) | Base Contract | `done` |',
      '| `Wave 2` | [`#02`](tickets/02-route.md) | Protected Route | `in-progress` |',
    ].join('\n'));

    const briefRes = spawnSync(process.execPath, [boardScript, path.join(tmpBrief, 'SPRINT.md'), '--brief=#02'], { encoding: 'utf8' });
    assert.equal(briefRes.status, 0, briefRes.stderr);
    const brief = JSON.parse(briefRes.stdout);
    assert.equal(brief.id, '#02');
    assert.equal(brief.status, 'in-progress');
    assert.equal(brief.doneSteps, 1);
    assert.equal(brief.totalSteps, 2);
    assert.match(brief.nextPendingStep, /Step 2: Add 401\/403 tests/);
    assert.match(brief.outOfScope, /src\/legacy/);
    assert.match(brief.doNotInvent, /tenantId/);
    assert.deepEqual(brief.pendingBlockers, []);
    assert.equal(brief.upstreamContracts[0].id, '#01');
    assert.match(brief.upstreamContracts[0].contracts, /verifyToken/);
    assert.deepEqual(brief.touchpoints, ['MODIFY src/routes/billing.ts']);
  } finally {
    fs.rmSync(tmpBrief, { recursive: true, force: true });
  }

  // 11. STATE.json immutable lock check (--check-locks), strict done gate, EARS validation, --brief, and SessionStart recitation
  const tmpState = fs.mkdtempSync(path.join(os.tmpdir(), 'aac-state-lock-'));
  try {
    const boardScript = path.join(repoRoot, '.agents/skills/to-tickets/scripts/validate-board.mjs');
    const sessionHookCmd = hooks['lifecycle-session-bootstrap'].SessionStart[0].command;
    const sprintDir = path.join(tmpState, '.agents', 'memory', 'sprint');
    fs.mkdirSync(sprintDir, { recursive: true });
    const git = (...args) => execFileSync('git', args, {
      cwd: tmpState,
      env: { ...process.env, GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@t.test', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@t.test' },
    });
    git('init', '-q');

    const baseState = {
      version: 1,
      feature: 'billing-auth',
      spec: '.agents/memory/specs/billing-auth.md',
      ddr: '.agents/memory/discovery/billing-auth.md',
      goal: 'Protect billing routes',
      verificationCommand: 'npm test',
      boardStatus: 'IN_PROGRESS',
      decisions: [
        { id: 'DEC-001', statement: 'Reject missing tenant_id with 403', rejected: 'Default tenant fallback', appliesTo: ['#01', '#02'], locked: true },
      ],
      tickets: [
        {
          id: '#01',
          wave: 'Wave 1',
          title: 'Tenant guard helper',
          file: 'tickets/01-guard.md',
          status: 'done',
          blockedBy: [],
          outOfScope: ['src/legacy/'],
          doNotInvent: ['Never fall back to default tenant'],
          touchpoints: ['CREATE src/guard.ts'],
          steps: [{ text: 'Implement guard', done: true }, { text: 'Test 403', done: true }],
          acceptance: [{ id: 'AC-01', ears: 'WHEN tenant_id is missing, THE guard SHALL return 403.', decRefs: ['DEC-001'], passes: true, evidence: 'npm test -> exit 0', locked: true }],
          downstreamContracts: ['src/guard.ts:assertTenant(ctx)'],
          reviewVerdict: 'APPROVE',
          commitSha: 'abc1234',
        },
        {
          id: '#02',
          wave: 'Wave 2',
          title: 'Billing endpoint',
          file: 'tickets/02-billing.md',
          status: 'in-progress',
          blockedBy: ['#01'],
          outOfScope: ['src/admin/'],
          doNotInvent: ['No mock invoices'],
          touchpoints: ['MODIFY src/billing.ts'],
          steps: [{ text: 'Wire assertTenant', done: true }, { text: 'Add 401/403 tests', done: false }],
          acceptance: [{ id: 'AC-02', ears: 'WHEN user lacks tenant access, THE API SHALL return 403.', decRefs: ['DEC-001'], passes: false, evidence: '', locked: true }],
          downstreamContracts: [],
          reviewVerdict: null,
          commitSha: null,
        },
      ],
    };
    const stateFile = path.join(sprintDir, 'STATE.json');
    fs.writeFileSync(stateFile, JSON.stringify(baseState, null, 2));
    git('add', '.');
    git('commit', '-qm', 'baseline state');

    // Valid baseline passes including --check-locks
    assert.equal(spawnSync(process.execPath, [boardScript, stateFile, '--check-locks'], { cwd: tmpState, encoding: 'utf8' }).status, 0);

    // --brief=#02 pulls locked decisions, EARS acceptance, upstream contracts, and nextPendingStep
    const sBrief = JSON.parse(execFileSync(process.execPath, [boardScript, stateFile, '--brief=#02'], { cwd: tmpState, encoding: 'utf8' }));
    assert.equal(sBrief.lockedDecisions[0].id, 'DEC-001');
    assert.equal(sBrief.acceptance[0].ears, 'WHEN user lacks tenant access, THE API SHALL return 403.');
    assert.equal(sBrief.upstreamContracts[0].contract, 'src/guard.ts:assertTenant(ctx)');
    assert.equal(sBrief.nextPendingStep, 'Add 401/403 tests');

    // SessionStart recites active ticket cleanly (<= 320 chars)
    const reciteOut = JSON.stringify(runHook(sessionHookCmd, { workspacePaths: [tmpState] }, repoRoot));
    assert.match(reciteOut, /Active #02 \(in-progress\) \| Steps 1\/2 \| Locked DEC 1 \| Next: Add 401\/403 tests/);

    // Fake done without evidence or reviewVerdict MUST fail
    const fakeDone = structuredClone(baseState);
    fakeDone.tickets[1].status = 'done';
    fakeDone.tickets[1].steps[1].done = true;
    fakeDone.tickets[1].acceptance[0].passes = true;
    fakeDone.tickets[1].acceptance[0].evidence = 'pending';
    fs.writeFileSync(stateFile, JSON.stringify(fakeDone, null, 2));
    const fakeDoneRes = spawnSync(process.execPath, [boardScript, stateFile], { cwd: tmpState, encoding: 'utf8' });
    assert.notEqual(fakeDoneRes.status, 0, 'done ticket with placeholder evidence/missing verdict must fail');
    assert.match(fakeDoneRes.stderr, /missing concrete evidence/);
    assert.match(fakeDoneRes.stderr, /reviewVerdict/);

    // Silently softening a locked decision or EARS acceptance MUST fail --check-locks
    const tampered = structuredClone(baseState);
    tampered.decisions[0].statement = 'Maybe allow default tenant';
    tampered.tickets[1].acceptance[0].ears = 'WHEN user lacks access, THE API SHALL log a warning.';
    fs.writeFileSync(stateFile, JSON.stringify(tampered, null, 2));
    const lockRes = spawnSync(process.execPath, [boardScript, stateFile, '--check-locks'], { cwd: tmpState, encoding: 'utf8' });
    assert.notEqual(lockRes.status, 0, '--check-locks must catch softened locked decision and EARS criterion');
    assert.match(lockRes.stderr, /Locked decision DEC-001/);
    assert.match(lockRes.stderr, /Locked acceptance #02\/AC-02/);

    // Completed STATE.json keeps SessionStart quiet
    const doneState = structuredClone(baseState);
    doneState.boardStatus = 'DONE';
    doneState.tickets[1].status = 'done';
    fs.writeFileSync(stateFile, JSON.stringify(doneState, null, 2));
    assert.deepEqual(runHook(sessionHookCmd, { workspacePaths: [tmpState] }, repoRoot).injectSteps, []);
  } finally {
    fs.rmSync(tmpState, { recursive: true, force: true });
  }
});

test('v6.7.2 live sprint status guard: post-edit nudge, Stop drift/mismatch/fake-done gates, legacy SessionStart, and mandatory spec/ticket rules', () => {
  const hooks = JSON.parse(fs.readFileSync(hooksJsonPath, 'utf8'));
  const postEditHook = hooks['post-edit-backpressure'].PostToolUse[0].hooks[0].command;
  const stopHookCmd = hooks['quality-gate-stop-sensor'].Stop[0].command;
  const sessionHookCmd = hooks['lifecycle-session-bootstrap'].SessionStart[0].command;

  // 1. Constitution & git-and-context rule enforce /grill-me / audit -> spec/ticket chain & live status transitions
  const agentsMd = fs.readFileSync(path.join(repoRoot, 'AGENTS.md'), 'utf8');
  assert.ok(Buffer.byteLength(agentsMd, 'utf8') < 3500, 'AGENTS.md must stay under 3500 bytes');
  assert.match(agentsMd, /\/grill-me.*audit.*to-spec.*to-tickets/i);
  assert.match(agentsMd, /`in-progress` before first edit.*`in-review` before verify/i);
  const gitRule = fs.readFileSync(path.join(repoRoot, '.agents/rules/git-and-context.md'), 'utf8');
  assert.match(gitRule, /Mandatory Spec & Ticket Chain/);
  assert.match(gitRule, /Live Ticket Status Transitions/);
  const implSkill = fs.readFileSync(path.join(repoRoot, '.agents/skills/implement/SKILL.md'), 'utf8');
  assert.match(implSkill, /STATE\.json.*SPRINT\.md.*tickets/);

  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'aac-sprint-guard-'));
  try {
    const sprintDir = path.join(tmp, '.agents', 'memory', 'sprint');
    fs.mkdirSync(sprintDir, { recursive: true });
    const git = (...args) => execFileSync('git', args, {
      cwd: tmp,
      env: { ...process.env, GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@t.test', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@t.test' },
    });
    git('init', '-q');
    fs.writeFileSync(path.join(tmp, 'package.json'), JSON.stringify({ scripts: { test: 'node -e "process.exit(0)"' } }));
    fs.writeFileSync(path.join(tmp, 'app.js'), 'export const v = 1;\n');
    const statePath = path.join(sprintDir, 'STATE.json');
    const boardPath = path.join(sprintDir, 'SPRINT.md');
    const progressPath = path.join(sprintDir, 'PROGRESS.md');
    const state = {
      version: 1,
      feature: 'demo',
      boardStatus: 'READY',
      decisions: [],
      tickets: [
        {
          id: '#01',
          wave: 'Wave 1',
          title: 'First slice',
          file: 'tickets/01-first.md',
          status: 'ready',
          blockedBy: [],
          steps: [{ text: 'Implement app.js', done: false }],
          acceptance: [{ id: 'AC-01', ears: 'WHEN called, THE app SHALL return 2.', passes: false, evidence: '', locked: true }],
          reviewVerdict: null,
        },
      ],
    };
    fs.writeFileSync(statePath, JSON.stringify(state, null, 2));
    fs.writeFileSync(boardPath, '| Ticket | Title | Status |\n| --- | --- | --- |\n| [`#01`](tickets/01-first.md) | First slice | `ready` |\n');
    fs.writeFileSync(progressPath, '# Sprint Progress\n');
    git('add', '.');
    git('commit', '-qm', 'init');

    // 2. Edit code while ticket #01 is still ready -> post-edit warns & Stop blocks
    const appPath = path.join(tmp, 'app.js');
    fs.writeFileSync(appPath, 'function broken( {\n');
    const bothRes = runHook(postEditHook, { workspacePaths: [tmp], toolCall: { args: { Path: appPath } } }, repoRoot);
    assert.match(bothRes.overwriteResult || '', /Syntax error in app\.js/i);
    assert.match(bothRes.overwriteResult || '', /Sprint State Guard:.*#01 ready/i);

    fs.writeFileSync(appPath, 'export const v = 2;\n');
    const stopReady = runHook(stopHookCmd, { terminationReason: 'NO_TOOL_CALL', continuationActive: false, workspacePaths: [tmp] }, repoRoot);
    assert.equal(stopReady.decision, 'continue');
    assert.match(stopReady.reason, /no ticket is in-progress\/in-review/i);

    // 3. STATE.json vs SPRINT.md mismatch -> Stop blocks
    const inProg = structuredClone(state);
    inProg.tickets[0].status = 'in-progress';
    fs.writeFileSync(statePath, JSON.stringify(inProg, null, 2));
    const stopMismatch = runHook(stopHookCmd, { terminationReason: 'NO_TOOL_CALL', continuationActive: false, workspacePaths: [tmp] }, repoRoot);
    assert.equal(stopMismatch.decision, 'continue');
    assert.match(stopMismatch.reason, /Status mismatch for #01/i);

    // 4. Synced in-progress silences post-edit, but Stop requires in-review / done / PROGRESS.md after passing gates
    fs.writeFileSync(boardPath, '| Ticket | Title | Status |\n| --- | --- | --- |\n| [`#01`](tickets/01-first.md) | First slice | `in-progress` |\n');
    assert.deepEqual(runHook(postEditHook, { workspacePaths: [tmp], toolCall: { args: { Path: appPath } } }, repoRoot), {});
    const stopNoProgress = runHook(stopHookCmd, { terminationReason: 'NO_TOOL_CALL', continuationActive: false, workspacePaths: [tmp] }, repoRoot);
    assert.equal(stopNoProgress.decision, 'continue');
    assert.match(stopNoProgress.reason, /still 'in-progress' without a PROGRESS\.md\/HANDOFF\.md update/i);

    // 5. Updating PROGRESS.md for a mid-ticket pause allows Stop cleanly
    fs.writeFileSync(progressPath, '# Sprint Progress\n| 2026-12-25 | #01 | paused | node -> 0 | none | Resume step 1 |\n');
    const stopPaused = runHook(stopHookCmd, { terminationReason: 'NO_TOOL_CALL', continuationActive: false, workspacePaths: [tmp] }, repoRoot);
    assert.equal(stopPaused.decision, 'allow', stopPaused.reason);

    // 6. Fake done without reviewVerdict/evidence is blocked by Stop
    const fakeDone = structuredClone(inProg);
    fakeDone.tickets[0].status = 'done';
    fs.writeFileSync(statePath, JSON.stringify(fakeDone, null, 2));
    fs.writeFileSync(boardPath, '| Ticket | Title | Status |\n| --- | --- | --- |\n| [`#01`](tickets/01-first.md) | First slice | `done` |\n');
    const stopFakeDone = runHook(stopHookCmd, { terminationReason: 'NO_TOOL_CALL', continuationActive: false, workspacePaths: [tmp] }, repoRoot);
    assert.equal(stopFakeDone.decision, 'continue');
    assert.match(stopFakeDone.reason, /unfinished steps|passes: true|reviewVerdict/i);

    // 7. in-review passes Stop cleanly
    const inRev = structuredClone(inProg);
    inRev.tickets[0].status = 'in-review';
    fs.writeFileSync(statePath, JSON.stringify(inRev, null, 2));
    fs.writeFileSync(boardPath, '| Ticket | Title | Status |\n| --- | --- | --- |\n| [`#01`](tickets/01-first.md) | First slice | `in-review` |\n');
    const stopInRev = runHook(stopHookCmd, { terminationReason: 'NO_TOOL_CALL', continuationActive: false, workspacePaths: [tmp] }, repoRoot);
    assert.equal(stopInRev.decision, 'allow', stopInRev.reason);

    // 8. Legacy SPRINT.md-only board recitation in SessionStart
    fs.rmSync(statePath);
    const legacyRecite = JSON.stringify(runHook(sessionHookCmd, { workspacePaths: [tmp] }, repoRoot));
    assert.match(legacyRecite, /Active #01 \(in-review\) \| Read SPRINT\.md \+ HANDOFF\.md/);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('v6.7.3 auto-unblock & lockstep sync: stale blocked detection, --sync, externalBlocker, unblocks[], and template parity', () => {
  const boardScript = path.join(repoRoot, '.agents/skills/to-tickets/scripts/validate-board.mjs');
  const hooks = JSON.parse(fs.readFileSync(hooksJsonPath, 'utf8'));
  const sessionHookCmd = hooks['lifecycle-session-bootstrap'].SessionStart[0].command;
  const stopHookCmd = hooks['quality-gate-stop-sensor'].Stop[0].command;

  // Template alignment checks
  const specTpl = fs.readFileSync(path.join(repoRoot, '.agents/skills/to-spec/resources/spec-template.md'), 'utf8');
  assert.match(specTpl, /Settled `\/grill-me` \/ DDR Decisions Carried Through/);
  const ticketTpl = fs.readFileSync(path.join(repoRoot, '.agents/skills/to-tickets/resources/ticket-template.md'), 'utf8');
  assert.match(ticketTpl, /\*\*Unblocks\*\*:/);
  assert.match(ticketTpl, /`AC-01`:\s*\*\*WHEN\*\*/);
  assert.match(ticketTpl, /--sync --check-locks/);
  const stateTpl = JSON.parse(fs.readFileSync(path.join(repoRoot, '.agents/skills/to-tickets/resources/state-template.json'), 'utf8'));
  assert.equal(stateTpl.tickets[0].externalBlocker, null);

  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'aac-unblock-'));
  try {
    const sprintDir = path.join(tmp, '.agents', 'memory', 'sprint');
    const ticketsDir = path.join(sprintDir, 'tickets');
    fs.mkdirSync(ticketsDir, { recursive: true });
    const git = (...args) => execFileSync('git', args, {
      cwd: tmp,
      env: { ...process.env, GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@t.test', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@t.test' },
    });
    git('init', '-q');
    fs.writeFileSync(path.join(tmp, 'package.json'), JSON.stringify({ scripts: { test: 'node -e "process.exit(0)"' } }));
    fs.writeFileSync(path.join(tmp, 'app.js'), 'export const x = 1;\n');

    const statePath = path.join(sprintDir, 'STATE.json');
    const boardPath = path.join(sprintDir, 'SPRINT.md');
    const t2Path = path.join(ticketsDir, '02-next.md');
    const t3Path = path.join(ticketsDir, '03-last.md');
    const state = {
      version: 1,
      feature: 'unblock-demo',
      boardStatus: 'BLOCKED',
      decisions: [{ id: 'DEC-001', statement: 'Keep sync atomic', rejected: 'Manual only', appliesTo: ['#01', '#02'], locked: true }],
      verificationCommand: 'npm test',
      tickets: [
        {
          id: '#01', wave: 'Wave 1', title: 'Base', file: 'tickets/01-base.md', status: 'done', blockedBy: [], externalBlocker: null,
          steps: [{ text: 'Done step', done: true }],
          acceptance: [{ id: 'AC-01', ears: 'WHEN run, THE app SHALL pass.', decRefs: ['DEC-001'], passes: true, evidence: 'npm test -> exit 0', locked: true }],
          downstreamContracts: ['app.js:x'], reviewVerdict: 'APPROVE',
        },
        {
          id: '#02', wave: 'Wave 2', title: 'Next', file: 'tickets/02-next.md', status: 'blocked', blockedBy: ['#01'], externalBlocker: null,
          steps: [{ text: 'Build next', done: false }],
          acceptance: [{ id: 'AC-02', ears: 'WHEN next runs, THE app SHALL succeed.', decRefs: ['DEC-001'], passes: false, evidence: '', locked: true }],
          downstreamContracts: [], reviewVerdict: null,
        },
        {
          id: '#03', wave: 'Wave 3', title: 'Last', file: 'tickets/03-last.md', status: 'blocked', blockedBy: ['#02'], externalBlocker: null,
          steps: [{ text: 'Finish', done: false }],
          acceptance: [{ id: 'AC-03', ears: 'WHEN finished, THE app SHALL complete.', decRefs: ['DEC-001'], passes: false, evidence: '', locked: true }],
          downstreamContracts: [], reviewVerdict: null,
        },
      ],
    };
    const boardMd = [
      '- **Board Status**: `BLOCKED`',
      '| Wave | Ticket | Title | Status | Blocked By | Notes |',
      '| :--- | :--- | :--- | :---: | :--- | :--- |',
      '| `Wave 1` | [`#01`](tickets/01-base.md) | Base | `done` | `None` | — |',
      '| `Wave 2` | [`#02`](tickets/02-next.md) | Next | `blocked` | `#01` | — |',
      '| `Wave 3` | [`#03`](tickets/03-last.md) | Last | `blocked` | `#02` | — |',
    ].join('\n');
    const mkMd = (id, status, blockedBy) => `# Ticket #${id}\n- **Status**: \`${status}\`\n- **Blocked by**: ${blockedBy}\n- **Source Requirements**: REQ-001\n- **Source Decisions**: DEC-001\n## Reusable Codebase Assets\n## Exact File Touchpoints\n## Do-Not-Invent\n- **Verification Command**: \`npm test\`\n`;
    fs.writeFileSync(statePath, JSON.stringify(state, null, 2));
    fs.writeFileSync(boardPath, boardMd);
    fs.writeFileSync(path.join(ticketsDir, '01-base.md'), mkMd('01', 'done', 'None'));
    fs.writeFileSync(t2Path, mkMd('02', 'blocked', '#01'));
    fs.writeFileSync(t3Path, mkMd('03', 'blocked', '#02'));
    git('add', '.');
    git('commit', '-qm', 'init');

    // 1. Stale blocked #02 caught by validate-board.mjs, SessionStart, and Stop
    const badRes = spawnSync(process.execPath, [boardScript, statePath], { encoding: 'utf8' });
    assert.notEqual(badRes.status, 0);
    assert.match(badRes.stderr, /#02 is still 'blocked'.*--sync/i);

    const sessionMsg = JSON.stringify(runHook(sessionHookCmd, { workspacePaths: [tmp] }, repoRoot));
    assert.match(sessionMsg, /UNBLOCK #02 -> ready/i);

    fs.writeFileSync(path.join(tmp, 'app.js'), 'export const x = 2;\n');
    const stopStale = runHook(stopHookCmd, { terminationReason: 'NO_TOOL_CALL', continuationActive: false, workspacePaths: [tmp] }, repoRoot);
    assert.equal(stopStale.decision, 'continue');
    assert.match(stopStale.reason, /#02 is still 'blocked'.*--sync/i);

    // 2. --sync atomically unblocks #02 -> ready, keeps #03 blocked, updates boardStatus + SPRINT.md + ticket file
    const syncRes = spawnSync(process.execPath, [boardScript, statePath, '--sync'], { encoding: 'utf8' });
    assert.equal(syncRes.status, 0, syncRes.stderr);
    const syncJson = JSON.parse(syncRes.stdout.trim());
    assert.equal(syncJson.synced, true);
    assert.equal(syncJson.boardStatus, 'READY');
    assert.deepEqual(syncJson.unblocked, ['#02']);
    assert.equal(JSON.parse(fs.readFileSync(statePath, 'utf8')).tickets[1].status, 'ready');
    assert.equal(JSON.parse(fs.readFileSync(statePath, 'utf8')).tickets[2].status, 'blocked');
    assert.match(fs.readFileSync(boardPath, 'utf8'), /`#02`.*`ready`/);
    assert.match(fs.readFileSync(boardPath, 'utf8'), /Board Status\*\*:\s*`READY`/);
    assert.match(fs.readFileSync(t2Path, 'utf8'), /\*\*Status\*\*:\s*`ready`/);
    assert.match(fs.readFileSync(t3Path, 'utf8'), /\*\*Status\*\*:\s*`blocked`/);

    // 3. --brief exposes unblocks[]
    const brief2 = JSON.parse(execFileSync(process.execPath, [boardScript, statePath, '--brief=#02'], { encoding: 'utf8' }));
    assert.deepEqual(brief2.unblocks, ['#03']);

    // 4. Direct STATE.json validation catches SPRINT.md status mismatch
    fs.writeFileSync(boardPath, boardMd);
    const mismatchRes = spawnSync(process.execPath, [boardScript, statePath], { encoding: 'utf8' });
    assert.notEqual(mismatchRes.status, 0);
    assert.match(mismatchRes.stderr, /Status mismatch for #02/i);

    // 5. externalBlocker keeps #02 legitimately blocked even after #01 is done
    const extState = structuredClone(state);
    extState.tickets[1].externalBlocker = 'Waiting on vendor webhook secret';
    fs.writeFileSync(statePath, JSON.stringify(extState, null, 2));
    fs.writeFileSync(boardPath, boardMd);
    fs.writeFileSync(t2Path, mkMd('02', 'blocked', '#01'));
    const extRes = spawnSync(process.execPath, [boardScript, statePath], { encoding: 'utf8' });
    assert.equal(extRes.status, 0, extRes.stderr);

    // 6. Legacy SPRINT.md-only --sync unblocks #02 and syncs ticket file
    fs.rmSync(statePath);
    const legSync = spawnSync(process.execPath, [boardScript, boardPath, '--sync'], { encoding: 'utf8' });
    assert.equal(legSync.status, 0, legSync.stderr);
    assert.deepEqual(JSON.parse(legSync.stdout.trim()).unblocked, ['#02']);
    assert.match(fs.readFileSync(t2Path, 'utf8'), /\*\*Status\*\*:\s*`ready`/);
    assert.match(fs.readFileSync(boardPath, 'utf8'), /`#02`.*`ready`/);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('antigravity-v2-alignment Wave 1 (#15-#19): hooks, force_ask, lossless JSON, append post-edit, CLI rule, hidden legacy skill, lean subagents', () => {
  const hooks = JSON.parse(fs.readFileSync(hooksJsonPath, 'utf8'));

  // #15: no retired legacy matchers, PreToolUse timeout = 10, session-start.cjs extracted & resilient
  for (const [name, cfg] of Object.entries(hooks)) {
    for (const evt of ['PreToolUse', 'PostToolUse']) {
      for (const group of cfg[evt] || []) {
        assert.doesNotMatch(group.matcher || '', /\b(write_to_file|replace_file_content|multi_replace_file_content)\b/, `${name}.${evt} must not keep retired legacy matchers`);
        if (evt === 'PreToolUse') {
          for (const h of group.hooks || []) {
            assert.equal(h.timeout, 10, `${name}.PreToolUse timeout must be 10s`);
          }
        }
      }
    }
  }
  assert.equal(hooks['lifecycle-session-bootstrap'].SessionStart[0].command, 'node ./run-hook.cjs session');
  const tmpSess = fs.mkdtempSync(path.join(os.tmpdir(), 'aac-sess-malformed-'));
  try {
    fs.mkdirSync(path.join(tmpSess, '.agents', 'memory', 'sprint'), { recursive: true });
    fs.writeFileSync(path.join(tmpSess, '.agents', 'memory', 'sprint', 'STATE.json'), '{broken json');
    fs.writeFileSync(path.join(tmpSess, '.agents', 'memory', 'sprint', 'SPRINT.md'), '# Sprint\n| `Wave 1` | [`#01`](tickets/01.md) | One | `ready` |\n');
    const sessRes = runHook(hooks['lifecycle-session-bootstrap'].SessionStart[0].command, { workspacePaths: [tmpSess] }, repoRoot);
    assert.match(JSON.stringify(sessRes), /--resume/);
    assert.doesNotMatch(JSON.stringify(sessRes), /Active #01/);
  } finally {
    fs.rmSync(tmpSess, { recursive: true, force: true });
  }

  // #16: harness-config-error returns force_ask while mock/tamper remain ask
  const tmpCfg = fs.mkdtempSync(path.join(os.tmpdir(), 'aac-cfg-force-'));
  try {
    fs.mkdirSync(path.join(tmpCfg, '.agents'), { recursive: true });
    fs.writeFileSync(path.join(tmpCfg, '.agents', 'harness.json'), '{bad json');
    const cfgOut = runHook(hookCommand(hooks, 'production-no-mock-guard'), {
      workspacePaths: [tmpCfg],
      toolCall: { args: { Path: path.join(tmpCfg, 'src', 'a.ts'), Content: 'export const x = 1;' } },
    }, repoRoot);
    assert.equal(cfgOut.decision, 'force_ask', 'Malformed harness.json must fail closed with force_ask');
  } finally {
    fs.rmSync(tmpCfg, { recursive: true, force: true });
  }

  // #17: post-command JSON <= 64 KB passthrough (raw & wrapped) + secret redaction + curl/jq + invalid fallback + latency + post-edit append
  const postCmdHook = hooks['post-command-output-filter'].PostToolUse[0].hooks[0].command;
  const smallJson = JSON.stringify({ releases: Array.from({ length: 180 }, (_, i) => ({ v: `1.${i}.0`, note: 'release notes text' })) });
  assert.ok(Buffer.byteLength(smallJson, 'utf8') > 4096 && Buffer.byteLength(smallJson, 'utf8') <= 65536);
  assert.deepEqual(runHook(postCmdHook, { result: smallJson, toolCall: { args: { CommandLine: 'node -e "x"' } } }, repoRoot), {}, 'Valid JSON <= 64 KB must pass through uncompressed');
  const wrappedJson = `Command exited with code 0.\n\nCommand output:\n${smallJson}\n`;
  assert.deepEqual(runHook(postCmdHook, { result: wrappedJson, toolCall: { args: { CommandLine: 'curl -s https://example.com' } } }, repoRoot), {}, 'Wrapped JSON <= 64 KB must pass through uncompressed');
  const secretVal = 'gh' + 'p_' + '1234567890abcdefghij123456';
  const jsonWithSecret = JSON.stringify({ token: secretVal, items: Array.from({ length: 180 }, (_, i) => ({ i })) });
  const redactedJsonOut = runHook(postCmdHook, { result: jsonWithSecret, toolCall: { args: { CommandLine: 'curl -s https://example.com' } } }, repoRoot);
  assert.ok(redactedJsonOut.overwriteResult && !redactedJsonOut.overwriteResult.includes(secretVal), 'Secret inside JSON passthrough must be redacted');
  assert.doesNotThrow(() => JSON.parse(redactedJsonOut.overwriteResult), 'Redacted JSON passthrough must stay valid JSON');
  const curlText = 'line ok\n'.repeat(600);
  assert.deepEqual(runHook(postCmdHook, { result: curlText, toolCall: { args: { CommandLine: 'curl -s https://example.com' } } }, repoRoot), {}, 'Read-only curl <= 16 KB must pass through');
  const badJson = '{' + 'x: 1,\n'.repeat(900);
  const badJsonOut = runHook(postCmdHook, { result: badJson, toolCall: { args: { CommandLine: 'node -e "x"' } } }, repoRoot);
  assert.match(badJsonOut.overwriteResult || '', /AAC Output Filter/, 'Invalid JSON > 4 KB must fall back to compression');
  const noisy = 'build step info line\n'.repeat(10000);
  const t0 = Date.now();
  const noisyOut = runHook(postCmdHook, { result: noisy, toolCall: { args: { CommandLine: 'npm run build' } } }, repoRoot);
  assert.ok(noisyOut.overwriteResult && noisyOut.overwriteResult.includes('AAC Output Filter'));
  assert.ok(Date.now() - t0 < 1000, 'post-command hook wrapper including Node startup must stay fast');

  const tmpEdit = fs.mkdtempSync(path.join(os.tmpdir(), 'aac-post-edit-append-'));
  try {
    const badFile = path.join(tmpEdit, 'bad.mjs');
    fs.writeFileSync(badFile, 'export function broken( { return 1; }\n');
    const out = runHook(hooks['post-edit-backpressure'].PostToolUse[0].hooks[0].command, {
      workspacePaths: [tmpEdit],
      result: 'Edited bad.mjs (1 replacement).',
      toolCall: { args: { Path: badFile } },
    }, repoRoot);
    assert.match(out.overwriteResult || '', /^Edited bad\.mjs \(1 replacement\)\.\n\nPostToolUse Back-Pressure:/, 'post-edit must preserve payload.result and append diagnostic');
  } finally {
    fs.rmSync(tmpEdit, { recursive: true, force: true });
  }

  // #18: release-audit uses model_decision (CLI-portable) and wave-execute hides slash command
  const releaseFm = readFrontmatter(path.join(repoRoot, '.agents', 'rules', 'release-audit.md'));
  assert.equal(frontmatterValue(releaseFm, 'trigger'), 'model_decision', 'release-audit.md must work in CLI via model_decision');
  const waveFm = readFrontmatter(path.join(repoRoot, '.agents', 'skills', 'wave-execute', 'SKILL.md'));
  assert.equal(frontmatterValue(waveFm, 'disable-slash-command'), 'true', 'wave-execute must set disable-slash-command: true');

  // #19: flash worker subagents use excludeDefaultComponents + send_message; Tier 2 docs note optional /swarm @verifier
  for (const worker of ['codebase-investigator.md', 'verification-runner.md']) {
    const wFm = readFrontmatter(path.join(repoRoot, '.agents', 'agents', worker));
    assert.equal(frontmatterValue(wFm, 'excludeDefaultComponents'), 'true');
    assert.match(wFm, /-\s*send_message\b/);
    assert.equal(frontmatterValue(wFm, 'model'), 'flash');
  }
  assert.match(fs.readFileSync(path.join(repoRoot, '.agents', 'skills', 'code-review', 'SKILL.md'), 'utf8'), /\/swarm.*@verifier|@verifier.*\/swarm/);
  assert.match(fs.readFileSync(path.join(repoRoot, '.agents', 'agents', 'adversarial-reviewer.md'), 'utf8'), /\/swarm.*@verifier|@verifier.*\/swarm/);
});

test('antigravity-v2-alignment Wave 3 (#21-#22): single-source sprint sync, Orchestrator posture, ADR-0006, and CLI 1.6.4 docs', () => {
  const impl = fs.readFileSync(path.join(repoRoot, '.agents', 'skills', 'implement', 'SKILL.md'), 'utf8');
  const toTickets = fs.readFileSync(path.join(repoRoot, '.agents', 'skills', 'to-tickets', 'SKILL.md'), 'utf8');
  const gitRule = fs.readFileSync(path.join(repoRoot, '.agents', 'rules', 'git-and-context.md'), 'utf8');
  for (const [label, text] of [['implement/SKILL.md', impl], ['to-tickets/SKILL.md', toTickets], ['git-and-context.md', gitRule]]) {
    assert.match(text, /STATE\.json.*canonical/i, `${label} must designate STATE.json as canonical source`);
    assert.match(text, /validate-board\.mjs .*--sync --check-locks/, `${label} must sync via validate-board.mjs --sync --check-locks`);
  }
  assert.match(impl, /Antigravity Orchestrator/i);
  assert.match(impl, /Terminal Sandbox.*Deny > Ask > Allow/i);
  assert.match(impl, /2 consecutive test\/review failures/i);
  assert.doesNotMatch(impl, /invoke_subagent|wave-execute/);

  const adr6 = fs.readFileSync(path.join(repoRoot, '.agents', 'memory', 'adr', '0006-agent-plugin-packaging-evaluation.md'), 'utf8');
  for (const term of ['plugin.json', '1.1.0', 'bin/cli.mjs', 'force_ask', 'mergeHooks', 'SHA-256', 'Windows', 'Revisit']) {
    assert.ok(adr6.includes(term), `ADR-0006 missing expected evaluation term: ${term}`);
  }
});

test('ui-ux-design-system (#24-#27): modular skill, rule globs, AGENTS pointer, workflow templates, visual critique, and docs parity', () => {
  const read = (rel) => fs.readFileSync(path.join(repoRoot, rel), 'utf8');
  const skillRoot = path.join(repoRoot, '.agents', 'skills', 'ui-ux-design');
  for (const rel of [
    'SKILL.md',
    'references/ux-flow-and-heuristics.md',
    'references/visual-craft-and-tokens.md',
    'references/web-and-flutter-patterns.md',
    'references/visual-critique-checklist.md',
    'resources/design-brief-template.md',
  ]) {
    assert.equal(fs.existsSync(path.join(skillRoot, rel)), true, `Missing ui-ux-design file: ${rel}`);
  }
  assert.equal(fs.existsSync(path.join(skillRoot, 'scripts', 'audit-ui.mjs')), false, 'audit-ui.mjs must not be added (DEC-007)');

  const skillMd = read('.agents/skills/ui-ux-design/SKILL.md');
  assert.match(skillMd, /## Decision tree/);
  assert.match(skillMd, /ask_question/);

  const uxRef = read('.agents/skills/ui-ux-design/references/ux-flow-and-heuristics.md');
  for (const term of ['2.4.11', '2.5.7', '2.5.8', '3.3.7', 'aria-describedby', 'persistent visible labels']) {
    assert.ok(uxRef.toLowerCase().includes(term.toLowerCase()), `ux-flow-and-heuristics.md missing: ${term}`);
  }
  const vcRef = read('.agents/skills/ui-ux-design/references/visual-craft-and-tokens.md');
  for (const term of ['oklch(', 'Selamat datang', 'Elevate']) {
    assert.ok(vcRef.includes(term), `visual-craft-and-tokens.md missing: ${term}`);
  }
  const wfRef = read('.agents/skills/ui-ux-design/references/web-and-flutter-patterns.md');
  assert.match(wfRef, /Flutter/);
  assert.match(wfRef, /dispose\(\)/);
  const critRef = read('.agents/skills/ui-ux-design/references/visual-critique-checklist.md');
  assert.match(critRef, /1440×900/);
  assert.match(critRef, /390×844/);
  assert.match(critRef, /Static Audit/i);

  const agentsMd = read('AGENTS.md');
  assert.ok(Buffer.byteLength(agentsMd, 'utf8') < 3500, 'AGENTS.md must stay strictly < 3,500 UTF-8 bytes');
  assert.match(agentsMd, /\/ui-ux-design/);

  for (const rel of [
    '.agents/skills/discover/SKILL.md',
    '.agents/skills/to-spec/SKILL.md',
    '.agents/skills/to-tickets/SKILL.md',
    '.agents/skills/index-project/SKILL.md',
    '.agents/skills/index-project/resources/context-template.md',
    '.agents/skills/to-spec/resources/spec-template.md',
    '.agents/skills/to-tickets/resources/ticket-template.md',
  ]) {
    const text = read(rel);
    assert.match(text, /\/ui-ux-design/, `${rel} must reference /ui-ux-design`);
    assert.match(text, /Design Brief/i, `${rel} must reference Design Brief`);
  }

  const impl = read('.agents/skills/implement/SKILL.md');
  assert.match(impl, /\/ui-ux-design/);
  assert.match(impl, /1440×900/);
  assert.match(impl, /390×844/);
  assert.doesNotMatch(impl, /invoke_subagent|wave-execute/);

  const codeReview = read('.agents/skills/code-review/SKILL.md');
  const rubric = read('.agents/skills/code-review/references/review-rubric.md');
  const browsing = read('.agents/skills/browsing/SKILL.md');
  assert.match(codeReview, /visual self-critique/i);
  assert.match(rubric, /visual-critique-checklist\.md/);
  assert.match(rubric, /WCAG 2\.2 AA/);
  assert.match(browsing, /visual-critique-checklist\.md/);
  assert.match(browsing, /allowlist/i);

  for (const doc of ['CONTEXT.md', 'README.md', 'docs/agents/skill-directory.md']) {
    const text = read(doc);
    assert.match(text, /21 workflow skills/, `${doc} must report 21 workflow skills`);
    assert.match(text, /ui-ux-design/, `${doc} must document ui-ux-design`);
    assert.match(text, /project-init/, `${doc} must document project-init`);
  }
  assert.match(read('CONTEXT.md'), /Design Brief/);
});

test('v7 codemap/drift (#29): --write-codemap, --check-stale, truncation, symlink safety, and fast SessionStart drift probe', () => {
  const scanScript = path.join(repoRoot, '.agents/skills/index-project/scripts/scan-repo.mjs');
  const sessionStartPath = path.join(repoRoot, '.agents/session-start.cjs');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'aac-v7-codemap-'));
  try {
    fs.writeFileSync(path.join(tmp, 'package.json'), JSON.stringify({ name: 'demo', version: '1.0.0', scripts: { test: 'node --test' } }));
    fs.mkdirSync(path.join(tmp, 'src'), { recursive: true });
    fs.mkdirSync(path.join(tmp, 'db'), { recursive: true });
    fs.mkdirSync(path.join(tmp, 'legacy'), { recursive: true });
    fs.writeFileSync(path.join(tmp, 'src/server.js'), [
      'export async function startServer() { return process.env.API_BASE_URL; }',
      'app.get("/v1/orders", () => {});',
      'export const helperValue = 1;',
    ].join('\n'));
    fs.writeFileSync(path.join(tmp, 'db/init.sql'), 'CREATE TABLE orders (id INT PRIMARY KEY);\n');
    fs.writeFileSync(path.join(tmp, 'legacy/old.js'), 'export const oldThing = true;\n');

    // Missing CODEMAP.md -> exit 2 with remediation hint
    const missing = spawnSync(process.execPath, [scanScript, '--root', tmp, '--check-stale'], { encoding: 'utf8' });
    assert.equal(missing.status, 2);
    assert.match(missing.stderr, /--write-codemap/);

    // Invalid root -> exit 1
    const badRoot = spawnSync(process.execPath, [scanScript, '--root', path.join(tmp, 'nope'), '--check-stale'], { encoding: 'utf8' });
    assert.equal(badRoot.status, 1);

    // Generate CODEMAP.md atomically
    const wrote = spawnSync(process.execPath, [scanScript, '--root', tmp, '--write-codemap'], { encoding: 'utf8' });
    assert.equal(wrote.status, 0, wrote.stderr);
    const codemapPath = path.join(tmp, '.agents/memory/CODEMAP.md');
    const codemap = fs.readFileSync(codemapPath, 'utf8');
    assert.match(codemap, /indexedAtCommit=/);
    assert.match(codemap, /manifestHash=[a-f0-9]{16}/);
    assert.match(codemap, /schemaHash=[a-f0-9]{16}/);
    assert.match(codemap, /fileCount=/);
    assert.match(codemap, /startServer/);
    assert.match(codemap, /\/v1\/orders/);
    assert.match(codemap, /orders/);
    assert.match(codemap, /API_BASE_URL/);
    assert.match(codemap, /legacy/);
    assert.ok(Buffer.byteLength(codemap, 'utf8') <= 18000);

    // Fresh immediately after generation -> exit 0
    const fresh = spawnSync(process.execPath, [scanScript, '--root', tmp, '--check-stale'], { encoding: 'utf8' });
    assert.equal(fresh.status, 0, fresh.stderr);

    // SessionStart detects missing CONTEXT.md quickly (< 50 ms probe)
    const probeMissing = spawnSync(process.execPath, ['-e', `
      const assert = require('node:assert/strict');
      const { performance } = require('node:perf_hooks');
      const { buildSessionStart } = require(${JSON.stringify(sessionStartPath)});
      const t0 = performance.now();
      const out = buildSessionStart({ workspacePaths: [${JSON.stringify(tmp)}] });
      const elapsed = performance.now() - t0;
      const msg = JSON.stringify(out);
      assert.match(msg, /Missing CONTEXT\\.md/);
      assert.ok(elapsed < 50, 'SessionStart probe took ' + elapsed.toFixed(1) + 'ms');
    `], { encoding: 'utf8' });
    assert.equal(probeMissing.status, 0, probeMissing.stderr);

    // Unindexed CONTEXT.md placeholder detected
    fs.writeFileSync(path.join(tmp, 'CONTEXT.md'), '> _[To be indexed by /index-project]_\n');
    const probeUnindexed = spawnSync(process.execPath, ['-e', `
      const assert = require('node:assert/strict');
      const { buildSessionStart } = require(${JSON.stringify(sessionStartPath)});
      const out = buildSessionStart({ workspacePaths: [${JSON.stringify(tmp)}] });
      assert.match(JSON.stringify(out), /Unindexed CONTEXT\\.md/);
    `], { encoding: 'utf8' });
    assert.equal(probeUnindexed.status, 0, probeUnindexed.stderr);

    // Modify manifest -> stale detected by both --check-stale (exit 2) and SessionStart (< 50 ms)
    fs.writeFileSync(path.join(tmp, 'CONTEXT.md'), '# Project Context\n\nIndexed.\n');
    fs.writeFileSync(path.join(tmp, 'package.json'), JSON.stringify({ name: 'demo', version: '1.1.0', scripts: { test: 'node --test' } }));
    const stale = spawnSync(process.execPath, [scanScript, '--root', tmp, '--check-stale'], { encoding: 'utf8' });
    assert.equal(stale.status, 2);
    assert.match(stale.stderr, /--write-codemap/);

    const probeStale = spawnSync(process.execPath, ['-e', `
      const assert = require('node:assert/strict');
      const { performance } = require('node:perf_hooks');
      const { buildSessionStart } = require(${JSON.stringify(sessionStartPath)});
      const t0 = performance.now();
      const out = buildSessionStart({ workspacePaths: [${JSON.stringify(tmp)}] });
      const elapsed = performance.now() - t0;
      assert.match(JSON.stringify(out), /Stale CODEMAP\\.md/);
      assert.ok(elapsed < 50, 'SessionStart stale probe took ' + elapsed.toFixed(1) + 'ms');
    `], { encoding: 'utf8' });
    assert.equal(probeStale.status, 0, probeStale.stderr);

    // Regenerate after manifest edit -> fresh again; then modify SQL schema -> stale exit 2
    assert.equal(spawnSync(process.execPath, [scanScript, '--root', tmp, '--write-codemap'], { encoding: 'utf8' }).status, 0);
    fs.writeFileSync(path.join(tmp, 'db/init.sql'), 'CREATE TABLE orders (id INT PRIMARY KEY, status TEXT);\n');
    assert.equal(spawnSync(process.execPath, [scanScript, '--root', tmp, '--check-stale'], { encoding: 'utf8' }).status, 2);

    // Bounded truncation honors codemap.maxBytes
    fs.mkdirSync(path.join(tmp, '.agents'), { recursive: true });
    fs.writeFileSync(path.join(tmp, '.agents/harness.json'), JSON.stringify({ version: 2, codemap: { maxBytes: 4096 } }));
    for (let i = 0; i < 40; i++) {
      fs.writeFileSync(path.join(tmp, `src/mod${i}.js`), Array.from({ length: 10 }, (_, j) => `export function fn_${i}_${j}_long_symbol_name() { return process.env.ENV_KEY_${i}_${j}; }`).join('\n'));
    }
    assert.equal(spawnSync(process.execPath, [scanScript, '--root', tmp, '--write-codemap'], { encoding: 'utf8' }).status, 0);
    const truncated = fs.readFileSync(codemapPath, 'utf8');
    assert.ok(Buffer.byteLength(truncated, 'utf8') <= 4096);
    assert.match(truncated, /<!-- truncated -->/);

    // Symlink escape on CODEMAP.md is rejected with exit 1
    const outside = fs.mkdtempSync(path.join(os.tmpdir(), 'aac-outside-'));
    try {
      const outsideFile = path.join(outside, 'escape.md');
      fs.writeFileSync(outsideFile, 'nope');
      fs.rmSync(codemapPath, { force: true });
      try {
        fs.symlinkSync(outsideFile, codemapPath);
        const symRes = spawnSync(process.execPath, [scanScript, '--root', tmp, '--write-codemap'], { encoding: 'utf8' });
        assert.equal(symRes.status, 1);
        assert.match(symRes.stderr, /symlink/i);
        assert.equal(fs.readFileSync(outsideFile, 'utf8'), 'nope');
      } catch (err) {
        if (err?.code !== 'EPERM' && err?.code !== 'EACCES') throw err;
      }
    } finally {
      fs.rmSync(outside, { recursive: true, force: true });
    }
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('v7 harness v2 & presets (#30): backward-compatible v1/v2 schema, 6 stack presets, security checks, and CLI lifecycle', () => {
  const hcPath = path.join(repoRoot, '.agents/harness-config.cjs');
  const presetsDir = path.join(repoRoot, '.agents/harness-presets');
  const expectedPresets = ['flutter.json', 'go.json', 'jvm.json', 'node-ts.json', 'python-fastapi.json', 'rust.json'];
  assert.deepEqual(fs.readdirSync(presetsDir).sort(), expectedPresets);

  const check = spawnSync(process.execPath, ['-e', `
    const assert = require('node:assert/strict');
    const fs = require('node:fs');
    const path = require('node:path');
    const hc = require(${JSON.stringify(hcPath)});
    const presetsDir = ${JSON.stringify(presetsDir)};

    // v1 backward compatibility populates normalized v2 defaults
    const v1 = hc.validateHarnessConfig({ version: 1, exemptFiles: ['tests/aac.test.mjs'] });
    assert.equal(v1.version, 1);
    assert.deepEqual(v1.enforcement, { staleIndex: 'warn', scopeDrift: 'warn', sqlGuard: 'warn', prodConsole: 'warn', localhostUrl: 'warn' });
    assert.deepEqual(v1.codemap, { maxBytes: 18000, legacyPaths: [], excludeGlobs: [] });
    assert.deepEqual(v1.sqlGuard, { allowDestructive: false });
    assert.deepEqual(v1.ticketScope, { maxTouchpoints: 8 });
    assert.equal(v1.initCommand, null);

    // v2 valid config & all 6 presets + example pass validation
    const v2 = hc.validateHarnessConfig({
      version: 2,
      enforcement: { sqlGuard: 'strict', prodConsole: 'off' },
      codemap: { maxBytes: 12000, legacyPaths: ['legacy/'], excludeGlobs: ['**/*.gen.ts'] },
      sqlGuard: { allowDestructive: true },
      ticketScope: { maxTouchpoints: 10 },
      initCommand: { command: ['npm', 'run', 'check:env'], timeoutMs: 10000 },
    });
    assert.equal(v2.version, 2);
    assert.equal(v2.enforcement.sqlGuard, 'strict');
    assert.equal(v2.enforcement.prodConsole, 'off');
    assert.equal(v2.enforcement.staleIndex, 'warn');
    assert.equal(v2.codemap.maxBytes, 12000);
    assert.equal(v2.sqlGuard.allowDestructive, true);
    assert.equal(v2.ticketScope.maxTouchpoints, 10);
    assert.deepEqual(v2.initCommand, { command: ['npm', 'run', 'check:env'], timeoutMs: 10000 });

    const example = JSON.parse(fs.readFileSync(${JSON.stringify(path.join(repoRoot, '.agents/harness.example.json'))}, 'utf8'));
    assert.equal(hc.validateHarnessConfig(example).version, 2);

    for (const file of fs.readdirSync(presetsDir)) {
      const parsed = JSON.parse(fs.readFileSync(path.join(presetsDir, file), 'utf8'));
      const validated = hc.validateHarnessConfig(parsed);
      assert.equal(validated.version, 2, file + ' must be version 2');
    }

    // Fail-closed security & bounds checks
    for (const bad of [
      { version: 3 },
      { version: 2, enforcement: { sqlGuard: 'block' } },
      { version: 2, enforcement: { unknownSensor: 'warn' } },
      JSON.parse('{"version":2,"enforcement":{"__proto__":"strict"}}'),
      { version: 2, codemap: { maxBytes: 1024 } },
      { version: 2, codemap: { maxBytes: 100000 } },
      { version: 2, codemap: { legacyPaths: ['../escape'] } },
      { version: 2, sqlGuard: { allowDestructive: 'yes' } },
      { version: 2, ticketScope: { maxTouchpoints: 0 } },
      { version: 2, ticketScope: { maxTouchpoints: 33 } },
      { version: 2, initCommand: 'npm run init' },
      { version: 2, initCommand: { command: [] } },
      { version: 2, initCommand: { command: ['echo'], timeoutMs: 500 } },
      { version: 2, initCommand: { command: ['echo'], extra: true } },
    ]) {
      assert.throws(() => hc.validateHarnessConfig(bad), /Invalid harness\\.json/);
    }
  `], { encoding: 'utf8' });
  assert.equal(check.status, 0, check.stderr);

  // CLI init/upgrade/uninstall manages .agents/harness-presets/
  const target = fs.mkdtempSync(path.join(os.tmpdir(), 'aac-v7-presets-cli-'));
  try {
    const cli = path.join(repoRoot, 'bin/cli.mjs');
    assert.equal(spawnSync(process.execPath, [cli, 'init', '--target', target], { encoding: 'utf8' }).status, 0);
    for (const preset of expectedPresets) {
      assert.equal(fs.existsSync(path.join(target, '.agents/harness-presets', preset)), true, `init must install ${preset}`);
    }
    assert.equal(spawnSync(process.execPath, [cli, 'uninstall', '--target', target], { encoding: 'utf8' }).status, 0);
    for (const preset of expectedPresets) {
      assert.equal(fs.existsSync(path.join(target, '.agents/harness-presets', preset)), false, `uninstall must remove ${preset}`);
    }
  } finally {
    fs.rmSync(target, { recursive: true, force: true });
  }
});

test('v7 agents map (#31): AGENTS.md stays strictly < 2,500 B pure router map', () => {
  const agents = fs.readFileSync(path.join(repoRoot, 'AGENTS.md'), 'utf8');
  const bytes = Buffer.byteLength(agents, 'utf8');
  assert.ok(bytes < 2500, `AGENTS.md (${bytes} bytes) must stay strictly < 2,500 UTF-8 bytes`);
  for (const term of ['Greenfield', 'Brownfield', 'Bugfix', '/project-init', 'CODEMAP.md', 'docs/', '.agents/memory/']) {
    assert.ok(agents.includes(term), `AGENTS.md missing router anchor: ${term}`);
  }
});

test('Project setup routes verified work and the scaffold does not invent contracts', () => {
  const skillDir = path.join(repoRoot, '.agents/skills/project-init');
  const skillMd = path.join(skillDir, 'SKILL.md');
  assert.equal(fs.existsSync(skillMd), true);
  const fm = readFrontmatter(skillMd);
  assert.equal(frontmatterValue(fm, 'name'), 'project-init');
  const desc = frontmatterValue(fm, 'description') || '';
  assert.ok(desc.length <= 180, `project-init description (${desc.length}) must be <= 180 chars`);
  assert.match(desc, /only the engineering documents the project needs/i);

  const body = fs.readFileSync(skillMd, 'utf8');
  for (const term of ['Greenfield', 'Brownfield', 'Bugfix', 'docs/PRD.md', 'docs/ARCHITECTURE.md', 'docs/SCHEMA.md', 'docs/openapi.yaml', '--write-codemap', '/ui-ux-design', 'preserve existing documents', 'verified operations']) {
    assert.ok(body.includes(term), `project-init SKILL.md missing ${term}`);
  }

  const expectedTemplates = [
    'prd-template.md',
    'architecture-template.md',
    'schema-template.md',
    'openapi-template.yaml',
  ];
  for (const tpl of expectedTemplates) {
    const full = path.join(skillDir, 'resources', tpl);
    assert.equal(fs.existsSync(full), true, `Missing template ${tpl}`);
    assert.ok(body.includes(`resources/${tpl}`), `SKILL.md must link resources/${tpl}`);
  }
  const openapi = fs.readFileSync(path.join(skillDir, 'resources/openapi-template.yaml'), 'utf8');
  assert.match(openapi, /openapi:\s*3\.1\.0/);
  assert.match(openapi, /^paths: \{\}$/m);
  assert.doesNotMatch(openapi, /^(?:servers|security|components):/m);
  const schema = fs.readFileSync(path.join(skillDir, 'resources/schema-template.md'), 'utf8');
  assert.match(schema, /existing records remain compatible/);
  assert.doesNotMatch(schema, /tenant_id|CREATE TABLE/);
});

test('v7 warn/strict sensors (#33): SQL guard, prod console, localhost URL, staleIndex strict, and remediation hints', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'aac-v7-sensors-'));
  try {
    const policyPath = path.join(repoRoot, '.agents/policy-rules.cjs');
    const postEditPath = path.join(repoRoot, '.agents/post-edit.cjs');
    const stopPath = path.join(repoRoot, '.agents/stop-quality.cjs');
    const scanScript = path.join(repoRoot, '.agents/skills/index-project/scripts/scan-repo.mjs');

    const run = spawnSync(process.execPath, ['-e', `
      const assert = require('node:assert/strict');
      const fs = require('node:fs');
      const path = require('node:path');
      const { performance } = require('node:perf_hooks');
      const pr = require(${JSON.stringify(policyPath)});
      const { processPostEdit } = require(${JSON.stringify(postEditPath)});
      const tmp = ${JSON.stringify(tmp)};
      const localUrl = 'http://' + '127.0.0.1' + ':8080/api';

      // Default warn mode: destructive SQL -> ask + Expand-Migrate-Contract hint
      const sqlWarn = pr.evaluateWriteGuard({
        workspacePaths: [tmp],
        toolCall: { args: { TargetFile: path.join(tmp, 'migrations/001_drop.sql'), CodeContent: 'ALTER TABLE users DROP COLUMN legacy_flag; CREATE INDEX idx_u ON users(email);' } },
      });
      assert.equal(sqlWarn.decision, 'ask');
      assert.match(sqlWarn.reason, /Expand-Migrate-Contract/i);
      assert.match(sqlWarn.reason, /DROP COLUMN/);
      assert.match(sqlWarn.reason, /CONCURRENTLY/);

      // Safe SQL migration passes cleanly
      const sqlSafe = pr.evaluateWriteGuard({
        workspacePaths: [tmp],
        toolCall: { args: { TargetFile: path.join(tmp, 'migrations/002_safe.sql'), CodeContent: 'CREATE INDEX CONCURRENTLY idx_users_email ON users(email);' } },
      });
      assert.equal(sqlSafe.decision, 'allow');

      // Comment-only destructive SQL words do not false-positive
      const sqlComment = pr.evaluateWriteGuard({
        workspacePaths: [tmp],
        toolCall: { args: { TargetFile: path.join(tmp, 'migrations/003_note.sql'), CodeContent: '-- Rollback note: DROP TABLE users;' } },
      });
      assert.equal(sqlComment.decision, 'allow');

      // Prod console + localhost URL: warn by default, exempt test/bin/.example
      const consoleWarn = pr.evaluateWriteGuard({
        workspacePaths: [tmp],
        toolCall: { args: { TargetFile: path.join(tmp, 'src/service.js'), CodeContent: 'export function f(){ console.log("x"); }' } },
      });
      assert.equal(consoleWarn.decision, 'ask');
      assert.match(consoleWarn.reason, /structured logger/i);

      const urlWarn = pr.evaluateWriteGuard({
        workspacePaths: [tmp],
        toolCall: { args: { TargetFile: path.join(tmp, 'src/client.js'), CodeContent: 'export const base = "' + localUrl + '";' } },
      });
      assert.equal(urlWarn.decision, 'ask');
      assert.match(urlWarn.reason, /typed env\\/config/i);

      for (const exemptFile of ['tests/a.test.js', 'bin/cli.mjs', 'scripts/dev.mjs', '.env.example', 'src/env.example.json']) {
        const res = pr.evaluateWriteGuard({
          workspacePaths: [tmp],
          toolCall: { args: { TargetFile: path.join(tmp, exemptFile), CodeContent: 'console.log("' + localUrl + '");' } },
        });
        assert.equal(res.decision, 'allow', 'Must exempt ' + exemptFile);
      }
      // Executable code files named *.example.js are NOT exempt
      assert.equal(pr.evaluateWriteGuard({
        workspacePaths: [tmp],
        toolCall: { args: { TargetFile: path.join(tmp, 'src/env.example.js'), CodeContent: 'console.log("' + localUrl + '");' } },
      }).decision, 'ask');

      // Strict mode & off mode & sqlGuard.allowDestructive
      fs.mkdirSync(path.join(tmp, '.agents'), { recursive: true });
      fs.writeFileSync(path.join(tmp, '.agents/harness.json'), JSON.stringify({
        version: 2,
        enforcement: { sqlGuard: 'strict', prodConsole: 'off', localhostUrl: 'strict' },
        sqlGuard: { allowDestructive: false },
      }));
      assert.equal(pr.evaluateWriteGuard({
        workspacePaths: [tmp],
        toolCall: { args: { TargetFile: path.join(tmp, 'migrations/004.sql'), CodeContent: 'DROP TABLE temp_old;' } },
      }).decision, 'force_ask');
      assert.equal(pr.evaluateWriteGuard({
        workspacePaths: [tmp],
        toolCall: { args: { TargetFile: path.join(tmp, 'src/service.js'), CodeContent: 'console.log("ok");' } },
      }).decision, 'allow');
      assert.equal(pr.evaluateWriteGuard({
        workspacePaths: [tmp],
        toolCall: { args: { TargetFile: path.join(tmp, 'src/client.js'), CodeContent: 'export const u = "' + localUrl + '";' } },
      }).decision, 'force_ask');

      fs.writeFileSync(path.join(tmp, '.agents/harness.json'), JSON.stringify({
        version: 2,
        enforcement: { sqlGuard: 'strict' },
        sqlGuard: { allowDestructive: true },
      }));
      assert.equal(pr.evaluateWriteGuard({
        workspacePaths: [tmp],
        toolCall: { args: { TargetFile: path.join(tmp, 'migrations/005.sql'), CodeContent: 'DROP TABLE temp_old;' } },
      }).decision, 'allow');

      // Secret scanning stays strict even if new sensors are off, without echoing raw secret
      const fakeKey = 'ghp_' + '1234567890abcdefghij123456';
      fs.writeFileSync(path.join(tmp, '.agents/harness.json'), JSON.stringify({
        version: 2,
        enforcement: { sqlGuard: 'off', prodConsole: 'off', localhostUrl: 'off', staleIndex: 'off' },
      }));
      const secRes = pr.evaluateWriteGuard({
        workspacePaths: [tmp],
        toolCall: { args: { TargetFile: path.join(tmp, 'src/auth.js'), CodeContent: 'export const t = "' + fakeKey + '";' } },
      });
      assert.equal(secRes.decision, 'force_ask');
      assert.equal(secRes.reason.includes(fakeKey), false);

      // Remediation hints cover every gate class
      assert.match(pr.remediationForGate('typecheck'), /type errors/i);
      assert.match(pr.remediationForGate('lint'), /lint/i);
      assert.match(pr.remediationForGate('test'), /production logic/i);
      assert.match(pr.remediationForGate('arch-1'), /layer\\/import/i);
      assert.match(pr.remediationForGate('stale-index'), /--write-codemap/i);

      // post-edit.cjs emits fast warn notice in < 10 ms (for prodConsole sensor)
      fs.writeFileSync(path.join(tmp, '.agents/harness.json'), JSON.stringify({ version: 2 }));
      fs.mkdirSync(path.join(tmp, 'src'), { recursive: true });
      const editFile = path.join(tmp, 'src/noisy.js');
      fs.writeFileSync(editFile, 'export const v = "' + localUrl + '";\\n');
      const t0 = performance.now();
      const postOut = processPostEdit({ workspacePaths: [tmp], toolCall: { args: { TargetFile: editFile } }, result: 'OK' });
      const elapsed = performance.now() - t0;
      assert.match(postOut.overwriteResult || '', /Localhost URL Sensor/i);
      assert.ok(elapsed < 500, 'post-edit unexpected slowdown: ' + elapsed.toFixed(1) + 'ms');
    `], { encoding: 'utf8' });
    assert.equal(run.status, 0, run.stderr);

    // Stop quality gate enforces staleIndex: strict and includes remediation hint
    const gitEnv = {
      ...process.env,
      GIT_AUTHOR_NAME: 't',
      GIT_AUTHOR_EMAIL: 't@t.test',
      GIT_COMMITTER_NAME: 't',
      GIT_COMMITTER_EMAIL: 't@t.test',
    };
    execFileSync('git', ['init', '-q'], { cwd: tmp, env: gitEnv });
    fs.writeFileSync(path.join(tmp, 'CONTEXT.md'), '# Project Context\nVerified repo.\n');
    fs.writeFileSync(path.join(tmp, 'package.json'), JSON.stringify({ name: 'sensor-test', version: '1.0.0', scripts: { test: 'node -e "process.exit(0)"' } }));
    fs.mkdirSync(path.join(tmp, '.agents'), { recursive: true });
    fs.writeFileSync(path.join(tmp, '.agents/harness.json'), JSON.stringify({ version: 2, enforcement: { staleIndex: 'strict' } }));
    assert.equal(spawnSync(process.execPath, [scanScript, '--root', tmp, '--write-codemap'], { encoding: 'utf8' }).status, 0);
    execFileSync('git', ['add', '.'], { cwd: tmp, env: gitEnv });
    execFileSync('git', ['commit', '-qm', 'init'], { cwd: tmp, env: gitEnv });

    // Mutate manifest without refreshing CODEMAP -> stop-quality blocks with stale-index remediation
    fs.writeFileSync(path.join(tmp, 'package.json'), JSON.stringify({ name: 'sensor-test', version: '1.1.0', scripts: { test: 'node -e "process.exit(0)"' } }));
    const stopCheck = spawnSync(process.execPath, ['-e', `
      const assert = require('node:assert/strict');
      const checkStop = require(${JSON.stringify(stopPath)});
      checkStop({ workspacePaths: [${JSON.stringify(tmp)}], terminationReason: 'NO_TOOL_CALL', conversationId: 'c1' })
        .then((res) => {
          assert.equal(res.decision, 'continue');
          assert.match(res.reason, /stale-index/i);
          assert.match(res.reason, /--write-codemap/i);
        });
    `], { encoding: 'utf8', env: cleanHookEnv() });
    assert.equal(stopCheck.status, 0, stopCheck.stderr);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('v7 ticketing v2 & scope (#34): v1/v2 compat, enum validation, touchpoint ceiling, --check-scope, and safe initCommand display', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'aac-v7-ticket-v2-'));
  try {
    const validator = path.join(repoRoot, '.agents/skills/to-tickets/scripts/validate-board.mjs');
    const gitEnv = {
      ...process.env,
      GIT_AUTHOR_NAME: 't',
      GIT_AUTHOR_EMAIL: 't@t.test',
      GIT_COMMITTER_NAME: 't',
      GIT_COMMITTER_EMAIL: 't@t.test',
    };
    execFileSync('git', ['init', '-q'], { cwd: tmp, env: gitEnv });
    const sprintDir = path.join(tmp, '.agents/memory/sprint');
    fs.mkdirSync(sprintDir, { recursive: true });
    const stateFile = path.join(sprintDir, 'STATE.json');

    // Legacy v1 board still passes
    fs.writeFileSync(stateFile, JSON.stringify({
      version: 1,
      feature: 'legacy',
      boardStatus: 'READY',
      decisions: [{ id: 'DEC-001', statement: 'Keep v1 working', rejected: 'Break it', appliesTo: ['#01'], locked: true }],
      tickets: [{
        id: '#01', wave: 'Wave 1', title: 'Legacy slice', file: 'tickets/01-legacy.md', status: 'ready',
        blockedBy: [], externalBlocker: null, touchpoints: ['src/a.js'],
        steps: [{ text: 'Do', done: false }],
        acceptance: [{ id: 'AC-01', ears: 'WHEN run, THE app SHALL work.', decRefs: ['DEC-001'], passes: false, evidence: '', locked: true }],
      }],
    }));
    assert.equal(spawnSync(process.execPath, [validator, stateFile], { encoding: 'utf8' }).status, 0);

    // v2 board with typed slice, contractRefs, adrRefs, migrationRef, initCommand (must NEVER execute!)
    const sentinel = path.join(tmp, 'init-ran.sentinel');
    const v2State = {
      version: 2,
      feature: 'v2-demo',
      boardStatus: 'IN_PROGRESS',
      verificationCommand: 'npm test',
      initCommand: { command: [process.execPath, '-e', `require('node:fs').writeFileSync(${JSON.stringify(sentinel)}, 'ran')`], timeoutMs: 5000 },
      decisions: [{ id: 'DEC-001', statement: 'Use v2', rejected: 'None', appliesTo: ['#01'], locked: true }],
      tickets: [{
        id: '#01', wave: 'Wave 1', type: 'feature', sliceType: 'vertical',
        title: 'API slice', file: 'tickets/01-api.md', status: 'in-progress',
        blockedBy: [], externalBlocker: null,
        contractRefs: ['docs/openapi.yaml'], migrationRef: 'migrations/001.sql', adrRefs: ['ADR-0007'],
        touchpoints: ['MODIFY src/a.js'],
        steps: [{ text: 'Impl', done: false }],
        acceptance: [{ id: 'AC-01', ears: 'WHEN called, THE api SHALL return 200.', decRefs: ['DEC-001'], passes: false, evidence: '', locked: true }],
      }],
    };
    fs.writeFileSync(stateFile, JSON.stringify(v2State, null, 2));
    const brief = spawnSync(process.execPath, [validator, stateFile, '--brief=#01'], { encoding: 'utf8' });
    assert.equal(brief.status, 0, brief.stderr);
    const parsedBrief = JSON.parse(brief.stdout);
    assert.equal(parsedBrief.type, 'feature');
    assert.equal(parsedBrief.sliceType, 'vertical');
    assert.deepEqual(parsedBrief.contractRefs, ['docs/openapi.yaml']);
    assert.equal(parsedBrief.migrationRef, 'migrations/001.sql');
    assert.deepEqual(parsedBrief.adrRefs, ['ADR-0007']);
    assert.ok(parsedBrief.initCommand);
    assert.equal(fs.existsSync(sentinel), false, '--brief must NEVER execute initCommand');

    // Invalid type / sliceType fail closed
    for (const badPatch of [{ type: 'epic' }, { sliceType: 'horizontal' }]) {
      const bad = structuredClone(v2State);
      Object.assign(bad.tickets[0], badPatch);
      fs.writeFileSync(stateFile, JSON.stringify(bad));
      const res = spawnSync(process.execPath, [validator, stateFile], { encoding: 'utf8' });
      assert.equal(res.status, 1);
    }

    // maxTouchpoints boundary: 8 quiet vs 9 emits warning (still exit 0)
    const tp8 = structuredClone(v2State);
    tp8.tickets[0].touchpoints = Array.from({ length: 8 }, (_, i) => `src/f${i}.js`);
    fs.writeFileSync(stateFile, JSON.stringify(tp8));
    const res8 = spawnSync(process.execPath, [validator, stateFile], { encoding: 'utf8' });
    assert.equal(res8.status, 0);
    assert.doesNotMatch(res8.stderr, /maxTouchpoints/);

    const tp9 = structuredClone(v2State);
    tp9.tickets[0].touchpoints = Array.from({ length: 9 }, (_, i) => `src/f${i}.js`);
    fs.writeFileSync(stateFile, JSON.stringify(tp9));
    const res9 = spawnSync(process.execPath, [validator, stateFile], { encoding: 'utf8' });
    assert.equal(res9.status, 0);
    assert.match(res9.stderr, /maxTouchpoints=8/);

    // --check-scope: clean -> 0, out-of-scope warn -> 0, strict -> 1
    fs.writeFileSync(stateFile, JSON.stringify(v2State));
    fs.mkdirSync(path.join(tmp, 'src'), { recursive: true });
    fs.writeFileSync(path.join(tmp, 'src/a.js'), 'export const a = 1;\n');
    const cleanScope = spawnSync(process.execPath, [validator, stateFile, '--check-scope'], { encoding: 'utf8' });
    assert.equal(cleanScope.status, 0, cleanScope.stderr);

    fs.writeFileSync(path.join(tmp, 'src/extra.js'), 'export const extra = 2;\n');
    const warnScope = spawnSync(process.execPath, [validator, stateFile, '--check-scope'], { encoding: 'utf8' });
    assert.equal(warnScope.status, 0, warnScope.stderr);
    assert.match(warnScope.stderr, /src\/extra\.js/);

    const strictScope = spawnSync(process.execPath, [validator, stateFile, '--check-scope', '--strict'], { encoding: 'utf8' });
    assert.equal(strictScope.status, 1);
    assert.match(strictScope.stderr, /src\/extra\.js/);
    assert.equal(fs.existsSync(sentinel), false, '--check-scope must NEVER execute initCommand');
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('v7 align workflow skills (#35): core workflow skills & rubric align to v7.0 contracts', () => {
  const read = (rel) => fs.readFileSync(path.join(repoRoot, rel), 'utf8');
  const discover = read('.agents/skills/discover/SKILL.md');
  assert.match(discover, /\/project-init/);
  assert.match(discover, /docs\/PRD\.md/);
  assert.match(discover, /CODEMAP\.md/);
  assert.match(discover, /--check-stale/);

  const toSpec = read('.agents/skills/to-spec/SKILL.md');
  assert.match(toSpec, /CODEMAP\.md/);
  assert.match(toSpec, /docs\/ARCHITECTURE\.md/);
  assert.match(toSpec, /docs\/SCHEMA\.md/);
  assert.match(toSpec, /docs\/openapi\.yaml/);
  assert.match(toSpec, /harness\.json/);

  const implement = read('.agents/skills/implement/SKILL.md');
  assert.match(implement, /--check-stale/);
  assert.match(implement, /CODEMAP\.md/);
  assert.match(implement, /initCommand/);
  assert.match(implement, /--check-scope/);
  assert.doesNotMatch(implement, /invoke_subagent|wave-execute/);

  const codeReview = read('.agents/skills/code-review/SKILL.md');
  assert.match(codeReview, /--check-scope/);
  assert.match(codeReview, /CODEMAP\.md/);
  assert.match(codeReview, /sqlGuard/);
  assert.match(codeReview, /prodConsole/);
  assert.match(codeReview, /localhostUrl/);

  const rubric = read('.agents/skills/code-review/references/review-rubric.md');
  assert.match(rubric, /contractRefs/);
  assert.match(rubric, /--check-scope/);
  assert.match(rubric, /sqlGuard/);
  assert.match(rubric, /docs\/SCHEMA\.md/);
  assert.match(rubric, /CODEMAP\.md/);

  const dbMig = read('.agents/skills/database-migration/SKILL.md');
  assert.match(dbMig, /sqlGuard/);
  assert.match(dbMig, /docs\/SCHEMA\.md/);
  assert.match(dbMig, /CODEMAP\.md/);
});

test('v7 aac doctor (#36): clean/warn/strict/JSON, broken links, malformed configs, symlink safety, and explicit --run-init', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'aac-v7-doctor-'));
  const outside = fs.mkdtempSync(path.join(os.tmpdir(), 'aac-v7-doctor-out-'));
  try {
    const cli = path.join(repoRoot, 'bin/cli.mjs');
    const scanScript = path.join(repoRoot, '.agents/skills/index-project/scripts/scan-repo.mjs');
    const runDoc = (dir, extra = []) => spawnSync(process.execPath, [cli, 'doctor', '--target', dir, ...extra], { encoding: 'utf8' });

    // Missing target dir -> exit 1 + valid JSON
    const missingDir = path.join(tmp, 'does-not-exist');
    const missRes = runDoc(missingDir, ['--json']);
    assert.equal(missRes.status, 1);
    const missJson = JSON.parse(missRes.stdout);
    assert.equal(missJson.ok, false);
    assert.equal(missJson.status, 'fail');

    // Initialize clean fixture repo
    const repo = path.join(tmp, 'app');
    fs.mkdirSync(repo, { recursive: true });
    fs.writeFileSync(path.join(repo, 'package.json'), JSON.stringify({ name: 'doc-app', version: '1.0.0' }));
    assert.equal(spawnSync(process.execPath, [cli, 'init', '--target', repo], { encoding: 'utf8' }).status, 0);

    // Freshly initialized repo has placeholder CONTEXT.md + missing CODEMAP.md -> warn (exit 0 default, exit 1 --strict)
    const warnDefault = runDoc(repo, ['--json']);
    assert.equal(warnDefault.status, 0, warnDefault.stdout + warnDefault.stderr);
    const warnJson = JSON.parse(warnDefault.stdout);
    assert.equal(warnJson.ok, true);
    assert.equal(warnJson.status, 'warn');
    assert.ok(warnJson.checks.find((c) => c.id === 'context' && c.status === 'warn' && c.remediation));
    assert.ok(warnJson.checks.find((c) => c.id === 'codemap' && c.status === 'warn' && c.remediation));

    const warnStrict = runDoc(repo, ['--strict', '--json']);
    assert.equal(warnStrict.status, 1);
    assert.equal(JSON.parse(warnStrict.stdout).ok, false);

    // Populate real CONTEXT.md + generate CODEMAP.md + valid docs/ -> all pass
    fs.writeFileSync(path.join(repo, 'CONTEXT.md'), '# Project Context\nVerified doc-app.\n');
    fs.mkdirSync(path.join(repo, 'docs'), { recursive: true });
    fs.writeFileSync(path.join(repo, 'docs/PRD.md'), '# PRD\nSee [Architecture](ARCHITECTURE.md).\n');
    fs.writeFileSync(path.join(repo, 'docs/ARCHITECTURE.md'), '# Architecture\nOK.\n');
    assert.equal(spawnSync(process.execPath, [scanScript, '--root', repo, '--write-codemap'], { encoding: 'utf8' }).status, 0);

    const cleanRes = runDoc(repo, ['--strict', '--json']);
    assert.equal(cleanRes.status, 0, cleanRes.stdout + cleanRes.stderr);
    const cleanJson = JSON.parse(cleanRes.stdout);
    assert.equal(cleanJson.ok, true);
    assert.equal(cleanJson.status, 'pass');
    for (const id of ['manifest', 'context', 'codemap', 'harness-config', 'markdown-links', 'init-command']) {
      assert.equal(cleanJson.checks.find((c) => c.id === id)?.status, 'pass', `Expected ${id} to pass`);
    }

    // Broken relative link in docs/ -> fail (exit 1)
    fs.writeFileSync(path.join(repo, 'docs/PRD.md'), '# PRD\nBroken [Missing](NOPE.md).\n');
    const brokenRes = runDoc(repo, ['--json']);
    assert.equal(brokenRes.status, 1);
    assert.equal(JSON.parse(brokenRes.stdout).checks.find((c) => c.id === 'markdown-links')?.status, 'fail');
    fs.writeFileSync(path.join(repo, 'docs/PRD.md'), '# PRD\nSee [Architecture](ARCHITECTURE.md).\n');

    // Symlink escape in docs/ -> fail (SEC-001), skip cleanly on unprivileged Windows
    const outsideSecret = path.join(outside, 'secret.md');
    fs.writeFileSync(outsideSecret, '# outside\n');
    let symlinkCreated = false;
    try {
      fs.symlinkSync(outsideSecret, path.join(repo, 'docs/escape.md'));
      symlinkCreated = true;
    } catch (err) {
      if (err?.code !== 'EPERM' && err?.code !== 'EACCES') throw err;
    }
    if (symlinkCreated) {
      const symRes = runDoc(repo, ['--json']);
      assert.equal(symRes.status, 1);
      assert.equal(JSON.parse(symRes.stdout).checks.find((c) => c.id === 'markdown-links')?.status, 'fail');
      fs.unlinkSync(path.join(repo, 'docs/escape.md'));
    }

    // Malformed harness.json -> fail cleanly with remediation
    fs.writeFileSync(path.join(repo, '.agents/harness.json'), '{bad json');
    const badCfg = runDoc(repo, ['--json']);
    assert.equal(badCfg.status, 1);
    const badCfgObj = JSON.parse(badCfg.stdout).checks.find((c) => c.id === 'harness-config');
    assert.equal(badCfgObj?.status, 'fail');
    assert.ok(badCfgObj?.remediation);

    // Valid harness.json with initCommand -> NEVER executes without --run-init, executes with --run-init
    const sentinel = path.join(repo, '.init-sentinel');
    fs.writeFileSync(path.join(repo, '.agents/harness.json'), JSON.stringify({
      version: 2,
      initCommand: {
        command: [process.execPath, '-e', `require('node:fs').writeFileSync(${JSON.stringify(sentinel)}, 'ok')`],
        timeoutMs: 5000,
      },
    }));
    const noRun = runDoc(repo, ['--json']);
    assert.equal(noRun.status, 0, noRun.stdout + noRun.stderr);
    assert.equal(fs.existsSync(sentinel), false, 'doctor MUST NOT run initCommand without --run-init');
    assert.match(JSON.parse(noRun.stdout).checks.find((c) => c.id === 'init-command')?.message || '', /--run-init/);

    const withRun = runDoc(repo, ['--run-init', '--json']);
    assert.equal(withRun.status, 0, withRun.stdout + withRun.stderr);
    assert.equal(fs.existsSync(sentinel), true, 'doctor --run-init should execute argv initCommand');

    // Secret redaction when --run-init fails with a token on stderr
    const fakeToken = 'ghp_' + '1234567890abcdefghij123456';
    fs.writeFileSync(path.join(repo, '.agents/harness.json'), JSON.stringify({
      version: 2,
      initCommand: {
        command: [process.execPath, '-e', `process.exit((console.error('auth failed ${fakeToken}'), 1))`],
        timeoutMs: 5000,
      },
    }));
    const failInit = runDoc(repo, ['--run-init', '--json']);
    assert.equal(failInit.status, 1);
    assert.equal(failInit.stdout.includes(fakeToken), false);
    assert.match(failInit.stdout, /<REDACTED(?::[a-z-]+)?>/);

    // User-modified managed file -> warn (exit 0, exit 1 under --strict) consistent with upgrade preservation
    fs.writeFileSync(path.join(repo, 'AGENTS.md'), '# Modified\n');
    fs.unlinkSync(path.join(repo, '.agents/harness.json'));
    const modManifest = runDoc(repo, ['--json']);
    assert.equal(modManifest.status, 0);
    assert.equal(JSON.parse(modManifest.stdout).checks.find((c) => c.id === 'manifest')?.status, 'warn');
    assert.equal(runDoc(repo, ['--strict', '--json']).status, 1);

    // Missing managed file -> fail (exit 1)
    fs.unlinkSync(path.join(repo, 'AGENTS.md'));
    const missManifest = runDoc(repo, ['--json']);
    assert.equal(missManifest.status, 1);
    assert.equal(JSON.parse(missManifest.stdout).checks.find((c) => c.id === 'manifest')?.status, 'fail');
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
    fs.rmSync(outside, { recursive: true, force: true });
  }
});

test('v7 evals and docs parity (#37): eval:smoke script, tarball exclusion, and docs parity', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(repoRoot, 'package.json'), 'utf8'));
  assert.equal(pkg.scripts['eval:smoke'], 'node tests/evals/run-evals.mjs');
  assert.equal(fs.existsSync(path.join(repoRoot, 'tests/evals/run-evals.mjs')), true);
  assert.equal(pkg.files.some((entry) => entry.includes('tests')), false, 'tests/evals/ must stay excluded from published tarball');

  const skillsDir = path.join(repoRoot, '.agents/skills');
  assert.equal(fs.readdirSync(skillsDir).length, 22, 'Repo must expose 22 skills (21 workflow + 1 legacy)');
  assert.ok(fs.statSync(path.join(repoRoot, 'AGENTS.md')).size < 2500);

  for (const doc of ['CONTEXT.md', 'README.md', 'docs/agents/skill-directory.md']) {
    const content = fs.readFileSync(path.join(repoRoot, doc), 'utf8');
    assert.match(content, /project-init/, `${doc} must document project-init`);
    assert.match(content, /CODEMAP\.md/, `${doc} must document CODEMAP.md`);
  }
  for (const doc of ['CONTEXT.md', 'README.md']) {
    const content = fs.readFileSync(path.join(repoRoot, doc), 'utf8');
    assert.match(content, /doctor/, `${doc} must document aac doctor`);
    assert.match(content, /harness-presets/, `${doc} must document harness-presets`);
    assert.match(content, /eval:smoke/, `${doc} must document eval:smoke`);
  }
});

test('v7 deep pre-release audit regressions: git-guard, policy-rules, cli, scan-repo, audit-diff, validate-board', () => {
  const gitGuard = require(path.join(repoRoot, '.agents/git-guard.cjs'));
  const policy = require(path.join(repoRoot, '.agents/policy-rules.cjs'));
  const postCmd = require(path.join(repoRoot, '.agents/post-command.cjs'));
  const cliPath = path.join(repoRoot, 'bin/cli.mjs');
  const scanScript = path.join(repoRoot, '.agents/skills/index-project/scripts/scan-repo.mjs');
  const auditScript = path.join(repoRoot, '.agents/skills/implement/scripts/audit-diff.mjs');
  const validateScript = path.join(repoRoot, '.agents/skills/to-tickets/scripts/validate-board.mjs');

  // 1. git-guard.cjs bypass matrix
  const blockedCmds = [
    'git reset "--hard"',
    '"git" push --force origin feature',
    'git -c alias.p=push p origin main',
    'git -c core.hooksPath=/dev/null push origin feature',
    'echo $(git push origin main)',
    'echo `git push origin main`',
    '(git push origin main)',
    '{ git push origin main; }',
    'bash -c -- "git push --force origin feature"',
    'cmd /c"git push origin main"',
    'powershell -EncodedCommand Z2l0IHB1c2g=',
    'node -e "cp.execSync(\'git push origin main\')"',
    'git push origin +main',
    'git push origin refs/heads/"main"',
    'git push -uf origin feature',
    'git push --force=true origin feature',
    'git push --delete origin v1.0.0',
    'git push origin :v1.0.0',
    'git push --prune origin',
    'git switch -C main',
    'git branch -d -f main',
    'git stash drop',
    'git update-ref -d refs/heads/main',
    'git config --global core.hooksPath /tmp/hooks',
  ];
  for (const cmd of blockedCmds) {
    const res = gitGuard({ toolCall: { args: { CommandLine: cmd } } });
    assert.equal(res.decision, 'force_ask', `Expected force_ask for: ${cmd}`);
  }
  assert.equal(gitGuard({ toolCall: { args: {} } }).decision, 'force_ask', 'Missing CommandLine must fail closed');
  assert.equal(gitGuard({ toolCall: { args: { CommandLine: 'git push --force-with-lease origin feature' } } }).decision, 'allow');
  assert.equal(gitGuard({ toolCall: { args: { CommandLine: 'git push origin feature/login' } } }).decision, 'allow');

  // 2. policy-rules.cjs secret & ReplacementChunks sqlGuard & localhostUrl & prodConsole
  assert.equal(policy.isSecretExempt('src/foo.example.ts'), false, 'Code files named *.example.ts must be secret-scanned');
  assert.equal(policy.isSecretExempt('.env.example'), true);
  assert.ok(policy.matchSecretRules('sk_' + 'live_1234567890abcdefgh').includes('stripe-key'));
  assert.ok(policy.matchSecretRules('glpat-' + '1234567890abcdefghij').includes('gitlab-pat'));
  assert.ok(policy.matchSecretRules('sk-' + 'a'.repeat(48)).includes('openai-key'));
  assert.ok(policy.matchSecretRules('Authorization: ' + 'Bearer eyJhbGciOiJIUzI1NiJ9.abcdefghij').includes('auth-header'));
  assert.ok(policy.matchSecretRules('sqlserver://' + 'sa:p@ss@db.internal/app').includes('db-uri-password'));
  assert.equal(policy.hardcodedUrlRe.test('https://localhost.example.com/api'), false);
  assert.equal(policy.hardcodedUrlRe.test('ws://[::1]:3000/socket'), true);

  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'aac-audit-reg-'));
  try {
    // ReplacementChunks newline bypass fixed
    const chunkRes = policy.evaluateWriteGuard({
      workspacePaths: [tmp],
      toolCall: {
        args: {
          TargetFile: path.join(tmp, 'db/migrations/001.sql'),
          ReplacementChunks: [{ ReplacementContent: '-- note\nDROP TABLE users;\n' }],
        },
      },
    });
    assert.equal(chunkRes.rule, 'sql-guard', 'ReplacementChunks must not bypass sqlGuard via JSON.stringify');

    // SQL literal string must not trigger DROP TABLE
    assert.equal(policy.evaluateSqlMigration("INSERT INTO audit_log VALUES ('DROP TABLE attempted');", 'db/002.sql', {}), null);
    // Optional COLUMN keyword in ALTER TABLE ... TYPE
    assert.ok(policy.evaluateSqlMigration('ALTER TABLE users ALTER age TYPE bigint;', 'db/003.sql', {}));

    // Malformed harness.json fails closed even on .md edits
    fs.mkdirSync(path.join(tmp, '.agents'), { recursive: true });
    fs.writeFileSync(path.join(tmp, '.agents/harness.json'), '{bad');
    assert.equal(policy.evaluateWriteGuard({
      workspacePaths: [tmp],
      toolCall: { args: { TargetFile: path.join(tmp, 'README.md'), Content: 'hi' } },
    }).decision, 'force_ask');

    // post-command OSC ANSI strip + oversized hook guard
    assert.equal(postCmd.stripAnsiAndCr('\x1b]0;title\x07hello'), 'hello');
    const hookCfg = JSON.parse(fs.readFileSync(path.join(repoRoot, '.agents/hooks.json'), 'utf8'));
    const pcCmd = hookCfg['post-command-output-filter'].PostToolUse[0].hooks[0].command;
    const bigPayload = JSON.stringify({ result: 'x'.repeat(4200000) });
    assert.match(runHookRaw(pcCmd, bigPayload).overwriteResult || '', /exceeded the 4 MB/i);

    // bin/cli.mjs flag validation: --target --dry-run must NOT create ./--dry-run
    const badFlag = spawnSync(process.execPath, [cliPath, 'init', '--target', '--dry-run'], { cwd: tmp, encoding: 'utf8' });
    assert.equal(badFlag.status, 1);
    assert.equal(fs.existsSync(path.join(tmp, '--dry-run')), false);

    // CRLF .gitignore idempotency
    const crlfRepo = path.join(tmp, 'crlf');
    fs.mkdirSync(crlfRepo, { recursive: true });
    fs.writeFileSync(path.join(crlfRepo, '.gitignore'), 'node_modules/\r\n.scratch/*\r\n');
    assert.equal(spawnSync(process.execPath, [cliPath, 'init', '--target', crlfRepo], { encoding: 'utf8' }).status, 0);
    const gi = fs.readFileSync(path.join(crlfRepo, '.gitignore'), 'utf8');
    assert.equal((gi.match(/\.scratch\/\*/g) || []).length, 1);

    // scan-repo.mjs: excludeGlobs, CRLF hash determinism, CommonJS exports, strict JSON stale output, tight truncation keeps header
    const srRepo = path.join(tmp, 'sr');
    fs.mkdirSync(path.join(srRepo, 'src'), { recursive: true });
    fs.mkdirSync(path.join(srRepo, '.agents'), { recursive: true });
    fs.writeFileSync(path.join(srRepo, '.agents/harness.json'), JSON.stringify({
      version: 2,
      codemap: { maxBytes: 4096, excludeGlobs: ['**/*.g.dart'] },
    }));
    fs.writeFileSync(path.join(srRepo, 'package.json'), '{\n  "name": "sr"\n}\n');
    fs.writeFileSync(path.join(srRepo, 'src/gen.g.dart'), 'class GeneratedNoise {}\n');
    fs.writeFileSync(path.join(srRepo, 'src/util.cjs'), 'function myHelper() {}\nmodule.exports = { myHelper };\n');
    assert.equal(spawnSync(process.execPath, [scanScript, '--root', srRepo, '--write-codemap'], { encoding: 'utf8' }).status, 0);
    const cm = fs.readFileSync(path.join(srRepo, '.agents/memory/CODEMAP.md'), 'utf8');
    assert.match(cm, /<!-- aac-codemap:/);
    assert.equal(cm.includes('GeneratedNoise'), false, 'excludeGlobs must filter **/*.g.dart');
    assert.match(cm, /myHelper/, 'CommonJS module.exports symbols should be extracted');
    // Switch package.json to CRLF -> must STILL be FRESH
    fs.writeFileSync(path.join(srRepo, 'package.json'), '{\r\n  "name": "sr"\r\n}\r\n');
    const crlfFresh = spawnSync(process.execPath, [scanScript, '--root', srRepo, '--check-stale', '--json'], { encoding: 'utf8' });
    assert.equal(crlfFresh.status, 0, crlfFresh.stderr + crlfFresh.stdout);
    // Missing --root value -> exit 1
    assert.equal(spawnSync(process.execPath, [scanScript, '--root'], { encoding: 'utf8' }).status, 1);

    // audit-diff.mjs: +++ line inside hunk must not bypass secret scanning
    const gitEnv = { ...process.env, GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@t.test', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@t.test' };
    const adRepo = path.join(tmp, 'ad');
    fs.mkdirSync(adRepo, { recursive: true });
    execFileSync('git', ['init', '-q'], { cwd: adRepo, env: gitEnv });
    fs.writeFileSync(path.join(adRepo, 'app.js'), 'let counter = 0;\n');
    execFileSync('git', ['add', '.'], { cwd: adRepo, env: gitEnv });
    execFileSync('git', ['commit', '-qm', 'init'], { cwd: adRepo, env: gitEnv });
    const fakeStripe = 'sk_live_' + '1234567890abcdefghij';
    fs.writeFileSync(path.join(adRepo, 'app.js'), `let counter = 0;\n++counter;\nconst k = "${fakeStripe}";\n`);
    const adRes = spawnSync(process.execPath, [auditScript, '--root', adRepo], { encoding: 'utf8' });
    assert.equal(adRes.status, 1, '+++ line in hunk must not bypass audit-diff.mjs secret check');
    assert.match(adRes.stderr, /stripe-key/);
    assert.equal(adRes.stderr.includes(fakeStripe), false);

    // validate-board.mjs: #01 vs #1 collision & SPRINT.md title with `ready`
    const vbDir = path.join(tmp, 'vb');
    fs.mkdirSync(vbDir, { recursive: true });
    fs.writeFileSync(path.join(vbDir, 'STATE.json'), JSON.stringify({
      version: 2,
      boardStatus: 'BLOCKED',
      decisions: [],
      tickets: [
        { id: '#01', title: 'First', status: 'blocked', wave: 'Wave 1', blockedBy: [], acceptance: [{ id: 'AC-1', ears: 'WHEN x, THE y SHALL z.', passes: false }] },
        { id: '#1', title: 'Dup', status: 'ready', wave: 'Wave 1', blockedBy: [], acceptance: [{ id: 'AC-1', ears: 'WHEN x, THE y SHALL z.', passes: false }] },
      ],
    }));
    const dupRes = spawnSync(process.execPath, [validateScript, path.join(vbDir, 'STATE.json')], { encoding: 'utf8' });
    assert.equal(dupRes.status, 1);
    assert.match(dupRes.stderr, /Duplicate ticket ID/);

    fs.writeFileSync(path.join(vbDir, 'STATE.json'), JSON.stringify({
      version: 2,
      boardStatus: 'BLOCKED',
      decisions: [],
      tickets: [
        { id: '#01', title: 'Mark `ready` tickets', status: 'blocked', wave: 'Wave 1', blockedBy: [], acceptance: [{ id: 'AC-1', ears: 'WHEN x, THE y SHALL z.', passes: false }] },
      ],
    }));
    fs.writeFileSync(path.join(vbDir, 'SPRINT.md'), '# Board\n- **Board Status**: `BLOCKED`\n\n| Wave | Ticket | Title | Status | Blocked By |\n| :--- | :--- | :--- | :---: | :--- |\n| `Wave 1` | [`#01`](tickets/01.md) | Mark `ready` tickets | `blocked` | `None` |\n');
    const titleRes = spawnSync(process.execPath, [validateScript, path.join(vbDir, 'STATE.json')], { encoding: 'utf8' });
    assert.equal(titleRes.status, 0, titleRes.stderr);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('Open-source & SEO metadata consistency: package.json, LICENSE, CODE_OF_CONDUCT, and README parity', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(repoRoot, 'package.json'), 'utf8'));
  const readme = fs.readFileSync(path.join(repoRoot, 'README.md'), 'utf8');
  const license = fs.readFileSync(path.join(repoRoot, 'LICENSE'), 'utf8');
  const cocPath = path.join(repoRoot, 'CODE_OF_CONDUCT.md');

  // Canonical description & keyword hygiene (mirrors GitHub repo metadata limits)
  assert.ok(typeof pkg.description === 'string' && pkg.description.length >= 40 && pkg.description.length <= 220);
  assert.ok(readme.includes(pkg.description), 'README.md intro must match package.json canonical description');
  assert.ok(Array.isArray(pkg.keywords) && pkg.keywords.length >= 10 && pkg.keywords.length <= 20);
  assert.equal(new Set(pkg.keywords).size, pkg.keywords.length, 'package.json keywords must be unique');
  for (const kw of pkg.keywords) {
    assert.match(kw, /^[a-z0-9][a-z0-9-]*$/, `Keyword '${kw}' must be lowercase kebab-case (valid GitHub topic + npm keyword)`);
  }

  // Entry points & package metadata
  assert.equal(pkg.main, 'bin/cli.mjs');
  assert.equal(pkg.exports?.['.'], './bin/cli.mjs');
  assert.equal(pkg.exports?.['./package.json'], './package.json');
  assert.equal(pkg.bin?.aac, 'bin/cli.mjs');
  assert.equal(pkg.bin?.['aac-core'], 'bin/cli.mjs');
  assert.equal(pkg.publishConfig?.access, 'public');
  assert.equal(pkg.engines?.node, '>=22.0.0');
  assert.equal(pkg.homepage, 'https://github.com/rafaelghif/antigravity-agents-core');
  assert.equal(pkg.repository?.url, 'git+https://github.com/rafaelghif/antigravity-agents-core.git');
  assert.equal(pkg.bugs?.url, 'https://github.com/rafaelghif/antigravity-agents-core/issues');

  // License & warranty disclaimer parity
  assert.equal(pkg.license, 'MIT');
  assert.match(license, /^MIT License\b/);
  assert.match(license, /WITHOUT WARRANTY OF ANY KIND/i);
  assert.match(readme, /MIT License/);
  assert.match(readme, /AS IS/);

  // Open-source community files & README references
  assert.equal(fs.existsSync(cocPath), true, 'CODE_OF_CONDUCT.md must exist');
  assert.ok(pkg.files.includes('CODE_OF_CONDUCT.md'), 'CODE_OF_CONDUCT.md must be included in npm package files');
  assert.match(readme, /\(CODE_OF_CONDUCT\.md\)/);
  assert.match(readme, /\(CONTRIBUTING\.md\)/);
  assert.match(readme, /\(SECURITY\.md\)/);
  assert.match(readme, /img\.shields\.io\/npm\/v\/@rafaelghif\/aac-core/);
  assert.match(readme, /img\.shields\.io\/npm\/dm\/@rafaelghif\/aac-core/);
  assert.match(readme, /img\.shields\.io\/github\/stars\/rafaelghif\/antigravity-agents-core/);
  assert.match(readme, /img\.shields\.io\/github\/actions\/workflow\/status\/rafaelghif\/antigravity-agents-core\/verify\.yml/);
});
test('SessionStart follows canonical resume across the state byte limit', () => {
  const { buildSessionStart } = require('../.agents/session-start.cjs');
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'aac-resume-'));
  try {
    const dir = path.join(root, '.agents/memory/sprint');
    fs.mkdirSync(dir, { recursive: true });
    fs.mkdirSync(path.join(root, '.scratch'));
    fs.writeFileSync(path.join(root, '.scratch/handoff.md'), 'other-branch #88 publish');
    fs.writeFileSync(path.join(dir, 'SPRINT.md'), '| [#99](old.md) | `ready` |');
    const file = path.join(dir, 'STATE.json');
    const tickets = ['ready', 'in-progress', 'blocked', 'in-review'].map((status, i) => ({
      id: '#' + (11 + i), title: 'Task ' + i, file: 'tickets/' + (11 + i) + '-task.md',
      status, blockedBy: [], externalBlocker: status === 'blocked' ? 'vendor' : null,
      steps: [{ text: 'Check result', done: false }], acceptance: [],
    }));
    const json = JSON.stringify({ version: 1, boardStatus: 'IN_PROGRESS', decisions: [], tickets });
    for (const bytes of [65535, 65536, 65537]) {
      fs.writeFileSync(file, json.padEnd(bytes));
      const result = execFileSync(process.execPath, [path.join(repoRoot, '.agents/skills/to-tickets/scripts/validate-board.mjs'), file, '--resume']);
      const selected = JSON.parse(result).candidates[0].id;
      assert.equal(selected, '#14');
      const message = JSON.stringify(buildSessionStart({ cwd: root }));
      assert.doesNotMatch(message, /#99|#88|scratch|publish/);
      if (bytes > 65536) assert.match(message, /--resume/);
      else {
        assert.ok(message.includes('--brief=' + selected));
        assert.match(message, /PROGRESS.md tail/);
      }
      assert.doesNotMatch(JSON.stringify(buildSessionStart({ cwd: root, rootConversationId: 'a', conversationId: 'b' })), /brief|resume|scratch/);
    }
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

const samples = require('./fixtures/detector-samples.json');

test('Wave 3 guards deny invalid transport and preserve policy decisions', () => {
  const hooks = require(hooksJsonPath);
  for (const key of ['git-destructive-guard', 'production-no-mock-guard']) {
    const cmd = hookCommand(hooks, key);
    for (const input of ['{private-marker', '', 'null', '[]', JSON.stringify({ value: 'private-marker'.repeat(160000) }), '{}']) {
      const result = runHookRaw(cmd, input);
      assert.equal(result.decision, 'deny');
      assert.doesNotMatch(JSON.stringify(result), /private-marker/);
    }
  }
});

test('Wave 3 Stop invalidates busy evidence and rechecks only once', async () => {
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'aac-idle-'));
  try {
    execFileSync('git', ['init', '-q'], { cwd });
    const cache = path.join(cwd, '.git/aac-stop-cache.json');
    fs.writeFileSync(cache, '{"fp":"old"}');
    const cmd = require(hooksJsonPath)['quality-gate-stop-sensor'].Stop[0].command;
    const input = { workspacePaths: [cwd], fullyIdle: false, terminationReason: 'NO_TOOL_CALL' };
    const writer = new Promise((resolve, reject) => {
      setTimeout(() => fs.promises.writeFile(path.join(cwd, 'change.js'), 'export const value = 1;').then(resolve, reject), 50);
    });
    const busy = runHook(cmd, input);
    assert.equal(busy.decision, 'continue');
    assert.match(busy.reason, /idle/i);
    assert.equal(fs.existsSync(cache), false);
    await writer;
    for (const extra of [{ continuationActive: true }, { terminationReason: 'USER_CANCELED' }]) {
      assert.equal(runHook(cmd, { ...input, ...extra }).decision, 'allow');
      assert.equal(fs.existsSync(cache), false);
    }
    assert.equal(runHook(cmd, { ...input, fullyIdle: true }).decision, 'allow');
    assert.equal(fs.existsSync(cache), false, 'Stop caching is opt-in');
    assert.equal(runHook(cmd, { ...input, fullyIdle: true }, repoRoot, { AAC_STOP_CACHE: '1' }).decision, 'allow');
    assert.ok(fs.existsSync(cache));
    assert.equal(runHook(cmd, { ...input, fullyIdle: undefined }).decision, 'allow');
  } finally { fs.rmSync(cwd, { recursive: true, force: true }); }
});

test('Wave 3 detectors protect the main suite across audit, write and Stop', () => {
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'aac-detectors-'));
  const file = 'tests/aac.test.mjs';
  const fixture = 'tests/fixtures/detector-samples.json';
  const hooks = require(hooksJsonPath);
  const secret = 'sk_' + 'live_' + 'a'.repeat(24);
  try {
    execFileSync('git', ['init', '-q'], { cwd });
    fs.mkdirSync(path.join(cwd, 'tests/fixtures'), { recursive: true });
    fs.mkdirSync(path.join(cwd, '.agents'));
    fs.copyFileSync(path.join(repoRoot, '.agents/harness.json'), path.join(cwd, '.agents/harness.json'));
    fs.copyFileSync(path.join(repoRoot, fixture), path.join(cwd, fixture));
    for (const [target, content, decision, pattern] of [
      [fixture, fs.readFileSync(path.join(cwd, fixture), 'utf8'), 'allow', null],
      [file, samples.skip[1], 'ask', /TEST-TAMPER/i],
      [file, 'const key = "' + secret + '";', 'force_ask', /stripe-key/i],
    ]) {
      fs.writeFileSync(path.join(cwd, target), content);
      const audit = spawnSync(process.execPath, [path.join(repoRoot, '.agents/skills/implement/scripts/audit-diff.mjs')], { cwd, encoding: 'utf8' });
      const write = runHook(hookCommand(hooks, 'production-no-mock-guard'), { workspacePaths: [cwd], toolCall: { args: { TargetFile: target, CodeContent: content } } });
      const stop = runHook(hooks['quality-gate-stop-sensor'].Stop[0].command, { workspacePaths: [cwd], fullyIdle: true, terminationReason: 'NO_TOOL_CALL' });
      const log = audit.stdout + audit.stderr;
      assert.equal((log + JSON.stringify([write, stop])).includes(secret), false);
      assert.equal(audit.status, pattern ? 1 : 0, log);
      assert.equal(write.decision, decision);
      assert.equal(stop.decision, pattern ? 'continue' : 'allow', stop.reason);
      if (pattern) assert.match(log, pattern);
      if (decision === 'force_ask') {
        assert.match(stop.reason, /stripe-key.*REDACTED/);
        assert.match(write.reason, /stripe-key.*REDACTED/);
      }
    }
  } finally { fs.rmSync(cwd, { recursive: true, force: true }); }
});

test('Wave 3 packed inventory requires the CLI and README and rejects local state', async () => {
  const { checkInventory } = await import('./check-package.mjs');
  const files = ['package.json', 'README.md', '.agents/hooks.json',
    ...fs.readdirSync(path.join(repoRoot, 'bin')).map(name => 'bin/' + name),
    ...fs.readdirSync(path.join(repoRoot, '.agents')).filter(name => name.endsWith('.cjs')).map(name => '.agents/' + name)];
  checkInventory(files);
  assert.throws(() => checkInventory(files.filter(file => file !== 'bin/cli.mjs')), { message: 'Missing path: bin/cli.mjs' });
  assert.throws(() => checkInventory(files.filter(file => file !== 'README.md')), { message: 'Missing path: README.md' });
  for (const item of ['.agents/memory/sprint/STATE.json', '.agents/mcp.env', '.agents/mcp_config.json', '.agents/harness.json', '.env.local', '.npmrc', 'auth/private.pem']) {
    assert.throws(() => checkInventory([...files, item]), { message: 'Forbidden path: ' + item });
  }
});

test('suite discovery executes nested modules once and rejects incomplete runs', () => {
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'aac-discovery-'));
  try {
    const dir = path.join(cwd, 'tests');
    const nested = path.join(dir, 'nested cases');
    fs.mkdirSync(nested, { recursive: true });
    const runner = path.join(repoRoot, 'tests/run-suite.mjs');
    fs.copyFileSync(runner, path.join(dir, 'run-suite.mjs'));
    assert.equal(require('../package.json').scripts.test, 'node tests/run-suite.mjs');
    const invoke = (status, evidence) => {
      const env = cleanHookEnv();
      delete env.NODE_TEST_CONTEXT;
      delete env.NODE_TEST_WORKER_ID;
      const result = spawnSync(process.execPath, ['tests/run-suite.mjs'], { cwd, env, encoding: 'utf8', timeout: 20000 });
      const output = result.stdout + result.stderr;
      assert.equal(result.status, status, output);
      assert.match(output, evidence);
    };
    const first = path.join(dir, 'aac.test.mjs');
    const second = path.join(nested, 'second.test.mjs');
    const body = name => `import test from 'node:test';
      import fs from 'node:fs';
      test('${name}', () => fs.appendFileSync('visits', '${name}'));`;
    fs.writeFileSync(first, body('a'));
    fs.writeFileSync(second, body('b'));
    fs.writeFileSync(path.join(nested, 'helper.mjs'), "throw Error('helper must not run')");
    invoke(0, /tests 2/);
    assert.equal([...fs.readFileSync(path.join(cwd, 'visits'), 'utf8')].sort().join(''), 'ab');
    fs.writeFileSync(second, "import test from 'node:test'; import assert from 'node:assert/strict'; test('nested', () => assert.fail('nested mismatch'));");
    invoke(1, /nested mismatch/);
    fs.writeFileSync(second, "import test from 'node:test'; " + samples.skip[1]);
    invoke(1, /skipped 1/);
    fs.writeFileSync(second, "throw Error('module failed to load')");
    invoke(1, /module failed to load/);
    fs.unlinkSync(first);
    fs.writeFileSync(second, 'export const value = 1;');
    invoke(1, /tests 0/);
    fs.unlinkSync(second);
    invoke(1, /tests 0/);
  } finally {
    fs.rmSync(cwd, { recursive: true, force: true });
  }
});
