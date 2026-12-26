const fs = require('node:fs');
const path = require('node:path');
const cp = require('node:child_process');
const {
  redactText,
  inspectSprintState,
  evaluateSqlMigration,
  evaluateProdConsole,
  evaluateLocalhostUrl,
} = require('./policy-rules.cjs');

let harnessConfig = null;
try {
  harnessConfig = require('./harness-config.cjs');
} catch {
  // Optional standalone fallback when harness-config.cjs is absent.
}

let sessionStart = null;
try {
  sessionStart = require('./session-start.cjs');
} catch {
  // Optional standalone fallback when session-start.cjs is absent.
}

const MAX_SENSOR_FILE_BYTES = 262144;
const MANIFEST_BASENAME_RE = /^(?:package\.json|pubspec\.yaml|go\.mod|go\.work|Cargo\.toml|pyproject\.toml|requirements\.txt|Gemfile|composer\.json|pom\.xml|build\.gradle(?:\.kts)?|Package\.swift|mix\.exs)$|\.(?:csproj|sln)$/i;

const MAX_STDIN_BYTES = 262144;
const MAX_FILE_BYTES = 1048576;
const SYNTAX_TIMEOUT_MS = 3000;

function resolveRoots(payload) {
  return Array.isArray(payload?.workspacePaths)
    ? payload.workspacePaths.filter((r) => typeof r === 'string' && path.isAbsolute(r))
    : [];
}

function resolveRoot(payload, targetPath) {
  const roots = resolveRoots(payload);
  if (targetPath && path.isAbsolute(targetPath)) {
    const matched = roots.find((r) => {
      const rel = path.relative(r, targetPath);
      return rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel));
    });
    if (matched) return matched;
  }
  return roots[0] || process.cwd();
}

function hasSymlinkBetween(root, targetDir) {
  let cur = path.resolve(targetDir);
  const stop = path.resolve(root);
  while (true) {
    const rel = path.relative(stop, cur);
    if (!rel || rel.startsWith('..') || path.isAbsolute(rel)) break;
    if (fs.lstatSync(cur).isSymbolicLink()) return true;
    const next = path.dirname(cur);
    if (next === cur) break;
    cur = next;
  }
  return false;
}

function isContainedRegularFile(file, allowedRoots) {
  try {
    const st = fs.lstatSync(file);
    if (!st.isFile() || st.size > MAX_FILE_BYTES) return false;
    const parent = path.dirname(file);
    const realParent = fs.realpathSync.native(parent);
    if (!allowedRoots.length) return !fs.lstatSync(parent).isSymbolicLink();
    return allowedRoots.some((root) => {
      try {
        const realRoot = fs.realpathSync.native(root);
        const realRel = path.relative(realRoot, realParent);
        if (realRel.startsWith('..') || path.isAbsolute(realRel)) return false;
        const relFromRoot = path.relative(path.resolve(root), path.resolve(parent));
        if (!relFromRoot.startsWith('..') && !path.isAbsolute(relFromRoot)) {
          return !hasSymlinkBetween(root, parent);
        }
        return !fs.lstatSync(parent).isSymbolicLink();
      } catch {
        return false;
      }
    });
  } catch {
    return false;
  }
}

function resolveTargetFile(payload) {
  const args = payload?.toolCall?.args || payload?.tool_input || {};
  const rawFile = String(args.TargetFile || args.Path || '').trim();
  if (!rawFile || rawFile.includes('\0')) return null;
  const roots = resolveRoots(payload);
  const candidates = path.isAbsolute(rawFile)
    ? [rawFile]
    : [...roots, process.cwd()].map((base) => path.resolve(base, rawFile));
  return candidates.find((file) => isContainedRegularFile(file, roots)) || null;
}

