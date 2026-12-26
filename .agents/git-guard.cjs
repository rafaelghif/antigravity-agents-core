const path = require('node:path');
const { appendAuditLog } = require('./policy-rules.cjs');

const PROTECTED_BRANCH_RE = /^(?:refs\/heads\/)?(?:main|master|production|staging|release\/[^\s]+)$/i;
const PROTECTED_BRANCH_TOKEN_RE = /\b(?:refs\/heads\/)?(?:main|master|production|staging|release\/[^\s]+)\b/i;

function splitShellSegments(raw) {
  const segments = [];
  let buf = '';
  let quote = null;
  const input = String(raw || '');
  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if (quote) {
      if (ch === '\\' && quote === '"' && i + 1 < input.length) {
        buf += ch + input[i + 1];
        i++;
        continue;
      }
      if (ch === quote) quote = null;
      buf += ch;
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      buf += ch;
      continue;
    }
    if (ch === ';' || ch === '\n' || ch === '|' || ch === '&') {
      const trimmed = buf.trim();
      if (trimmed) segments.push(trimmed);
      buf = '';
      if ((ch === '|' || ch === '&') && input[i + 1] === ch) i++;
      continue;
    }
    buf += ch;
  }
  const tail = buf.trim();
  if (tail) segments.push(tail);
  return segments;
}

