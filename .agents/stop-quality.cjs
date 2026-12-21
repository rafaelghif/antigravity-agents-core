const fs = require('node:fs');
const path = require('node:path');
const { execFileSync, spawn } = require('node:child_process');
const { createHash } = require('node:crypto');
const { performance } = require('node:perf_hooks');
const readBounded = require('./bounded-file.cjs');

const maxBytes = 8 * 1024 * 1024;
const maxFileBytes = 1024 * 1024;
const windows = process.platform === 'win32';
const manifests = ['package.json', 'pubspec.yaml', 'Cargo.toml', 'go.mod', 'pyproject.toml', 'pytest.ini', 'Package.swift', 'mix.exs'];
const isTestFile = (file) => /(\.(?:test|spec)\.[cm]?[jt]sx?|_(?:test)\.(?:dart|go|py|rb)|(?:^|\/)test_.*\.py|(?:Test|Tests)\.(?:kt|java|swift))|(?:^|\/)(?:test|tests|__tests__|integration_test|fixtures?|mocks?)\//i.test(file) && !/\.(?:md|json)$/i.test(file);
const tampering = /(?:^|\n)\+[^\n]*\b(?:\.skip\s*\(|it\.skip|test\.skip|describe\.skip|xit\s*\(|xdescribe\s*\(|skip:\s*true|@pytest\.mark\.(?:skip|xfail)|@unittest\.skip|\bt\.Skip\b|expect\s*\(\s*true\s*\)\.toBe\s*\(\s*true\s*\)|expect\s*\(\s*true\s*,\s*isTrue\s*\)|\bassert(?:\.ok)?\s*\(\s*true\s*\))/i;

function buildPlan(repoRoot, scope, git, options) {
  const target = ['--', path.relative(repoRoot, scope).split(path.sep).join('/') || '.'];
  const raw = git('status', '--porcelain=v1', '-z', '--no-renames', '--untracked-files=all', ...target);
  const status = raw.toString('utf8');
  if (!raw.equals(Buffer.from(status))) throw new Error('Unsupported Git path encoding');
  const changes = status.split('\0').slice(0, -1);
  if (changes.every((entry) => /\.md$/i.test(entry))) return null;
  if (changes.length > 4096) throw new Error('Changed-file limit');

  const hash = createHash('sha256').update('aac-stop-v2\0');
  const add = (value) => hash.update(String(Buffer.byteLength(value))).update(':').update(value);
  add(JSON.stringify([process.version, options.typecheck, options.lint, options.conversationId]));
  const head = git('rev-parse', '--verify', '--quiet', 'HEAD', { allowMissing: 1 });
  add(head);
  const staged = git('diff', '--cached', '--raw', '--no-abbrev', '-z', '--no-renames', ...target);
  add(staged);
  const workspaceByDir = new Map();
  const changed = new Map();
  const tests = [];
  let remaining = maxBytes;
  let cacheable = true;

  function findWorkspace(dir) {
    if (workspaceByDir.has(dir)) return workspaceByDir.get(dir);
    const manifest = manifests.find((name) => fs.existsSync(path.join(dir, name)));
    const workspace = manifest ? { dir, manifest } : dir === scope ? null : findWorkspace(path.dirname(dir));
    workspaceByDir.set(dir, workspace);
    return workspace;
  }

  for (const entry of changes) {
    const file = entry.slice(3);
    const absolute = path.resolve(repoRoot, file);
    const relative = path.relative(scope, absolute);
    if (!relative || path.isAbsolute(relative) || relative === '..' || relative.startsWith(`..${path.sep}`)) {
      throw new Error('Invalid Git path');
    }
    // Git reports submodules as directories and symlinks as entries. Neither is safe to fingerprint by following it.
    const info = fs.lstatSync(absolute, { throwIfNoEntry: false });
    if (info && path.relative(fs.realpathSync.native(path.dirname(absolute)), path.dirname(absolute)) !== '') {
      throw new Error('Changed path parent is a symbolic link');
    }
    if (!/\.md$/i.test(file)) {
      const workspace = findWorkspace(path.dirname(absolute));
      if (workspace) changed.set(workspace.dir, workspace);
    }
    add(entry);
    if (info && !info.isFile()) cacheable = false;
    let bytes;
    if (info?.isFile() && (cacheable || (entry.startsWith('?? ') && isTestFile(file)))) {
      if (info.size > Math.min(remaining, maxFileBytes)) {
        if (entry.startsWith('?? ') && isTestFile(file)) throw new Error('Changed test exceeds audit budget');
        cacheable = false;
      } else {
        bytes = readBounded(absolute, Math.min(remaining, maxFileBytes));
        remaining -= bytes.length;
        add(bytes);
      }
    }
    if (isTestFile(file)) {
      if (entry.startsWith('?? ')) {
        if (!bytes) throw new Error('Untracked test could not be inspected');
        if (tampering.test('+' + bytes.toString('utf8').replace(/\n/g, '\n+'))) return { tampered: true };
      } else {
        tests.push(file);
      }
    }
  }
  return { workspaces: [...changed.values()], tests, fingerprint: cacheable ? hash.digest('hex') : null };
}

function auditTests(plan, git) {
  if (plan.tests.length === 0) return true;
  const args = ['diff', '--no-ext-diff', '--no-textconv', '--text', '--no-color', '--no-renames', '--unified=0'];
  const target = ['--', ...plan.tests];
  // Inspect both staged and unstaged patches. Tracked changes may contain an arbitrary path or shell metacharacter.
  return !tampering.test(git(...args, '--cached', ...target).toString('utf8'))
    && !tampering.test(git(...args, ...target).toString('utf8'));
}

function workspaceGates(root, { dir, manifest }, { lint, typecheck }) {
  if (manifest === 'package.json') {
    const { scripts = {} } = JSON.parse(readBounded(path.join(dir, manifest), maxFileBytes));
    const lockfiles = [['pnpm', 'pnpm-lock.yaml'], ['yarn', 'yarn.lock'], ['bun', 'bun.lock'], ['bun', 'bun.lockb']];
    const manager = [dir, root].map((base) => lockfiles.find(([, lock]) => fs.existsSync(path.join(base, lock))))
      .find(Boolean)?.[0] ?? 'npm';
    const gates = [];
    if (typecheck && typeof scripts.typecheck === 'string') gates.push(['typecheck', manager, 'run', 'typecheck']);
    if (lint && typeof scripts.lint === 'string') gates.push(['lint', manager, 'run', 'lint']);
    if (typeof scripts.test === 'string' && !scripts.test.includes('no test specified')) gates.push(['test', manager, 'test']);
    return gates;
  }
  if (manifest === 'pubspec.yaml') {
    const command = /\bflutter:/i.test(readBounded(path.join(dir, manifest), maxFileBytes)) ? 'flutter' : 'dart';
    return [...(typecheck ? [['typecheck', command, 'analyze']] : []), ['test', command, 'test']];
  }
  if (manifest === 'Cargo.toml') return [...(lint ? [['lint', 'cargo', 'clippy']] : []), ['test', 'cargo', 'test']];
  if (manifest === 'go.mod') return [...(typecheck ? [['typecheck', 'go', 'vet', './...']] : []), ['test', 'go', 'test', './...']];
  if (manifest === 'Package.swift') return [['test', 'swift', 'test']];
  if (manifest === 'mix.exs') return [['test', 'mix', 'test']];
  return [['test', 'pytest']];
}

function runGate(command, args, cwd, env, timeout) {
  return new Promise((resolve) => {
    const child = spawn(command, args, { cwd, env, shell: windows, detached: !windows, windowsHide: true, stdio: 'ignore' });
    const terminate = () => {
      if (!child.pid) return;
      if (windows) {
        if (child.exitCode !== null) return;
        try {
          execFileSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], { stdio: 'ignore', timeout: 1500, windowsHide: true });
        } catch {
          child.kill();
        }
      } else {
        try {
          process.kill(-child.pid, 'SIGKILL');
        } catch {
          // The process group may already have exited.
        }
      }
    };
    let finished = false;
    const finish = (result) => {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      process.off('SIGINT', interrupt);
      process.off('SIGTERM', interrupt);
      terminate();
      resolve(result);
    };
    const interrupt = () => finish('was interrupted');
    const timer = setTimeout(() => finish('exceeded the Stop verification deadline'), timeout);
    process.once('SIGINT', interrupt);
    process.once('SIGTERM', interrupt);
    child.once('error', () => finish('could not start'));
    child.once('exit', (code) => finish(code === 0 ? null : `failed (exit ${code ?? 'signal'})`));
  });
}

const allow = { decision: 'allow' };
const fail = (reason) => ({ decision: 'continue', reason: `Quality Gate Sensor Failed: ${reason}` });

module.exports = async function checkStop(payload) {
  if (process.env.AAC_QUALITY_GATE_RUNNING || process.env.AAC_SKIP_STOP_TEST || payload.continuationActive
      || !['NO_TOOL_CALL', 'MAX_INVOCATIONS'].includes(payload.terminationReason)) return allow;
  const rawTimeout = Number(process.env.AAC_STOP_TEST_TIMEOUT_MS);
  const deadline = performance.now() + (Number.isInteger(rawTimeout) && rawTimeout >= 5000 ? Math.min(rawTimeout, 110000) : 60000);
  const left = () => Math.floor(deadline - performance.now());
  const options = {
    typecheck: !/^(0|false)$/i.test(process.env.AAC_STOP_RUN_TYPECHECK ?? ''),
    lint: !/^(0|false)$/i.test(process.env.AAC_STOP_RUN_LINT ?? ''),
    cache: !/^(1|true)$/i.test(process.env.AAC_STOP_NO_CACHE ?? ''),
    conversationId: payload.conversationId ?? '',
  };
  const roots = Array.isArray(payload.workspacePaths) ? payload.workspacePaths : [process.cwd()];
  if (roots.length > 32) return fail('Workspace limit exceeded. Run the required checks directly.');
  const checked = new Set();
  const env = { ...process.env, AAC_QUALITY_GATE_RUNNING: '1' };
  delete env.NODE_TEST_CONTEXT;
  delete env.NODE_TEST_WORKER_ID;
  for (const workspace of roots) {
    if (typeof workspace !== 'string' || !path.isAbsolute(workspace)) continue;
    let root = workspace;
    const git = (...args) => {
      const allowMissing = args.at(-1)?.allowMissing;
      if (allowMissing) args.pop();
      const timeout = Math.min(left(), 5000);
      if (timeout < 1) throw new Error('Stop deadline exceeded');
      try {
        return execFileSync('git', ['--literal-pathspecs', ...args], {
          cwd: root, env: { ...env, GIT_OPTIONAL_LOCKS: '0' }, stdio: ['ignore', 'pipe', 'ignore'],
          timeout, killSignal: 'SIGKILL', maxBuffer: maxBytes,
        });
      } catch (error) {
        if (allowMissing && allowMissing === error.status) return Buffer.alloc(0);
        throw error;
      }
    };
    const top = git('rev-parse', '--show-toplevel', { allowMissing: 128 }).toString().replace(/\r?\n$/, '');
    if (!top) continue;
    root = fs.realpathSync.native(top);
    const scope = fs.realpathSync.native(workspace);
    if (checked.has(scope)) continue;
    checked.add(scope);
    const plan = buildPlan(root, scope, git, options);
    if (!plan) continue;
    if (plan.tampered) return fail('Test tampering / skipping detected in changed tests.');
    let cacheFile;
    if (options.cache && plan.fingerprint) {
      cacheFile = path.resolve(root, git('rev-parse', '--git-path', 'aac-stop-cache.json').toString().replace(/\r?\n$/, ''));
      try {
        if (JSON.parse(readBounded(cacheFile, 1024)).fp === plan.fingerprint) continue;
      } catch {
        // Missing or unreadable evidence requires a fresh verification.
      }
    }
    if (!auditTests(plan, git)) return fail('Test tampering / skipping detected in changed tests.');
    for (const workspace of plan.workspaces) {
      for (const [gate, command, ...args] of workspaceGates(root, workspace, options)) {
        if (left() < 1) return fail('Stop verification deadline reached. Run remaining checks directly.');
        const error = await runGate(command, args, workspace.dir, env, left());
        if (error) return fail(`${gate} (${command} ${args.join(' ')}) ${error}. Inspect the workspace check directly for details.`);
      }
    }
    if (cacheFile) {
      const verified = buildPlan(root, scope, git, options);
      if (verified?.fingerprint !== plan.fingerprint) return fail('Files changed while checks ran. Review generated changes and revalidate.');
      const temp = `${cacheFile}.${process.pid}.tmp`;
      try {
        const fd = fs.openSync(temp, 'wx', 0o600);
        try {
          try {
            fs.writeFileSync(fd, JSON.stringify({ fp: plan.fingerprint }));
          } finally {
            fs.closeSync(fd);
          }
          fs.renameSync(temp, cacheFile);
        } finally {
          fs.rmSync(temp, { force: true });
        }
      } catch {
        // Cache is an optimization. Passing checks still count if the cache is unwritable.
      }
    }
  }
  return allow;
};