function runSyntaxCheck(bin, args) {
  return cp.spawnSync(bin, args, {
    encoding: 'utf8',
    timeout: SYNTAX_TIMEOUT_MS,
    killSignal: 'SIGKILL',
    maxBuffer: 65536,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
}

function formatError(target, rawErr) {
  const cleaned = redactText(String(rawErr || '')).replace(/\r?\n/g, ' ').trim();
  const loc = /:(\d+)(?::(\d+))?/.exec(cleaned) || /line\s+(\d+)/i.exec(cleaned);
  const kind = /\b((?:Syntax|Reference|Indentation|Parse)Error:[^]{0,100})/.exec(cleaned);
  const detail = [loc ? `line ${loc[1]}` : '', kind ? kind[1].trim() : ''].filter(Boolean).join(': ');
  return {
    overwriteResult: `PostToolUse Back-Pressure: Syntax error in ${path.basename(target)}${detail ? ` (${detail})` : ''}. Fix immediately before proceeding.`,
  };
}

function checkPythonSyntax(target) {
  const pyScript = 'import ast,sys; ast.parse(open(sys.argv[1],"rb").read(), sys.argv[1])';
  const candidates = process.platform === 'win32' ? ['python', 'python3'] : ['python3', 'python'];
  for (const bin of candidates) {
    const res = runSyntaxCheck(bin, ['-I', '-B', '-c', pyScript, target]);
    if (res.error || res.signal === 'SIGKILL') continue;
    // Windows Microsoft Store alias exits 9009 with no Python AST message.
    if (res.status === 9009) continue;
    if (res.status === 0) return {};
    return formatError(target, res.stderr);
  }
  return {};
}

function checkSyntaxDiagnostic(target, ext, customSyntax) {
  if (ext === '.json') {
    if (/\.vscode[\\/]|(?:^|[\\/])(?:ts|js)config[^\\/]*\.json$/i.test(target)) return '';
    try {
      JSON.parse(fs.readFileSync(target, 'utf8'));
      return '';
    } catch (err) {
      const m = /position\s+(\d+)/i.exec(String(err?.message || ''));
      const where = m ? ` at char ${m[1]}` : '';
      return `PostToolUse Back-Pressure: Invalid JSON in ${path.basename(target)}${where}. Fix immediately before proceeding.`;
    }
  }

  if (Array.isArray(customSyntax[ext]) && customSyntax[ext].length > 0) {
    const [bin, ...rawArgs] = customSyntax[ext];
    const hasPlaceholder = rawArgs.some((a) => a.includes('{file}'));
    const args = hasPlaceholder ? rawArgs.map((a) => a.replaceAll('{file}', target)) : [...rawArgs, target];
    const res = runSyntaxCheck(bin, args);
    if (res.error || res.signal === 'SIGKILL' || res.status === 0) return '';
    return formatError(target, res.stderr || res.stdout).overwriteResult;
  }

  if (ext === '.mjs' || ext === '.cjs' || ext === '.js') {
    const res = runSyntaxCheck(process.execPath, ['--check', target]);
    if (res.error || res.signal === 'SIGKILL' || res.status === 0) return '';
    return formatError(target, res.stderr).overwriteResult;
  }

  if (ext === '.py') return checkPythonSyntax(target).overwriteResult || '';

  if (ext === '.go') {
    const res = runSyntaxCheck('gofmt', ['-e', target]);
    if (res.error || res.signal === 'SIGKILL' || res.status === 0) return '';
    return formatError(target, res.stderr).overwriteResult;
  }

  if (ext === '.sh') {
    const res = runSyntaxCheck('bash', ['-n', target]);
    if (res.error || res.signal === 'SIGKILL' || res.status === 0) return '';
    return formatError(target, res.stderr).overwriteResult;
  }

  return '';
}

function sprintStatusNotice(rootDir, target) {
  try {
    const rel = path.relative(rootDir, target).replace(/\\/g, '/');
    if (rel.startsWith('.agents/memory/') || rel.startsWith('.scratch/') || /\.md$/i.test(rel)) return '';
    const info = inspectSprintState(rootDir);
    if (!info || info.done) return '';
    if (info.errors.length) {
      return `Sprint State Guard: ${info.errors[0]}`;
    }
    if (!info.hasActive && info.nextTicket) {
      const targetFiles = info.mode === 'state'
        ? `STATE.json, SPRINT.md, and ${info.nextTicket.file}`
        : 'SPRINT.md and the ticket file';
      return `Sprint State Guard: Edited ${path.basename(target)} while no ticket is in-progress/in-review (next: ${info.nextTicket.id} ${info.nextTicket.status}). Flip ${targetFiles} to in-progress NOW before continuing.`;
    }
    return '';
  } catch {
    return '';
  }
}

function sensorNotices(rootDir, target, ext, cfg) {
  const notices = [];
  const base = path.basename(target);
  const rel = path.relative(rootDir, target).replace(/\\/g, '/');
  const staleMode = cfg?.enforcement?.staleIndex || 'warn';

  if (staleMode !== 'off' && sessionStart) {
    try {
      if (MANIFEST_BASENAME_RE.test(base)) {
        const drift = sessionStart.checkIndexDrift(rootDir)
          .filter((h) => /Stale CODEMAP\.md/i.test(h));
        if (drift.length) notices.push(...drift);
      } else if (ext === '.sql' && fs.existsSync(path.join(rootDir, '.agents', 'memory', 'CODEMAP.md'))) {
        notices.push('SQL schema edited: refresh CODEMAP.md via node .agents/skills/index-project/scripts/scan-repo.mjs --write-codemap if tables/columns changed.');
      }
    } catch {
      // Keep post-edit non-blocking and fast on unexpected filesystem errors.
    }
  }

  if (rel.startsWith('.agents/memory/') || rel.startsWith('.scratch/') || ext === '.md') return notices;
  if (harnessConfig && cfg && harnessConfig.isExemptFromConfig(target, rootDir, cfg)) return notices;

  try {
    const st = fs.lstatSync(target);
    if (!st.isFile() || st.size > MAX_SENSOR_FILE_BYTES) return notices;
    const text = fs.readFileSync(target, 'utf8');
    for (const check of [evaluateSqlMigration, evaluateProdConsole, evaluateLocalhostUrl]) {
      const finding = check(text, rel, cfg);
      if (finding && finding.mode === 'warn') notices.push(finding.reason);
    }
  } catch {
    // Unreadable files stay quiet in post-edit.
  }
  return notices;
}

function processPostEdit(payload) {
  const target = resolveTargetFile(payload);
  if (!target) return {};
  const ext = path.extname(target).toLowerCase();
  const rootDir = resolveRoot(payload, target);

  let cfg = null;
  let customSyntax = {};
  if (harnessConfig) {
    try {
      cfg = harnessConfig.loadHarnessConfig(rootDir);
      customSyntax = cfg.syntax || {};
    } catch {
      // Malformed config is enforced fail-closed by PreToolUse/Stop; keep post-edit quiet.
      cfg = null;
      customSyntax = {};
    }
  }

  const messages = [
    checkSyntaxDiagnostic(target, ext, customSyntax),
    ...sensorNotices(rootDir, target, ext, cfg),
    sprintStatusNotice(rootDir, target),
  ].filter(Boolean);
  if (!messages.length) return {};
  const notice = messages.join(' ');
  const origResult = typeof payload?.result === 'string' ? payload.result : '';
  return { overwriteResult: origResult ? `${origResult}\n\n${notice}` : notice };
}

if (require.main === module) {
  let parts = [];
  let size = 0;
  const out = (j) => process.stdout.write(JSON.stringify(j) + '\n');
  process.stdin.on('data', (chunk) => {
    size += chunk.length;
    if (size <= MAX_STDIN_BYTES) parts.push(chunk);
  }).on('end', () => {
    try {
      if (size > MAX_STDIN_BYTES) return out({});
      const payload = JSON.parse(Buffer.concat(parts).toString('utf8') || '{}');
      parts = [];
      out(processPostEdit(payload));
    } catch {
      out({});
    }
  });
} else {
  module.exports = { processPostEdit };
}
