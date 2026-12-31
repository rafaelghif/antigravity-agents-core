const fs = require('node:fs');
const path = require('node:path');
const { execFileSync, spawn } = require('node:child_process');
const { createHash, randomBytes } = require('node:crypto');
const { performance } = require('node:perf_hooks');
const readBounded = require('./bounded-file.cjs');
const { isTestFile, tamperingRe, matchSecretRules, redactText, appendAuditLog, inspectSprintState, remediationForGate, isContainedScratchDir } = require('./policy-rules.cjs');

let harnessConfig = null;
try {
  harnessConfig = require('./harness-config.cjs');
} catch (err) {
  if (err?.code !== 'MODULE_NOT_FOUND') throw err;
}

let sessionStart = null;
try {
  sessionStart = require('./session-start.cjs');
} catch (err) {
  if (err?.code !== 'MODULE_NOT_FOUND') throw err;
}

const maxBytes = 8 * 1024 * 1024;
const maxFileBytes = 1024 * 1024;
const maxFailureTailBytes = 4096;
const maxHookStateBytes = 64 * 1024;
const maxHookStateEntries = 32;
const maxWorkspaceConcurrency = 2;
const windows = process.platform === 'win32';
const legacyDotnetManifestRe = /\.(?:csproj|sln)$/i;
const slnxRe = /\.slnx$/i;
const ignoredEphemeral = new Set([
  '.scratch/last-gate.log',
  '.scratch/last-cmd.log',
  '.scratch/hook-audit.jsonl',
  '.scratch/hook-state.json',
]);
const manifests = [
  'package.json', 'pubspec.yaml', 'Cargo.toml', 'go.mod', 'go.work',
  'pyproject.toml', 'pytest.ini', 'uv.lock', 'poetry.lock',
  'Package.swift', 'mix.exs', 'build.gradle', 'build.gradle.kts',
  'pom.xml', 'composer.json', 'Gemfile',
];

function findManifest(dir) {
  const named = manifests.find((name) => fs.existsSync(path.join(dir, name)));
  if (named) return named;
  try {
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    // Preserve manifest-specific gates when a repo adds an SLNX during migration.
    const legacy = entries.find(({ name }) => legacyDotnetManifestRe.test(name));
    if (legacy) return legacy.name;
    return entries.find((entry) => entry.isFile() && slnxRe.test(entry.name))?.name ?? null;
  } catch {
    return null;
  }
}

function buildPlan(repoRoot, scope, git, options) {
  const target = ['--', path.relative(repoRoot, scope).split(path.sep).join('/') || '.'];
  const raw = git('status', '--porcelain=v1', '-z', '--no-renames', '--untracked-files=all', ...target);
  const status = raw.toString('utf8');
  if (!raw.equals(Buffer.from(status))) throw new Error('Unsupported Git path encoding');
  const changes = status.split('\0').slice(0, -1).filter((entry) => !ignoredEphemeral.has(entry.slice(3)));
  const verifyMarkdown = Boolean(options.cfg?.stop?.verifyMarkdown);
  if (!verifyMarkdown && changes.every((entry) => /\.md$/i.test(entry))) return null;
  if (changes.length === 0) return null;
  if (changes.length > 4096) throw new Error('Changed-file limit');

  const hash = createHash('sha256').update('aac-stop-v6\0');
  const add = (value) => hash.update(String(Buffer.byteLength(value))).update(':').update(value);
  const convScope = options.crossSessionCache ? '' : options.conversationId;
  add(JSON.stringify([process.version, options.typecheck, options.lint, options.build, convScope, options.archHash || '', verifyMarkdown]));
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
    const manifest = findManifest(dir);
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
    const info = fs.lstatSync(absolute, { throwIfNoEntry: false });
    if (info && path.relative(fs.realpathSync.native(path.dirname(absolute)), path.dirname(absolute)) !== '') {
      throw new Error('Changed path parent is a symbolic link');
    }
    if (verifyMarkdown || !/\.md$/i.test(file)) {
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
      const configExempt = harnessConfig && options.cfg ? harnessConfig.isExemptFromConfig(file, repoRoot, options.cfg) : false;
      if (configExempt) continue;
      if (entry.startsWith('?? ')) {
        if (!bytes) throw new Error('Untracked test could not be inspected');
        const finding = inspectTestLines(file, bytes.toString('utf8').split('\n'));
        if (finding) return { finding };
      } else {
        tests.push(file);
      }
    }
  }
  return { workspaces: [...changed.values()], tests, changedPaths: changes.map((entry) => entry.slice(3)), fingerprint: cacheable ? hash.digest('hex') : null };
}

