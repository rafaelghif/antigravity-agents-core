const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const readBounded = require('./bounded-file.cjs');

let harnessConfig = null;
try {
  harnessConfig = require('./harness-config.cjs');
} catch {
  // Standalone fixture fallback when harness-config.cjs is not copied alongside policy-rules.cjs.
}

const secretRules = [
  ['aws-key', /(?:A3T[A-Z0-9]|AKIA|ASIA)[A-Z0-9]{16}/],
  ['github-token', /(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9_]{20,255}/],
  ['github-pat', /github_pat_[A-Za-z0-9_]{22,255}/],
  ['gitlab-pat', /glpat-[A-Za-z0-9_-]{20,}/],
  ['slack-token', /xox[baprs]-[0-9a-zA-Z-]{10,48}|xoxe-(?:[0-9]+-)?[0-9a-zA-Z-]{10,128}/],
  ['slack-webhook', /https:\/\/hooks\.slack\.com\/services\/T[A-Z0-9]+\/B[A-Z0-9]+\/[A-Za-z0-9]{20,}/],
  ['discord-webhook', /https:\/\/(?:ptb\.|canary\.)?discord(?:app)?\.com\/api\/webhooks\/\d{17,20}\/[A-Za-z0-9_-]{40,}/],
  ['sendgrid-key', /\bSG\.[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{30,}/],
  ['twilio-sid', /\bAC[a-f0-9]{32}\b/],
  ['gcp-key', /AIza[0-9A-Za-z\-_]{35}/],
  ['stripe-key', /(?:sk|rk)_(?:live|test)_[0-9a-zA-Z]{16,}/],
  ['openai-key', /sk-(?:(?:proj|svcacct|admin)-[A-Za-z0-9_-]{20,}|[A-Za-z0-9]{48})/],
  ['anthropic-key', /sk-ant-(?:api\d+|oat\d+|admin\d+)?-[A-Za-z0-9_-]{20,}/],
  ['replicate-token', /\br8_[A-Za-z0-9]{32,}\b/],
  ['npm-token', /\bnpm_[A-Za-z0-9]{36,}/],
  ['pypi-token', /\bpypi-[A-Za-z0-9_-]{50,}/],
  ['hf-token', /\bhf_[A-Za-z0-9]{30,}/],
  ['age-secret-key', /\bAGE-SECRET-KEY-1[QPZRY9X8GF2TVDW0S3JN54KHCE6MUA7L]{58}\b/],
  ['auth-header', /\bAuthorization["']?\s*[:=]\s*["']?(?:Bearer|Basic)\s+[A-Za-z0-9._~+/=-]{16,}/i],
  ['db-uri-password', /(?:postgres|postgresql|mysql|mariadb|mongodb(?:\+srv)?|redis|rediss|amqp|amqps|sqlserver):\/\/[^:\s/${}<>]{1,64}:[^/\s${}<>]{1,128}@[^\s/]{1,128}/i],
  ['jwt-literal', /(?:^|[\s=:'"`])eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/],
  ['private-key', /-----BEGIN (?:(?:RSA|EC|DSA|OPENSSH|PGP|ENCRYPTED) )?PRIVATE KEY-----/],
];

// Only markdown and non-executable example/template config files are exempt from secret scanning.
// Active config files (package.json, hooks.json, harness.json) and code (*.example.ts) are ALWAYS secret-scanned.
const isSecretExempt = (file) => /\.md$|(?:^|[\\/])\.env\.example$|\.example(?:\.(?:json|ya?ml|toml|ini|conf|cfg|txt|env))?$/i.test(file);
const isDocOrExample = (file) => isSecretExempt(file) || /(?:^|[\\/])(?:hooks|package|harness)\.json$/i.test(file);
const isTestFile = (file) => /(\.(?:test|spec)\.[cm]?[jt]sx?|_(?:test)\.(?:dart|go|py|rb)|(?:^|[\\/])test_.*\.py|(?:Test|Tests)\.(?:kt|java|swift|cs|php))|(?:^|[\\/])(?:test|tests|__tests__|integration_test|fixtures?|mocks?)[\\/]/i.test(file) && !/\.(?:md|json)$/i.test(file);
// Inert data only. Keep secret scanning active even in this corpus.
const isDetectorSample = (file, root) =>
  path.relative(root, path.resolve(root, file)).split(path.sep).join('/') === 'tests/fixtures/detector-samples.json';
const isTestOnly = (file) => /(\.(?:test|spec)\.[cm]?[jt]sx?|_(?:test)\.(?:dart|go|py|rb)|(?:^|[\\/])test_.*\.py|(?:Test|Tests)\.(?:kt|java|swift|cs|php))|(?:^|[\\/])(?:test|tests|__tests__|integration_test)[\\/]/i.test(file);
const isSyntheticExempt = (file) => isTestFile(file) || isDocOrExample(file);

// Polyglot guard targeting mock/fake/dummy/stub stores, IDs, factories, and deferred TODO stubs
// without matching ordinary words like `mockups`, `stubHeight`, `fakeDetector`, or `// TODO(name):`.
const disallowedPatternRe = new RegExp([
  // JS / TS / Dart declarations & factories
  String.raw`\b(?:const|let|var|final)\s+(?:(?:mock|fake|dummy)(?:[A-Z_]\w*)|stub(?:_|\b|(?:Db|Database|Store|Repo|Repository|User|Users|Data|Token|Key|Id|Client|Service|Server|Api|Auth|Payment|Gateway|Response|Result|Payload|List|Items|Config|Env|Session|Handler|Provider|Adapter|Cache|Queue)\w*))\s*(?::[^=]+)?=`,
  String.raw`\b(?:function|class)\s+\w*(?:Mock|Fake|Dummy|Stub)(?:[A-Z0-9_]\w*)?\b`,
  String.raw`\b(?:dummy|fake|mock|stub)[-_]?(?:id|token|key|user|db|database|store|repo|repository)\b`,
  String.raw`\b(?:vi|jest)\.mock\s*\(`,
  // Go short-var declarations
  String.raw`\b(?:mock|fake|dummy)(?:[A-Z_]\w*)\s*:=`,
  // Python / Rust / Ruby snake_case mock stores
  String.raw`\b(?:let\s+(?:mut\s+)?)?(?:mock|fake|dummy)_(?:db|database|store|repo|repository|users?|data|token|key|id|client|service|api|auth|payment)\s*(?::[^=]+)?=`,
  // Rust / Kotlin / C# / PHP unimplemented stubs & deferred TODOs
  String.raw`\b(?:todo|unimplemented)!\s*\(`,
  String.raw`\bTODO\s*\(\s*['"]`,
  String.raw`\bNotImplementedException\s*\(`,
  String.raw`LogicException\s*\(\s*['"]TODO`,
  String.raw`TODO:\s*(?:implement|add|fix)`,
].join('|'));

const tamperingRe = new RegExp([
  String.raw`\.skip\s*\(`,
  String.raw`\b(?:it|test|describe)\.skip\b`,
  String.raw`\btest\.todo\s*\(`,
  String.raw`\b(?:xit|xtest|xdescribe)\s*\(`,
  String.raw`\bskip:\s*true`,
  String.raw`@pytest\.mark\.(?:skip|xfail)\b`,
  String.raw`\bpytest\.skip\s*\(`,
  String.raw`@unittest\.skip\b`,
  String.raw`\bt\.Skipf?\s*\(`,
  String.raw`#\[\s*ignore\b`,
  String.raw`@(?:Disabled|Ignore)\b`,
  String.raw`\[(?:Fact|Theory)\s*\([^)]*Skip\s*=`,
  String.raw`\bmarkTestSkipped\s*\(`,
  String.raw`\bexpect\s*\(\s*true\s*\)\.toBe\s*\(\s*true\s*\)`,
  String.raw`\bexpect\s*\(\s*1\s*\)\.toBe\s*\(\s*1\s*\)`,
  String.raw`\bexpect\s*\(\s*true\s*,\s*isTrue\s*\)`,
  String.raw`\bassert(?:\.ok)?\s*\(\s*true\s*\)`,
].join('|'), 'i');

const diffTamperingRe = new RegExp(`(?:^|\\n)\\+[^\\n]*${tamperingRe.source}`, 'i');
const hardcodedUrlRe = /(?:https?|wss?):\/\/(?:localhost|0\.0\.0\.0|\[::1\]|127\.(?:25[0-5]|2[0-4]\d|1?\d?\d)\.(?:25[0-5]|2[0-4]\d|1?\d?\d)\.(?:25[0-5]|2[0-4]\d|1?\d?\d))(?::\d+)?(?![\w.-])/i;
const prodConsoleRe = /(?<![\w.$])(?:(?:globalThis|window)\.)?(?:console(?:\?\.\s*log|\s*\.\s*log|\s*\[\s*['"]log['"]\s*\])|print|debugPrint|fmt\.Println|System\.out\.println|println!|Console\.WriteLine)\s*\(/;
const sourceCodeExtRe = /\.(?:[cm]?js|[jt]sx?|py|dart|kt|java|go|rb|php|rs|swift|cs)$/i;
const cliOrScriptPathRe = /^(?:bin|scripts|tools|cli)\//i;
const configFileRe = /(?:^|[\\/])(?:\.env[^\\/]*|[^\\/]*\.config\.[^\\/]+)$/i;
const sqlMigrationFileRe = /\.sql$|(?:^|[\\/])migrations?[\\/]/i;

function isSqlMigrationFile(file) {
  const f = String(file || '');
  if (!f || isDocOrExample(f) || isTestFile(f)) return false;
  return sqlMigrationFileRe.test(f);
}

function isProdSensorExempt(file) {
  const f = String(file || '').replace(/\\/g, '/').replace(/^\.\//, '');
  if (!f || isTestFile(f) || isDocOrExample(f)) return true;
  if (cliOrScriptPathRe.test(f) || configFileRe.test(f)) return true;
  return false;
}

function stripSqlCommentsAndLiterals(text) {
  return String(text || '')
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/--[^\r\n]*/g, '')
    .replace(/'(?:''|[^'])*'/g, "''");
}

function stripCommentLines(text) {
  const noBlocks = String(text || '').replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' '));
  return noBlocks
    .split(/\r?\n/)
    .map((line) => {
      const trimmed = line.trimStart();
      if (/^(?:\/\/|#|<!--|\*)/.test(trimmed)) return '';
      // Strip trailing inline // comment outside quotes (best-effort linear scan).
      let quote = null;
      for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (quote) {
          if (ch === '\\') { i++; continue; }
          if (ch === quote) quote = null;
        } else if (ch === '"' || ch === "'" || ch === '`') {
          quote = ch;
        } else if (ch === '/' && line[i + 1] === '/') {
          return line.slice(0, i);
        }
      }
      return line;
    })
    .join('\n');
}

function evaluateSqlMigration(text, file, cfg) {
  if (!isSqlMigrationFile(file)) return null;
  const mode = cfg?.enforcement?.sqlGuard || 'warn';
  if (mode === 'off' || cfg?.sqlGuard?.allowDestructive === true) return null;
  const cleaned = stripSqlCommentsAndLiterals(text);
  const findings = new Set();
  for (const rawStmt of cleaned.split(';')) {
    const stmt = rawStmt.trim();
    if (!stmt) continue;
    if (/\bDROP\s+TABLE\b/i.test(stmt)) findings.add('DROP TABLE');
    if (/\bDROP\s+SCHEMA\b/i.test(stmt) && /\bCASCADE\b/i.test(stmt)) findings.add('DROP SCHEMA CASCADE');
    if (/\bDROP\s+COLUMN\b/i.test(stmt)) findings.add('DROP COLUMN');
    if (/\bDROP\s+INDEX\b/i.test(stmt) && !/\bCONCURRENTLY\b/i.test(stmt)) {
      findings.add('DROP INDEX without CONCURRENTLY (Postgres)');
    }
    if (/\bTRUNCATE\b/i.test(stmt)) findings.add('TRUNCATE');
    if (/\bDELETE\s+FROM\b/i.test(stmt) && !/\bWHERE\b/i.test(stmt)) findings.add('DELETE FROM without WHERE');
    if (/\bALTER\s+TABLE\b/i.test(stmt) && /\bALTER\s+(?:COLUMN\s+)?\S+\s+(?:SET\s+DATA\s+)?TYPE\b/i.test(stmt)) {
      findings.add('ALTER COLUMN ... TYPE');
    }
    if (/\bCREATE\s+(?:UNIQUE\s+)?INDEX\b/i.test(stmt) && !/\bCONCURRENTLY\b/i.test(stmt)) {
      findings.add('CREATE INDEX without CONCURRENTLY (Postgres)');
    }
  }
  if (findings.size === 0) return null;
  const list = [...findings];
  return {
    rule: 'sql-guard',
    mode,
    decision: mode === 'strict' ? 'force_ask' : 'ask',
    findings: list,
    reason: `SQL Guard (${mode}): detected ${list.join(', ')} in ${path.basename(file)}. Remediation: follow Expand-Migrate-Contract (add nullable column -> dual-write/backfill -> drop in a later approved release; use CREATE INDEX CONCURRENTLY with lock_timeout). Set sqlGuard.allowDestructive: true only for an approved Contract migration.`,
  };
}

function evaluateProdConsole(text, file, cfg) {
  const f = String(file || '');
  if (!sourceCodeExtRe.test(f) || isProdSensorExempt(f)) return null;
  const mode = cfg?.enforcement?.prodConsole || 'warn';
  if (mode === 'off') return null;
  const activeLines = stripCommentLines(text);
  if (!prodConsoleRe.test(activeLines)) return null;
  return {
    rule: 'prod-console',
    mode,
    decision: mode === 'strict' ? 'force_ask' : 'ask',
    reason: `Prod Console Sensor (${mode}): stray console.log/print/debugPrint detected in ${path.basename(f)}. Remediation: replace with the project structured logger (with <REDACTED> secret hygiene) or move CLI output under bin/scripts/.`,
  };
}

function evaluateLocalhostUrl(text, file, cfg) {
  const f = String(file || '');
  if (!sourceCodeExtRe.test(f) || isProdSensorExempt(f)) return null;
  const mode = cfg?.enforcement?.localhostUrl || 'warn';
  if (mode === 'off') return null;
  const activeLines = stripCommentLines(text);
  if (!hardcodedUrlRe.test(activeLines)) return null;
  return {
    rule: 'localhost-url',
    mode,
    decision: mode === 'strict' ? 'force_ask' : 'ask',
    reason: `Localhost URL Sensor (${mode}): hardcoded loopback URL detected in ${path.basename(f)}. Remediation: externalize service endpoints into typed env/config (with validation and safe defaults only in dev/example files).`,
  };
}

function remediationForGate(gate) {
  const g = String(gate || '').toLowerCase();
  if (g === 'typecheck') return 'Fix the reported type errors at the public seam without weakening types to any.';
  if (g === 'lint') return 'Fix lint findings or run the workspace lint autofix; avoid broad rule-disable comments.';
  if (g === 'build') return 'Resolve the build/compilation error in source or config and re-run the build command.';
  if (g === 'test') return 'Fix the failing production logic (never skip or weaken tests) and re-run the failing test.';
  if (g.startsWith('arch-')) return 'Restore module layer/import boundaries defined in docs/ARCHITECTURE.md or .agents/harness.json arch rules.';
  if (g === 'sprint-state') return 'Sync STATE.json, SPRINT.md, and ticket headers via validate-board.mjs .agents/memory/sprint/STATE.json --sync --check-locks.';
  if (g === 'stale-index') return 'Refresh CODEMAP.md via node .agents/skills/index-project/scripts/scan-repo.mjs --write-codemap.';
  return 'Inspect the failing check output directly and fix the root cause before retrying.';
}

function matchSecretRules(text) {
  const input = String(text || '');
  return secretRules.filter(([, rule]) => rule.test(input)).map(([id]) => id);
}

function hasSyntheticDataViolation(text) {
  return disallowedPatternRe.test(String(text || ''));
}

function redactText(text) {
  let out = String(text || '');
  for (const [id, rule] of secretRules) {
    const globalRule = new RegExp(rule.source, rule.flags.includes('g') ? rule.flags : `${rule.flags}g`);
    out = out.replace(globalRule, `<REDACTED:${id}>`);
  }
  return out;
}

function isContainedScratchDir(rootDir) {
  const realRoot = fs.realpathSync.native(rootDir);
  const scratchDir = path.join(realRoot, '.scratch');
  const st = fs.lstatSync(scratchDir, { throwIfNoEntry: false });
  if (st && st.isSymbolicLink()) return null;
  fs.mkdirSync(scratchDir, { recursive: true });
  const realScratch = fs.realpathSync.native(scratchDir);
  const rel = path.relative(realRoot, realScratch);
  if (path.isAbsolute(rel) || rel === '..' || rel.startsWith(`..${path.sep}`)) return null;
  return realScratch;
}

function appendAuditLog(rootDir, entry) {
  if (!/^(1|true)$/i.test(String(process.env.AAC_HOOK_AUDIT_LOG || ''))) return;
  try {
    if (!rootDir || typeof rootDir !== 'string' || !path.isAbsolute(rootDir)) return;
    const scratchDir = isContainedScratchDir(rootDir);
    if (!scratchDir) return;
    const logPath = path.join(scratchDir, 'hook-audit.jsonl');
    const existing = fs.lstatSync(logPath, { throwIfNoEntry: false });
    if (existing && (existing.isSymbolicLink() || !existing.isFile())) return;
    if (existing && existing.size > 512 * 1024) {
      fs.renameSync(logPath, `${logPath}.1`);
    }
    const safe = {
      ts: new Date().toISOString(),
      hook: String(entry.hook || 'unknown').slice(0, 64),
      decision: String(entry.decision || 'unknown').slice(0, 32),
      ...(entry.rule ? { rule: String(entry.rule).slice(0, 96) } : {}),
      ...(Number.isFinite(entry.durationMs) ? { durationMs: Math.max(0, Math.round(entry.durationMs)) } : {}),
      ...(entry.conversationId ? { conversationId: String(entry.conversationId).slice(0, 80) } : {}),
    };
    const flags = fs.constants.O_WRONLY | fs.constants.O_CREAT | fs.constants.O_APPEND
      | (fs.constants.O_NOFOLLOW ?? 0) | (fs.constants.O_NONBLOCK ?? 0);
    const fd = fs.openSync(logPath, flags, 0o600);
    try {
      fs.writeFileSync(fd, JSON.stringify(safe) + '\n');
    } finally {
      fs.closeSync(fd);
    }
  } catch {
    // Audit logging is opt-in telemetry and must never break hook decisions.
  }
}

function resolveGuardTarget(payload) {
  const args = payload?.toolCall?.args || payload?.tool_input || {};
  return String(args.TargetFile || args.Path || args.DirectoryPath || '');
}

function extractWriteBody(payload) {
  const args = payload?.toolCall?.args || payload?.tool_input || {};
  const editsText = Array.isArray(args.Edits) ? args.Edits.map((e) => (e && e.Replacement) || '').join('\n') : '';
  const chunksText = Array.isArray(args.ReplacementChunks)
    ? args.ReplacementChunks.map((c) => (c && typeof c === 'object' ? (c.ReplacementContent || '') : '')).join('\n')
    : '';
  return [
    args.CodeContent,
    args.ReplacementContent,
    args.Content,
    args.Replacement,
    editsText,
    chunksText,
  ].filter(Boolean).join('\n');
}

function resolveRootForFile(payload, file) {
  const roots = Array.isArray(payload?.workspacePaths)
    ? payload.workspacePaths.filter((r) => typeof r === 'string' && path.isAbsolute(r))
    : [];
  if (file && path.isAbsolute(file)) {
    const matched = roots.find((r) => {
      const rel = path.relative(r, file);
      return rel && !rel.startsWith('..') && !path.isAbsolute(rel);
    });
    if (matched) return matched;
  }
  return roots[0] || process.cwd();
}

function isConfigExempt(file, rootDir, config) {
  if (!harnessConfig) return false;
  return harnessConfig.isExemptFromConfig(file, rootDir, config);
}

function evaluateWriteGuard(payload) {
  const file = resolveGuardTarget(payload);
  const rootDir = resolveRootForFile(payload, file);
  let cfg = null;
  let configExempt = false;
  if (harnessConfig) {
    try {
      cfg = harnessConfig.loadHarnessConfig(rootDir);
      configExempt = harnessConfig.isExemptFromConfig(file, rootDir, cfg);
    } catch (err) {
      return {
        decision: 'force_ask',
        rule: 'harness-config-error',
        reason: `Guard fail-closed: ${err.message}`,
      };
    }
  }
  if (/\.md$/i.test(file)) return { decision: 'allow' };
  const secretExempt = isSecretExempt(file) || configExempt;
  const docOrExample = isDocOrExample(file) || configExempt;
  const exemptFromSynthetic = isSyntheticExempt(file) || configExempt;
  const body = extractWriteBody(payload);

  const matchedSecrets = secretExempt ? [] : matchSecretRules(body);
  if (matchedSecrets.length) {
    return {
      decision: 'force_ask',
      rule: `secret:${matchedSecrets.join(',')}`,
      reason: `Blocked by V6 Secret Leak Guard (${matchedSecrets.join(', ')}): literal in ${path.basename(file)} (<REDACTED>).`,
    };
  }

  if (!exemptFromSynthetic) {
    if (hasSyntheticDataViolation(body)) {
      return {
        decision: 'ask',
        rule: 'production-no-mock',
        reason: 'Blocked by V6 production-no-mock-guard: fake/mock stores, dummy IDs/tokens, and deferred TODO stubs are prohibited in production paths.',
      };
    }
  } else if (!docOrExample && !isDetectorSample(file, rootDir) && tamperingRe.test(body)) {
    return {
      decision: 'ask',
      rule: 'anti-test-tampering',
      reason: 'Blocked by Anti-Test-Tampering Guard: skipping tests (.skip, skip: true, xit, xtest, test.todo, etc.) or tautological assertions are prohibited in test files. Fix production logic instead of bypassing tests.',
    };
  }

  if (!configExempt) {
    const relForSensor = (rootDir && path.isAbsolute(file)) ? path.relative(rootDir, file).replace(/\\/g, '/') : file;
    const sqlFinding = evaluateSqlMigration(body, relForSensor, cfg);
    if (sqlFinding) return sqlFinding;
    const consoleFinding = evaluateProdConsole(body, relForSensor, cfg);
    if (consoleFinding) return consoleFinding;
    const urlFinding = evaluateLocalhostUrl(body, relForSensor, cfg);
    if (urlFinding) return urlFinding;
  }
  return { decision: 'allow' };
}

const SPRINT_ALLOWED_STATUSES = new Set(['blocked', 'ready', 'in-progress', 'in-review', 'done']);
const SPRINT_ALLOWED_VERDICTS = new Set(['PASS', 'APPROVE', 'APPROVE WITH NITS']);

function isSprintPlaceholder(value) {
  const s = String(value || '').trim();
  return !s || /^(?:pending|tbd|todo|none|n\/a|-|looks good)$/i.test(s);
}

function normTicketNum(raw) {
  const digits = String(raw || '').trim().replace(/^#/, '');
  if (!/^\d+$/.test(digits)) return '';
  return String(Number(digits));
}

function readSmallRegularFile(filePath, maxBytes) {
  try {
    return readBounded(filePath, maxBytes).toString('utf8');
  } catch {
    return null;
  }
}

function isExternalBlockerActive(value) {
  const s = String(value || '').trim();
  return Boolean(s) && !/^(?:none|null|n\/a|-)$/i.test(s);
}

function parseSprintBoardRows(markdown) {
  const rows = new Map();
  if (!markdown) return rows;
  const lines = markdown.split(/\r?\n/);
  let ticketCol = -1;
  let statusCol = -1;
  let blockedCol = -1;
  const cleanCell = (c) => String(c || '').replace(/[*`]/g, '').trim().toLowerCase();
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (/^##\s+(?:\d+\.\s+)?Traceability\b/i.test(line)) break;
    if (!line.trimStart().startsWith('|')) continue;
    if (/^\s*\|[\s:|\-]+\|$/.test(lines[i + 1] || '')) {
      const headers = line.trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map(cleanCell);
      ticketCol = headers.indexOf('ticket');
      statusCol = headers.indexOf('status');
      blockedCol = headers.findIndex((h) => h === 'blocked by');
      continue;
    }
    if (ticketCol === -1 || statusCol === -1) continue;
    const cols = line.trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map((c) => c.trim());
    const idMatch = /#(\d+)/.exec(cols[ticketCol] || '');
    const statusVal = cleanCell(cols[statusCol]);
    if (!idMatch || !SPRINT_ALLOWED_STATUSES.has(statusVal)) continue;
    const num = normTicketNum(idMatch[1]);
    if (!num || rows.has(num)) continue;
    let blockedBy = [];
    if (blockedCol >= 0) {
      const cell = cols[blockedCol] || '';
      if (!/^`?none`?$/i.test(cell)) {
        blockedBy = [...cell.matchAll(/#(\d+)/g)].map((m) => normTicketNum(m[1])).filter(Boolean);
      }
    }
    rows.set(num, { status: statusVal, blockedBy });
  }
  return rows;
}

function inspectSprintState(rootDir) {
  if (!rootDir || typeof rootDir !== 'string') return null;
  const sprintDir = path.join(rootDir, '.agents', 'memory', 'sprint');
  const statePath = path.join(sprintDir, 'STATE.json');
  const boardPath = path.join(sprintDir, 'SPRINT.md');

  let stateRaw = null;
  let boardRaw = null;
  try {
    stateRaw = readSmallRegularFile(statePath, 65536);
  } catch {
    stateRaw = null;
  }
  try {
    boardRaw = readSmallRegularFile(boardPath, 131072);
  } catch {
    boardRaw = null;
  }
  if (stateRaw === null && boardRaw === null) return null;

  const boardRows = parseSprintBoardRows(boardRaw);
  const rank = { 'in-review': 0, 'in-progress': 1, ready: 2, blocked: 3, done: 4 };

  if (stateRaw !== null) {
    let state;
    try {
      state = JSON.parse(stateRaw);
    } catch {
      return {
        mode: 'state',
        done: false,
        hasActive: false,
        hasInReview: false,
        doneCount: 0,
        totalCount: 0,
        eligibleToUnblock: [],
        nextTicket: null,
        errors: ['STATE.json is malformed JSON; fix it before continuing or stopping.'],
        statusById: new Map(),
      };
    }
    const errors = [];
    if (!state || typeof state !== 'object' || Array.isArray(state) || (state.version !== 1 && state.version !== 2) || !Array.isArray(state.tickets)) {
      errors.push('STATE.json must be a version: 1 or 2 object with a tickets array.');
      return {
        mode: 'state',
        done: false,
        hasActive: false,
        hasInReview: false,
        doneCount: 0,
        totalCount: 0,
        eligibleToUnblock: [],
        nextTicket: null,
        errors,
        statusById: new Map(),
      };
    }

    const statusById = new Map();
    const list = [];
    for (const t of state.tickets) {
      const num = normTicketNum(t?.id);
      const id = num ? `#${String(t.id).trim().replace(/^#/, '')}` : String(t?.id || '?');
      const status = String(t?.status || '').toLowerCase();
      if (!SPRINT_ALLOWED_STATUSES.has(status)) {
        errors.push(`Ticket ${id} in STATE.json has invalid status '${status}'.`);
      }
      if (num) statusById.set(num, status);
      if (status === 'done') {
        const steps = Array.isArray(t.steps) ? t.steps : [];
        if (steps.some((s) => s?.done !== true)) {
          errors.push(`Ticket ${id} is 'done' in STATE.json with unfinished steps.`);
        }
        const acs = Array.isArray(t.acceptance) ? t.acceptance : [];
        if (acs.length === 0) {
          errors.push(`Ticket ${id} is 'done' in STATE.json with no acceptance criteria.`);
        } else {
          for (const ac of acs) {
            if (ac?.passes !== true || isSprintPlaceholder(ac?.evidence)) {
              errors.push(`Ticket ${id} acceptance ${ac?.id || '?'} must have passes: true and concrete evidence.`);
              break;
            }
          }
        }
        if (!SPRINT_ALLOWED_VERDICTS.has(String(t.reviewVerdict || ''))) {
          errors.push(`Ticket ${id} is 'done' without passing reviewVerdict (PASS | APPROVE | APPROVE WITH NITS).`);
        }
      }
      const boardRow = num ? boardRows.get(num) : null;
      if (boardRow && boardRow.status !== status) {
        errors.push(`Status mismatch for ${id}: STATE.json='${status}' vs SPRINT.md='${boardRow.status}'. Run validate-board.mjs .agents/memory/sprint/STATE.json --sync.`);
      }
      const steps = Array.isArray(t?.steps) ? t.steps : [];
      const blockedBy = Array.isArray(t?.blockedBy) ? t.blockedBy.map(normTicketNum).filter(Boolean) : [];
      list.push({
        id,
        num,
        status,
        blockedBy,
        externalBlocker: isExternalBlockerActive(t?.externalBlocker),
        file: String(t?.file || 'tickets/<NN>-<slug>.md'),
        doneSteps: steps.filter((s) => s?.done === true).length,
        totalSteps: steps.length,
      });
    }

    const eligibleToUnblock = [];
    for (const t of list) {
      if (t.status === 'blocked' && !t.externalBlocker && t.blockedBy.length > 0
          && t.blockedBy.every((dep) => statusById.get(dep) === 'done')) {
        eligibleToUnblock.push(t.id);
        errors.push(`Ticket ${t.id} is still 'blocked' even though all blockers are 'done'. Run validate-board.mjs .agents/memory/sprint/STATE.json --sync to unblock it to 'ready'.`);
      }
    }

    const doneCount = list.filter((t) => t.status === 'done').length;
    const isBoardDone = String(state.boardStatus || '').toUpperCase() === 'DONE';
    if (isBoardDone && doneCount < list.length) {
      errors.push('STATE.json boardStatus is DONE while tickets remain unfinished.');
    }
    const nextTicket = list
      .filter((t) => t.status !== 'done')
      .sort((a, b) => (rank[a.status] ?? 9) - (rank[b.status] ?? 9))[0] || null;
    return {
      mode: 'state',
      done: isBoardDone && errors.length === 0,
      hasActive: list.some((t) => t.status === 'in-progress' || t.status === 'in-review'),
      hasInReview: list.some((t) => t.status === 'in-review'),
      doneCount,
      totalCount: list.length,
      eligibleToUnblock,
      nextTicket,
      errors,
      statusById,
    };
  }

  // Legacy SPRINT.md-only board fallback (no STATE.json)
  const boardDone = /\*\*Board Status\*\*:\s*`?DONE\b/i.test((boardRaw || '').slice(0, 4096));
  const statusById = new Map();
  const list = [...boardRows.entries()].map(([num, row]) => {
    statusById.set(num, row.status);
    return {
      id: `#${num.padStart(2, '0')}`,
      num,
      status: row.status,
      blockedBy: row.blockedBy,
      file: '',
      doneSteps: 0,
      totalSteps: 0,
    };
  });
  const errors = [];
  const eligibleToUnblock = [];
  for (const t of list) {
    if (t.status === 'blocked' && t.blockedBy.length > 0 && t.blockedBy.every((dep) => statusById.get(dep) === 'done')) {
      eligibleToUnblock.push(t.id);
      errors.push(`Ticket ${t.id} is still 'blocked' even though all blockers are 'done'. Run validate-board.mjs .agents/memory/sprint/SPRINT.md --sync to unblock it to 'ready'.`);
    }
  }
  const doneCount = list.filter((t) => t.status === 'done').length;
  const nextTicket = list
    .filter((t) => t.status !== 'done')
    .sort((a, b) => (rank[a.status] ?? 9) - (rank[b.status] ?? 9))[0] || null;
  return {
    mode: 'board',
    done: (boardDone || (list.length > 0 && doneCount === list.length)) && errors.length === 0,
    hasActive: list.some((t) => t.status === 'in-progress' || t.status === 'in-review'),
    hasInReview: list.some((t) => t.status === 'in-review'),
    doneCount,
    totalCount: list.length,
    eligibleToUnblock,
    nextTicket,
    errors,
    statusById,
  };
}

module.exports = {
  secretRules,
  isSecretExempt,
  isDocOrExample,
  isTestFile,
  isTestOnly,
  isDetectorSample,
  isSyntheticExempt,
  isConfigExempt,
  disallowedPatternRe,
  tamperingRe,
  diffTamperingRe,
  hardcodedUrlRe,
  prodConsoleRe,
  matchSecretRules,
  hasSyntheticDataViolation,
  evaluateSqlMigration,
  evaluateProdConsole,
  evaluateLocalhostUrl,
  remediationForGate,
  redactText,
  isContainedScratchDir,
  appendAuditLog,
  evaluateWriteGuard,
  inspectSprintState,
};
