const path = require('node:path');
const { appendAuditLog } = require('./policy-rules.cjs');

const PROTECTED_BRANCH_RE = /^(?:refs\/heads\/)?(?:main|master|production|staging|release\/[^\s]+)$/i;
const PROTECTED_BRANCH_TOKEN_RE = /\b(?:refs\/heads\/)?(?:main|master|production|staging|release\/[^\s]+)\b/i;

function tokenizeSimple(segment) {
  const tokens = [];
  const re = /"([^"\\]*(?:\\.[^"\\]*)*)"|'([^']*)'|(\S+)/g;
  let match;
  while ((match = re.exec(segment)) !== null) {
    tokens.push({
      quoted: match[1] !== undefined || match[2] !== undefined,
      value: match[1] !== undefined ? match[1] : match[2] !== undefined ? match[2] : match[3],
    });
  }
  return tokens;
}

function findGitInvocation(tokens) {
  for (let i = 0; i < tokens.length; i++) {
    const val = tokens[i].value;
    if (/^(?:env|sudo|command|nohup|time)$/i.test(val) && !tokens[i].quoted) continue;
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

function inspectSegment(seg, mode) {
  const tokens = tokenizeSimple(seg);
  if (!tokens.length) return null;

  // Check shell wrappers (e.g. bash -c "git reset --hard")
  const first = tokens[0].value;
  if (/^(?:.*[/\\])?(?:bash|sh|zsh|dash)(?:\.exe)?$/i.test(first)) {
    const cIdx = tokens.findIndex((t, idx) => idx > 0 && t.value === '-c');
    if (cIdx !== -1 && tokens[cIdx + 1]) {
      return inspectCommand(tokens[cIdx + 1].value, mode);
    }
  }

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

  if (subcommand === 'reset' && unquotedArgs.includes('--hard')) {
    return {
      rule: 'git-reset-hard',
      reason: 'Blocked by git-destructive-guard (strict mode): git reset --hard discards uncommitted work and requires confirmation.',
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
    const isForceDelete = unquotedArgs.includes('-D') || (unquotedArgs.includes('--delete') && unquotedArgs.includes('--force'));
    if (isForceDelete && rawArgs.some((a) => PROTECTED_BRANCH_RE.test(a))) {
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
    const dashDash = unquotedArgs.indexOf('--');
    if (dashDash !== -1 && unquotedArgs.slice(dashDash + 1).some((a) => a === '.' || a === ':/')) {
      return {
        rule: 'git-checkout-discard',
        reason: 'Blocked by git-destructive-guard (strict mode): git checkout -- . discards uncommitted working-tree changes and requires confirmation.',
      };
    }
  }

  return null;
}

function inspectCommand(raw, mode) {
  const segments = String(raw || '').split(/[;\n|&]+/).map((seg) => seg.trim()).filter(Boolean);
  for (const seg of segments) {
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
  const out = hit ? { decision: 'ask', reason: hit.reason } : { decision: 'allow' };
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
      process.stdout.write(JSON.stringify({ decision: 'ask', reason: 'Guard fail-closed on unparseable payload.' }) + '\n');
    }
  });
} else {
  module.exports = checkGitGuard;
}