function checkSprintTransition(scope, changedPaths, gatesPassed) {
  const info = inspectSprintState(scope);
  if (!info) return null;
  if (info.errors.length) {
    return info.errors[0];
  }
  if (info.done) return null;

  const norm = (p) => String(p || '').replace(/\\/g, '/');
  const paths = (changedPaths || []).map(norm);
  const codeChanged = paths.some((f) => !f.startsWith('.agents/memory/') && !f.startsWith('.scratch/') && !/\.md$/i.test(f));
  if (!codeChanged) return null;

  const stateChanged = paths.some((f) => f === '.agents/memory/sprint/STATE.json' || f.endsWith('/.agents/memory/sprint/STATE.json'));
  const boardChanged = paths.some((f) => f === '.agents/memory/sprint/SPRINT.md' || f.endsWith('/.agents/memory/sprint/SPRINT.md'));
  const progressOrHandoffChanged = paths.some((f) =>
    f === '.agents/memory/sprint/PROGRESS.md'
    || f === '.agents/memory/sprint/HANDOFF.md'
    || f.endsWith('/.agents/memory/sprint/PROGRESS.md')
    || f.endsWith('/.agents/memory/sprint/HANDOFF.md'));
  const statusFileChanged = info.mode === 'state' ? stateChanged : boardChanged;
  const nextLabel = info.nextTicket ? `${info.nextTicket.id}` : 'the active ticket';

  if (!info.hasActive && !statusFileChanged) {
    const where = info.mode === 'state'
      ? `STATE.json, SPRINT.md, and ${info.nextTicket?.file || 'the ticket file'}`
      : 'SPRINT.md and the ticket file';
    return `Sprint State Drift: code changed while no ticket is in-progress/in-review (next: ${nextLabel}). Flip ${where} to in-progress (or in-review/done with evidence) before stopping.`;
  }

  if (gatesPassed && info.hasActive && !info.hasInReview && !progressOrHandoffChanged) {
    return `Sprint State Drift: code changed and checks passed, but active ticket ${nextLabel} is still 'in-progress' without a PROGRESS.md/HANDOFF.md update. Move ${nextLabel} to 'in-review' (before /code-review) or 'done' (+ PROGRESS.md), or save a pause checkpoint in PROGRESS.md + HANDOFF.md.`;
  }

  if (gatesPassed && !info.hasActive && statusFileChanged && !progressOrHandoffChanged) {
    const statusFile = info.mode === 'state' ? 'STATE.json' : 'SPRINT.md';
    return `Sprint State Drift: ${statusFile} changed with code edits without updating PROGRESS.md or HANDOFF.md. Append a concise row to PROGRESS.md (and refresh HANDOFF.md) so the next session resumes cleanly.`;
  }

  return null;
}

function inspectTestLines(file, lines) {
  for (const line of lines) {
    const [rule] = matchSecretRules(line);
    if (rule) return { rule: 'secret:' + rule, reason: rule + ' in ' + file + ' (<REDACTED>)' };
    if (tamperingRe.test(line)) return { rule: 'anti-test-tampering', reason: 'Test tampering / skipping detected in ' + file };
  }
}