function tokenizeSimple(segment) {
  const tokens = [];
  const re = /"((?:\\.|[^"\\])*)"|'([^']*)'|(\S+)/g;
  let match;
  while ((match = re.exec(segment)) !== null) {
    const isDouble = match[1] !== undefined;
    const isSingle = match[2] !== undefined;
    const rawVal = isDouble ? match[1].replace(/\\(["\\$`])/g, '$1') : isSingle ? match[2] : match[3];
    tokens.push({ quoted: isDouble || isSingle, value: rawVal });
  }
  return tokens;
}

function findGitInvocation(tokens) {
  for (let i = 0; i < tokens.length; i++) {
    const val = tokens[i].value;
    if (/^(?:env|sudo|command|nohup|time|xargs)$/i.test(val) && !tokens[i].quoted) continue;
    if (/^-[A-Za-z0-9]+$/.test(val) && i > 0 && /^(?:xargs|env)$/i.test(tokens[i - 1].value) && !tokens[i].quoted) continue;
    if (/^[A-Za-z_][A-Za-z0-9_]*=/.test(val) && !tokens[i].quoted) continue;
    if (/^(?:.*[/\\])?git(?:\.exe)?$/i.test(val) && !tokens[i].quoted) return i;
    break;
  }
  return -1;
}

function parseGitSubcommand(tokens, gitIndex) {
  let i = gitIndex + 1;
  while (i < tokens.length) {
    const t = tokens[i].value;
    if (t === '-C' || t === '-c' || t === '--git-dir' || t === '--work-tree' || t === '--namespace' || t === '--exec-path') {
      i += 2;
      continue;
    }
    if (t.startsWith('-')) {
      i += 1;
      continue;
    }
    return { subcommand: t.toLowerCase(), args: tokens.slice(i + 1) };
  }
  return null;
}

function inspectWrapper(tokens, mode) {
  if (!tokens.length) return null;
  const first = tokens[0].value;
  // POSIX shells: bash/sh/zsh/dash with -c, -lc, -ec, -euo ... -c, etc.
  if (/^(?:.*[/\\])?(?:bash|sh|zsh|dash)(?:\.exe)?$/i.test(first)) {
    const cIdx = tokens.findIndex((t, idx) => idx > 0 && !t.quoted && /^-[a-z]*c[a-z]*$/i.test(t.value));
    if (cIdx !== -1 && tokens[cIdx + 1]) {
      return inspectCommand(tokens[cIdx + 1].value, mode);
    }
  }
  // PowerShell / pwsh -Command / -c
  if (/^(?:.*[/\\])?(?:powershell|pwsh)(?:\.exe)?$/i.test(first)) {
    const cIdx = tokens.findIndex((t, idx) => idx > 0 && !t.quoted && /^(?:-c|-command)$/i.test(t.value));
    if (cIdx !== -1 && tokens[cIdx + 1]) {
      const rest = tokens.slice(cIdx + 1).map((t) => t.value).join(' ');
      return inspectCommand(rest, mode);
    }
  }
  // Windows cmd /c
  if (/^(?:.*[/\\])?cmd(?:\.exe)?$/i.test(first)) {
    const cIdx = tokens.findIndex((t, idx) => idx > 0 && !t.quoted && /^\/[ck]$/i.test(t.value));
    if (cIdx !== -1 && tokens[cIdx + 1]) {
      const rest = tokens.slice(cIdx + 1).map((t) => t.value).join(' ');
      return inspectCommand(rest, mode);
    }
  }
  // eval "..."
  if (first === 'eval' && !tokens[0].quoted && tokens.length > 1) {
    return inspectCommand(tokens.slice(1).map((t) => t.value).join(' '), mode);
  }
  return null;
}

function inspectSegment(seg, mode) {
  const tokens = tokenizeSimple(seg);
  if (!tokens.length) return null;

  const wrapperHit = inspectWrapper(tokens, mode);
  if (wrapperHit) return wrapperHit;

  const gitIdx = findGitInvocation(tokens);
  if (gitIdx === -1) return null;
  const parsed = parseGitSubcommand(tokens, gitIdx);
  if (!parsed) return null;

  const { subcommand, args } = parsed;
  const rawArgs = args.map((a) => a.value);
  const unquotedArgs = args.filter((a) => !a.quoted).map((a) => a.value);

  if (subcommand === 'push') {
    const hasProtectedRef = rawArgs.some((arg) => {
      const refTarget = arg.includes(':') ? arg.split(':').pop() : arg;
      return PROTECTED_BRANCH_RE.test(refTarget) || (arg.includes(':') && PROTECTED_BRANCH_TOKEN_RE.test(refTarget));
    });
    if (hasProtectedRef) {
      return {
        rule: 'git-protected-push',
        reason: 'Blocked by git-destructive-guard: direct push to protected branch (main/master/release/*/production/staging) requires explicit user confirmation.',
      };
    }
    if (mode === 'legacy') return null;

    if (rawArgs.some((arg) => /^:refs\/tags\//i.test(arg))) {
      return {
        rule: 'git-delete-remote-tag',
        reason: 'Blocked by git-destructive-guard (strict mode): deleting a remote tag requires confirmation.',
      };
    }
    if (unquotedArgs.some((a) => a === '--all' || a === '--mirror')) {
      return {
        rule: 'git-bulk-push',
        reason: 'Blocked by git-destructive-guard (strict mode): git push --all/--mirror can update protected branches and requires confirmation.',
      };
    }
    if (unquotedArgs.some((a) => a === '--force' || a === '-f')) {
      return {
        rule: 'git-force-push',
        reason: 'Blocked by git-destructive-guard (strict mode): raw --force/-f push requires confirmation (prefer --force-with-lease on feature branches).',
      };
    }
    return null;
  }

  if (mode === 'legacy') return null;

  if (subcommand === 'reset' && unquotedArgs.some((a) => a === '--hard' || a === '--merge')) {
    return {
      rule: 'git-reset-hard',
      reason: 'Blocked by git-destructive-guard (strict mode): git reset --hard/--merge discards uncommitted work and requires confirmation.',
    };
  }

  if (subcommand === 'clean') {
    const hasForce = unquotedArgs.some((a) => a === '--force' || /^-[a-z]*f[a-z]*$/i.test(a));
    const hasDir = unquotedArgs.some((a) => /^-[a-z]*d[a-z]*$/i.test(a));
    if (hasForce && hasDir) {
      return {
        rule: 'git-clean-fd',
        reason: 'Blocked by git-destructive-guard (strict mode): git clean -fd/-fdx deletes untracked files and requires confirmation.',
      };
    }
  }

  if (subcommand === 'branch') {
    const hasForceDelete = unquotedArgs.includes('-D')
      || unquotedArgs.some((a) => /^-[a-z]*d[a-z]*f[a-z]*$/i.test(a) || /^-[a-z]*f[a-z]*d[a-z]*$/i.test(a))
      || (unquotedArgs.includes('--delete') && unquotedArgs.includes('--force'));
    if (hasForceDelete && rawArgs.some((a) => PROTECTED_BRANCH_RE.test(a))) {
      return {
        rule: 'git-branch-delete-protected',
        reason: 'Blocked by git-destructive-guard (strict mode): force-deleting a protected branch requires explicit confirmation.',
      };
    }
  }

  if (subcommand === 'restore' && unquotedArgs.some((a) => a === '.' || a === ':/')) {
    return {
      rule: 'git-restore-all',
      reason: 'Blocked by git-destructive-guard (strict mode): git restore . discards uncommitted working-tree changes and requires confirmation.',
    };
  }

  if (subcommand === 'checkout') {
    const hasForce = unquotedArgs.some((a) => a === '--force' || a === '-f');
    const dashDash = unquotedArgs.indexOf('--');
    const discardsAll = (dashDash !== -1 && unquotedArgs.slice(dashDash + 1).some((a) => a === '.' || a === ':/'))
      || unquotedArgs.some((a) => a === '.' || a === ':/');
    if (hasForce || discardsAll) {
      return {
        rule: 'git-checkout-discard',
        reason: 'Blocked by git-destructive-guard (strict mode): git checkout -f/. discards uncommitted working-tree changes and requires confirmation.',
      };
    }
  }

  if (subcommand === 'switch' && unquotedArgs.includes('--discard-changes')) {
    return {
      rule: 'git-switch-discard',
      reason: 'Blocked by git-destructive-guard (strict mode): git switch --discard-changes discards uncommitted work and requires confirmation.',
    };
  }

  if (subcommand === 'stash' && unquotedArgs[0] === 'clear') {
    return {
      rule: 'git-stash-clear',
      reason: 'Blocked by git-destructive-guard (strict mode): git stash clear permanently deletes all stashed work and requires confirmation.',
    };
  }

  return null;
}

function inspectCommand(raw, mode) {
  for (const seg of splitShellSegments(raw)) {
    const hit = inspectSegment(seg, mode);
    if (hit) return hit;
  }
  return null;
}

function checkGitGuard(payload) {
  const start = Date.now();
  const raw = String(payload?.toolCall?.args?.CommandLine || payload?.tool_input?.CommandLine || '').trim();
  const mode = String(process.env.AAC_GIT_GUARD_MODE || 'strict').trim().toLowerCase();
  const hit = inspectCommand(raw, mode);
  const out = hit ? { decision: 'force_ask', reason: hit.reason } : { decision: 'allow' };
  const root = Array.isArray(payload?.workspacePaths) && payload.workspacePaths[0] && path.isAbsolute(payload.workspacePaths[0])
    ? payload.workspacePaths[0]
    : process.cwd();
  appendAuditLog(root, {
    hook: 'git-destructive-guard',
    decision: out.decision,
    rule: hit?.rule,
    durationMs: Date.now() - start,
    conversationId: payload?.conversationId,
  });
  return out;
}

if (require.main === module) {
  let s = '';
  process.stdin.on('data', (d) => { s += d; }).on('end', () => {
    try {
      const payload = JSON.parse(s || '{}');
      process.stdout.write(JSON.stringify(checkGitGuard(payload)) + '\n');
    } catch {
      process.stdout.write(JSON.stringify({ decision: 'force_ask', reason: 'Guard fail-closed on unparseable payload.' }) + '\n');
    }
  });
} else {
  module.exports = checkGitGuard;
}
