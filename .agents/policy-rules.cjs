const fs = require('node:fs');
const path = require('node:path');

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
  ['slack-token', /xox[baprs]-[0-9a-zA-Z-]{10,48}|xoxe-(?:[0-9]+-)?[0-9a-zA-Z-]{10,128}/],
  ['slack-webhook', /https:\/\/hooks\.slack\.com\/services\/T[A-Z0-9]+\/B[A-Z0-9]+\/[A-Za-z0-9]{20,}/],
  ['discord-webhook', /https:\/\/(?:ptb\.|canary\.)?discord(?:app)?\.com\/api\/webhooks\/\d{17,20}\/[A-Za-z0-9_-]{40,}/],
  ['sendgrid-key', /\bSG\.[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{30,}/],
  ['twilio-sid', /\bAC[a-f0-9]{32}\b/],
  ['gcp-key', /AIza[0-9A-Za-z\-_]{35}/],
  ['stripe-key', /sk_(?:live|test)_[0-9a-zA-Z]{16,}/],
  ['openai-key', /sk-(?:proj|svcacct|admin)-[A-Za-z0-9_-]{20,}/],
  ['anthropic-key', /sk-ant-(?:api\d+|oat\d+|admin\d+)?-[A-Za-z0-9_-]{20,}/],
  ['npm-token', /\bnpm_[A-Za-z0-9]{36,}/],
  ['pypi-token', /\bpypi-[A-Za-z0-9_-]{50,}/],
  ['hf-token', /\bhf_[A-Za-z0-9]{30,}/],
  ['db-uri-password', /(?:postgres|postgresql|mysql|mariadb|mongodb(?:\+srv)?|redis|rediss|amqp|amqps):\/\/[^:\s/${}<>]+:[^@\s/${}<>]{4,}@[^\s/]+/i],
  ['jwt-literal', /(?:^|[\s=:'"`])eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/],
  ['private-key', /-----BEGIN (?:(?:RSA|EC|DSA|OPENSSH|PGP|ENCRYPTED) )?PRIVATE KEY-----/],
];

// Only markdown and *.example files are exempt from secret scanning.
// Active config files (package.json, hooks.json, harness.json) are ALWAYS secret-scanned.
const isSecretExempt = (file) => /\.md$|\.example(?:\.[^.]+)?$/i.test(file);
const isDocOrExample = (file) => /\.md$|\.example(?:\.[^.]+)?$|(?:^|[\\/])(?:hooks|package|harness)\.json$/i.test(file);
const isTestFile = (file) => /(\.(?:test|spec)\.[cm]?[jt]sx?|_(?:test)\.(?:dart|go|py|rb)|(?:^|[\\/])test_.*\.py|(?:Test|Tests)\.(?:kt|java|swift|cs|php))|(?:^|[\\/])(?:test|tests|__tests__|integration_test|fixtures?|mocks?)[\\/]/i.test(file) && !/\.(?:md|json)$/i.test(file);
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
const hardcodedUrlRe = /https?:\/\/(?:localhost|127\.0\.0\.1)(?::\d+)?/i;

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

function appendAuditLog(rootDir, entry) {
  if (!/^(1|true)$/i.test(String(process.env.AAC_HOOK_AUDIT_LOG || ''))) return;
  try {
    if (!rootDir || typeof rootDir !== 'string' || !path.isAbsolute(rootDir)) return;
    const scratchDir = path.join(rootDir, '.scratch');
    fs.mkdirSync(scratchDir, { recursive: true });
    const logPath = path.join(scratchDir, 'hook-audit.jsonl');
    const safe = {
      ts: new Date().toISOString(),
      hook: String(entry.hook || 'unknown').slice(0, 64),
      decision: String(entry.decision || 'unknown').slice(0, 32),
      ...(entry.rule ? { rule: String(entry.rule).slice(0, 96) } : {}),
      ...(Number.isFinite(entry.durationMs) ? { durationMs: Math.max(0, Math.round(entry.durationMs)) } : {}),
      ...(entry.conversationId ? { conversationId: String(entry.conversationId).slice(0, 80) } : {}),
    };
    const fd = fs.openSync(logPath, 'a', 0o600);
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
  return [
    args.CodeContent,
    args.ReplacementContent,
    args.Content,
    args.Replacement,
    editsText,
    args.ReplacementChunks ? JSON.stringify(args.ReplacementChunks) : '',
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
  if (/\.md$/i.test(file)) return { decision: 'allow' };
  const rootDir = resolveRootForFile(payload, file);
  let configExempt = false;
  if (harnessConfig) {
    try {
      configExempt = harnessConfig.isExemptFromConfig(file, rootDir);
    } catch (err) {
      return {
        decision: 'ask',
        rule: 'harness-config-error',
        reason: `Guard fail-closed: ${err.message}`,
      };
    }
  }
  const secretExempt = isSecretExempt(file) || configExempt;
  const docOrExample = isDocOrExample(file) || configExempt;
  const exemptFromSynthetic = isSyntheticExempt(file) || configExempt;
  const body = extractWriteBody(payload);

  const matchedSecrets = secretExempt ? [] : matchSecretRules(body);
  if (matchedSecrets.length) {
    return {
      decision: 'ask',
      rule: `secret:${matchedSecrets.join(',')}`,
      reason: `Blocked by V6 Secret Leak Guard (${matchedSecrets.join(', ')}): credential/private-key literal detected (<REDACTED>). Load secrets from env/config instead.`,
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
    return { decision: 'allow' };
  }

  if (!docOrExample && tamperingRe.test(body)) {
    return {
      decision: 'ask',
      rule: 'anti-test-tampering',
      reason: 'Blocked by Anti-Test-Tampering Guard: skipping tests (.skip, skip: true, xit, xtest, test.todo, etc.) or tautological assertions are prohibited in test files. Fix production logic instead of bypassing tests.',
    };
  }
  return { decision: 'allow' };
}

module.exports = {
  secretRules,
  isSecretExempt,
  isDocOrExample,
  isTestFile,
  isTestOnly,
  isSyntheticExempt,
  isConfigExempt,
  disallowedPatternRe,
  tamperingRe,
  diffTamperingRe,
  hardcodedUrlRe,
  matchSecretRules,
  hasSyntheticDataViolation,
  redactText,
  appendAuditLog,
  evaluateWriteGuard,
};