function auditTests(plan, git) {
  if (!plan.tests.length) return;
  const args = ['diff', '--no-ext-diff', '--no-textconv', '--text', '--no-color', '--no-renames', '--unified=0'];
  for (const flags of [['--cached'], []]) {
    const diff = git(...args, ...flags, '--', ...plan.tests).toString('utf8');
    let file;
    let inHunk = false;
    for (const line of diff.split('\n')) {
      if (line.startsWith('diff --git ')) inHunk = false;
      else if (!inHunk && line.startsWith('+++ ')) file = line.slice(4).replace(/^b\//, '');
      else if (line.startsWith('@@ ')) inHunk = true;
      else if (inHunk && line.startsWith('+')) {
        const finding = inspectTestLines(file, [line.slice(1)]);
        if (finding) return finding;
      }
    }
  }
}

function workspaceGates(root, { dir, manifest }, { lint, typecheck, build, cfg }) {
  const isDotnet = legacyDotnetManifestRe.test(manifest) || slnxRe.test(manifest);
  if (cfg?.gates) {
    const custom = cfg.gates[manifest] || (isDotnet ? cfg.gates['*.csproj'] : null);
    if (Array.isArray(custom)) {
      return custom.map(({ gate, command }) => [gate, command[0], ...command.slice(1)]);
    }
  }
  if (manifest === 'package.json') {
    const { scripts = {} } = JSON.parse(readBounded(path.join(dir, manifest), maxFileBytes));
    const lockfiles = [['pnpm', 'pnpm-lock.yaml'], ['yarn', 'yarn.lock'], ['bun', 'bun.lock'], ['bun', 'bun.lockb']];
    const manager = [dir, root].map((base) => lockfiles.find(([, lock]) => fs.existsSync(path.join(base, lock))))
      .find(Boolean)?.[0] ?? 'npm';
    const gates = [];
    if (typecheck && typeof scripts.typecheck === 'string') gates.push(['typecheck', manager, 'run', 'typecheck']);
    if (lint && typeof scripts.lint === 'string') gates.push(['lint', manager, 'run', 'lint']);
    if (build && typeof scripts.build === 'string') gates.push(['build', manager, 'run', 'build']);
    if (typeof scripts.test === 'string' && !scripts.test.includes('no test specified')) gates.push(['test', manager, 'test']);
    return gates;
  }
  if (manifest === 'pubspec.yaml') {
    const command = /\bflutter:/i.test(readBounded(path.join(dir, manifest), maxFileBytes)) ? 'flutter' : 'dart';
    return [...(typecheck ? [['typecheck', command, 'analyze']] : []), ['test', command, 'test']];
  }
  if (manifest === 'Cargo.toml') return [...(lint ? [['lint', 'cargo', 'clippy']] : []), ['test', 'cargo', 'test']];
  if (manifest === 'go.mod' || manifest === 'go.work') return [...(typecheck ? [['typecheck', 'go', 'vet', './...']] : []), ['test', 'go', 'test', './...']];
  if (manifest === 'Package.swift') return [['test', 'swift', 'test']];
  if (manifest === 'mix.exs') return [['test', 'mix', 'test']];
  if (manifest === 'build.gradle' || manifest === 'build.gradle.kts') {
    const gradle = fs.existsSync(path.join(dir, windows ? 'gradlew.bat' : 'gradlew'))
      ? path.join(dir, windows ? 'gradlew.bat' : 'gradlew')
      : 'gradle';
    return [['test', gradle, 'test']];
  }
  if (manifest === 'pom.xml') {
    const mvn = fs.existsSync(path.join(dir, windows ? 'mvnw.cmd' : 'mvnw'))
      ? path.join(dir, windows ? 'mvnw.cmd' : 'mvnw')
      : 'mvn';
    return [['test', mvn, 'test']];
  }
  if (manifest === 'composer.json') {
    const { scripts = {} } = JSON.parse(readBounded(path.join(dir, manifest), maxFileBytes));
    return typeof scripts.test === 'string' ? [['test', 'composer', 'test']] : [];
  }
  if (manifest === 'Gemfile') {
    return fs.existsSync(path.join(dir, 'spec')) ? [['test', 'bundle', 'exec', 'rspec']] : [['test', 'bundle', 'exec', 'rake', 'test']];
  }
  if (isDotnet) {
    return [['test', 'dotnet', 'test']];
  }
  // Python ecosystems (pyproject.toml / pytest.ini / uv.lock / poetry.lock)
  const prefix = fs.existsSync(path.join(dir, 'uv.lock')) ? ['uv', 'run']
    : fs.existsSync(path.join(dir, 'poetry.lock')) ? ['poetry', 'run']
    : [];
  const gates = [];
  const pyMeta = fs.existsSync(path.join(dir, 'pyproject.toml'))
    ? readBounded(path.join(dir, 'pyproject.toml'), maxFileBytes).toString('utf8')
    : '';
  if (lint && (fs.existsSync(path.join(dir, 'ruff.toml')) || /\[tool\.ruff\b/i.test(pyMeta))) {
    gates.push(['lint', ...prefix, 'ruff', 'check', '.']);
  }
  if (typecheck && (fs.existsSync(path.join(dir, 'mypy.ini')) || /\[tool\.mypy\b/i.test(pyMeta))) {
    gates.push(['typecheck', ...prefix, 'mypy', '.']);
  }
  gates.push(['test', ...prefix, 'pytest']);
  return gates;
}

function writeAtomic(filePath, content, rootForScratch) {
  if (rootForScratch) {
    const safeScratch = isContainedScratchDir(rootForScratch);
    if (!safeScratch) throw new Error('Unsafe .scratch directory');
    const realFileParent = fs.realpathSync.native(path.dirname(filePath));
    if (realFileParent !== safeScratch) throw new Error('Unsafe .scratch target');
  } else {
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
  }
  const temp = `${filePath}.${process.pid}.${randomBytes(6).toString('hex')}.tmp`;
  const fd = fs.openSync(temp, 'wx', 0o600);
  try {
    try {
      fs.writeFileSync(fd, content);
    } finally {
      fs.closeSync(fd);
    }
    fs.renameSync(temp, filePath);
  } finally {
    fs.rmSync(temp, { force: true });
  }
}

function writeFailureTail(scope, gate, command, args, tailText) {
  try {
    const logPath = path.join(scope, '.scratch', 'last-gate.log');
    const header = `gate=${gate}\ncommand=${redactText(`${command} ${args.join(' ')}`)}\nts=${new Date().toISOString()}\n---\n`;
    writeAtomic(logPath, header + redactText(tailText) + '\n', scope);
    return true;
  } catch {
    return false;
  }
}

function hookStatePath(scope) {
  return path.join(scope, '.scratch', 'hook-state.json');
}

function readHookState(scope) {
  try {
    const parsed = JSON.parse(readBounded(hookStatePath(scope), maxHookStateBytes).toString('utf8'));
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return Object.create(null);
    const safe = Object.create(null);
    for (const [k, v] of Object.entries(parsed)) {
      if (k === '__proto__' || k === 'constructor' || k === 'prototype') continue;
      safe[k] = v;
    }
    return safe;
  } catch {
    return Object.create(null);
  }
}

function writeHookState(scope, state) {
  try {
    const entries = Object.entries(state).sort((a, b) => (b[1]?.updatedAt || 0) - (a[1]?.updatedAt || 0));
    const bounded = Object.fromEntries(entries.slice(0, maxHookStateEntries));
    writeAtomic(hookStatePath(scope), JSON.stringify(bounded), scope);
  } catch {
    // State tracking is best-effort and must not crash Stop verification.
  }
}

function failureSignature(scope, gate, command, args, tail, treeFp) {
  const normalizedTail = redactText(String(tail || ''))
    .replace(/\d{4}-\d{2}-\d{2}T[\d:.]+Z/g, '<TS>')
    .replace(/\b\d+(?:\.\d+)?\s*(?:ms|s)\b/g, '<DUR>')
    .slice(-1024);
  return createHash('sha256')
    .update(`${scope}\0${gate}\0${command}\0${args.join(' ')}\0${normalizedTail}\0${treeFp || ''}`)
    .digest('hex')
    .slice(0, 24);
}

function recordFailureStreak(scope, conversationId, sig) {
  const key = String(conversationId || 'default').slice(0, 80);
  const state = readHookState(scope);
  const prev = state[key];
  const count = prev?.sig === sig && Number.isInteger(prev.count) ? prev.count + 1 : 1;
  state[key] = { sig, count, updatedAt: Date.now() };
  writeHookState(scope, state);
  return count;
}

function clearFailureStreak(scope, conversationId) {
  const key = String(conversationId || 'default').slice(0, 80);
  const state = readHookState(scope);
  if (!(key in state)) return;
  delete state[key];
  writeHookState(scope, state);
}

function parseMaxRetries(cfg) {
  const envRaw = Number(process.env.AAC_STOP_MAX_RETRIES);
  if (Number.isInteger(envRaw) && envRaw >= 1 && envRaw <= 10) return envRaw;
  if (Number.isInteger(cfg?.stop?.maxRetries) && cfg.stop.maxRetries >= 1 && cfg.stop.maxRetries <= 10) {
    return cfg.stop.maxRetries;
  }
  return 3;
}

function needsWindowsShell(command) {
  if (!windows) return false;
  if (path.isAbsolute(command) && /\.(?:exe|com)$/i.test(command)) return false;
  if (command === process.execPath) return false;
  return true;
}

function quoteWinArg(arg) {
  const s = String(arg);
  if (!/[\s"&|<>^%]/.test(s)) return s;
  return `"${s.replace(/(\\*)"/g, '$1$1\\"').replace(/(\\+)$/, '$1$1')}"`;
}

function runGate(command, args, cwd, env, timeout, signal) {
  return new Promise((resolve) => {
    if (signal?.aborted) return resolve({ error: 'was canceled', tail: '' });
    const useShell = needsWindowsShell(command);
    const child = useShell
      ? spawn([quoteWinArg(command), ...args.map(quoteWinArg)].join(' '), [], {
        cwd,
        env,
        shell: true,
        detached: !windows,
        windowsHide: true,
        stdio: ['ignore', 'pipe', 'pipe'],
      })
      : spawn(command, args, {
        cwd,
        env,
        shell: false,
        detached: !windows,
        windowsHide: true,
        stdio: ['ignore', 'pipe', 'pipe'],
      });
    let tail = Buffer.alloc(0);
    const pushTail = (chunk) => {
      if (!chunk || chunk.length === 0) return;
      const combined = tail.length === 0 ? chunk : Buffer.concat([tail, chunk]);
      tail = combined.length > maxFailureTailBytes ? combined.subarray(combined.length - maxFailureTailBytes) : combined;
    };
    child.stdout?.on('data', pushTail);
    child.stderr?.on('data', pushTail);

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
    const finish = (error) => {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      process.off('SIGINT', interrupt);
      process.off('SIGTERM', interrupt);
      signal?.removeEventListener('abort', onAbort);
      child.stdout?.destroy();
      child.stderr?.destroy();
      terminate();
      const complete = () => resolve({ error, tail: tail.toString('utf8') });
      if (child.pid && child.exitCode === null && child.signalCode === null) {
        child.once('exit', complete);
        setTimeout(complete, 1000).unref();
      } else complete();
    };
    const interrupt = () => finish('was interrupted');
    const onAbort = () => finish('was canceled');
    const timer = setTimeout(() => finish('exceeded the Stop verification deadline'), Math.max(1, timeout));
    process.once('SIGINT', interrupt);
    process.once('SIGTERM', interrupt);
    signal?.addEventListener('abort', onAbort, { once: true });
    child.once('error', () => finish('could not start'));
    child.once('close', (code) => finish(code === 0 ? null : `failed (exit ${code ?? 'signal'})`));
  });
}

const allow = { decision: 'allow' };
const fail = (reason) => ({ decision: 'continue', reason: `Quality Gate Sensor Failed: ${reason} Verification incomplete.` });

module.exports = async function checkStop(payload) {
  const startedAt = Date.now();
  if (process.env.AAC_QUALITY_GATE_RUNNING || process.env.AAC_SKIP_STOP_TEST || payload.continuationActive
      || !['NO_TOOL_CALL', 'MAX_INVOCATIONS'].includes(payload.terminationReason)) return allow;
  const rawTimeout = Number(process.env.AAC_STOP_TEST_TIMEOUT_MS);
  const deadline = performance.now() + (Number.isInteger(rawTimeout) && rawTimeout >= 5000 ? Math.min(rawTimeout, 110000) : 60000);
  const left = () => Math.floor(deadline - performance.now());
  const crossSessionCache = /^(1|true)$/i.test(process.env.AAC_STOP_CACHE_CROSS_SESSION ?? '');
  const baseOptions = {
    typecheck: !/^(0|false)$/i.test(process.env.AAC_STOP_RUN_TYPECHECK ?? ''),
    lint: !/^(0|false)$/i.test(process.env.AAC_STOP_RUN_LINT ?? ''),
    build: /^(1|true)$/i.test(process.env.AAC_STOP_RUN_BUILD ?? ''),
    // Gates can depend on ignored files, external tools, or environment values outside Git.
    cache: !/^(1|true)$/i.test(process.env.AAC_STOP_NO_CACHE ?? '')
      && (crossSessionCache || /^(1|true)$/i.test(process.env.AAC_STOP_CACHE ?? '')),
    crossSessionCache,
    conversationId: payload.conversationId ?? '',
  };
  const roots = Array.isArray(payload.workspacePaths) ? payload.workspacePaths : [process.cwd()];
  if (roots.length > 32) return fail('Workspace limit exceeded. Run the required checks directly.');
  const checked = new Set();
  const env = { ...process.env, AAC_QUALITY_GATE_RUNNING: '1' };
  delete env.NODE_TEST_CONTEXT;
  delete env.NODE_TEST_WORKER_ID;
  for (const key of Object.keys(env)) {
    if (/^(?:NPM_TOKEN|GH_TOKEN|GITHUB_TOKEN|GITHUB_PERSONAL_ACCESS_TOKEN|GH_PAT|OPENAI_API_KEY|ANTHROPIC_API_KEY|AWS_SECRET_ACCESS_KEY|AWS_SESSION_TOKEN)$/i.test(key)) {
      delete env[key];
    }
  }

  const finishWithAudit = (scope, result, rule) => {
    appendAuditLog(scope, {
      hook: 'quality-gate-stop-sensor',
      decision: result.decision,
      rule,
      durationMs: Date.now() - startedAt,
      conversationId: baseOptions.conversationId,
    });
    return result;
  };

  const handleFailureWithBreaker = (scope, gate, command, args, error, tail, maxRetries, treeFp) => {
    const saved = tail ? writeFailureTail(scope, gate, command, args, tail) : false;
    const logHint = saved ? ' Redacted tail: .scratch/last-gate.log.' : '';
    const sig = failureSignature(scope, gate, command, args, tail, treeFp);
    const attempt = recordFailureStreak(scope, baseOptions.conversationId, sig);
    if (attempt >= maxRetries) {
      return finishWithAudit(
        scope,
        {
          decision: 'allow',
          reason: `Quality Gate Escalated (attempt ${attempt}/${maxRetries}): ${gate} (${command} ${args.join(' ')}) repeated the same failure on an unchanged tree. Auto-continue halted to prevent a doom loop.${logHint} Escalate to the user or inspect root cause manually.`,
        },
        `doom-loop-escalated:${gate}`,
      );
    }
    const pivotHint = maxRetries >= 2 && attempt === maxRetries - 1
      ? ` PIVOT REQUIRED (attempt ${attempt}/${maxRetries}): stop repeating the same fix; re-check root cause, callers, or environment.`
      : '';
    const remediation = remediationForGate(gate);
    return finishWithAudit(
      scope,
      fail(`${gate} (${command} ${args.join(' ')}) ${error}. Remediation: ${remediation}${logHint}${pivotHint}`),
      `gate:${gate}`,
    );
  };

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
    if (payload.fullyIdle === false) {
      const cache = git('rev-parse', '--git-path', 'aac-stop-cache.json').toString().trimEnd();
      fs.rmSync(path.resolve(root, cache), { force: true });
      continue;
    }

    let cfg = null;
    if (harnessConfig) {
      try {
        cfg = harnessConfig.loadHarnessConfig(root);
      } catch (err) {
        return finishWithAudit(scope, fail(redactText(err.message)), 'harness-config-error');
      }
    }
    const options = {
      ...baseOptions,
      cfg,
      archHash: cfg?.arch?.length ? JSON.stringify(cfg.arch) : '',
    };
    const maxRetries = parseMaxRetries(cfg);

    const plan = buildPlan(root, scope, git, options);
    if (!plan) continue;
    if (plan.finding) return finishWithAudit(scope, fail(plan.finding.reason), plan.finding.rule);
    if (cfg?.enforcement?.staleIndex === 'strict') {
      const scanScript = path.join(__dirname, 'skills', 'index-project', 'scripts', 'scan-repo.mjs');
      let staleHint = '';
      if (left() < 1) return finishWithAudit(scope, fail('CODEMAP check exceeded the verification deadline.'), 'stale-index-unavailable');
      try {
        execFileSync(process.execPath, [scanScript, '--root', root, '--check-stale'], {
          cwd: root,
          stdio: ['ignore', 'pipe', 'pipe'],
          timeout: Math.min(left(), 5000),
          killSignal: 'SIGKILL',
        });
      } catch (err) {
        if (err.status !== 2) {
          return finishWithAudit(scope, fail('Strict CODEMAP verification unavailable. Run scan-repo.mjs --check-stale directly.'), 'stale-index-unavailable');
        }
        staleHint = 'CODEMAP.md is missing or stale';
      }
      if (!staleHint && sessionStart) {
        const ctxHint = sessionStart.checkIndexDrift(root).find((h) => /Missing CONTEXT\.md|Unindexed CONTEXT\.md/i.test(h));
        if (ctxHint) staleHint = ctxHint;
      }
      if (staleHint) {
        return handleFailureWithBreaker(scope, 'stale-index', 'scan-repo.mjs', ['--check-stale'], staleHint, '', maxRetries, plan.fingerprint);
      }
    }
    const preSprintErr = checkSprintTransition(scope, plan.changedPaths, false);
    if (preSprintErr) {
      return handleFailureWithBreaker(scope, 'sprint-state', 'STATE.json', [], preSprintErr, '', maxRetries, plan.fingerprint);
    }
    let cacheFile;
    if (options.cache && plan.fingerprint) {
      cacheFile = path.resolve(root, git('rev-parse', '--git-path', 'aac-stop-cache.json').toString().replace(/\r?\n$/, ''));
      try {
        if (JSON.parse(readBounded(cacheFile, 1024)).fp === plan.fingerprint) {
          const cachedSprintErr = checkSprintTransition(scope, plan.changedPaths, true);
          if (cachedSprintErr) {
            return handleFailureWithBreaker(scope, 'sprint-state', 'STATE.json', [], cachedSprintErr, '', maxRetries, plan.fingerprint);
          }
          clearFailureStreak(scope, options.conversationId);
          finishWithAudit(scope, allow, 'cache-hit');
          continue;
        }
      } catch {
        // Missing or unreadable evidence requires a fresh verification.
      }
      fs.rmSync(cacheFile, { force: true });
    }
    const finding = auditTests(plan, git);
    if (finding) return finishWithAudit(scope, fail(finding.reason), finding.rule);

    const controller = new AbortController();
    let failure = null;
    let nextIndex = 0;
    const workerCount = Math.min(maxWorkspaceConcurrency, plan.workspaces.length);
    const runWorker = async () => {
      while (!failure) {
        const idx = nextIndex++;
        if (idx >= plan.workspaces.length) return;
        const ws = plan.workspaces[idx];
        for (const [gate, command, ...args] of workspaceGates(root, ws, options)) {
          if (failure) return;
          if (left() < 1) {
            failure = { gate, command, args, error: 'Stop verification deadline reached', tail: '' };
            controller.abort();
            return;
          }
          const { error, tail } = await runGate(command, args, ws.dir, env, left(), controller.signal);
          if (error) {
            if (failure) return;
            failure = { gate, command, args, error, tail };
            controller.abort();
            return;
          }
        }
      }
    };
    await Promise.all(Array.from({ length: workerCount }, () => runWorker()));
    if (failure) {
      return handleFailureWithBreaker(scope, failure.gate, failure.command, failure.args, failure.error, failure.tail, maxRetries, plan.fingerprint);
    }

    if (cfg?.arch?.length) {
      for (const [i, cmd] of cfg.arch.entries()) {
        const gate = `arch-${i + 1}`;
        if (left() < 1) {
          return handleFailureWithBreaker(scope, gate, cmd[0], cmd.slice(1), 'Stop verification deadline reached', '', maxRetries, plan.fingerprint);
        }
        const { error, tail } = await runGate(cmd[0], cmd.slice(1), scope, env, left(), undefined);
        if (error) {
          return handleFailureWithBreaker(scope, gate, cmd[0], cmd.slice(1), error, tail, maxRetries, plan.fingerprint);
        }
      }
    }

    const postSprintErr = checkSprintTransition(scope, plan.changedPaths, true);
    if (postSprintErr) {
      return handleFailureWithBreaker(scope, 'sprint-state', 'STATE.json', [], postSprintErr, '', maxRetries, plan.fingerprint);
    }

    if (plan.fingerprint) {
      const verified = buildPlan(root, scope, git, options);
      if (verified?.fingerprint !== plan.fingerprint) {
        return finishWithAudit(scope, fail('Files changed while checks ran. Review generated changes and revalidate.'), 'worktree-changed');
      }
    }
    if (cacheFile) {
      try {
        writeAtomic(cacheFile, JSON.stringify({ fp: plan.fingerprint }));
      } catch {
        // Cache is an optimization. Passing checks still count if the cache is unwritable.
      }
    }
    clearFailureStreak(scope, options.conversationId);
    finishWithAudit(scope, allow, 'verified');
  }
  return payload.fullyIdle === false
    ? fail('Wait until background tasks are idle and recheck once.')
    : allow;
};
