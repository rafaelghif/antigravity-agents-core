const path = require('node:path');
const { appendAuditLog } = require('./policy-rules.cjs');

const PROTECTED_BRANCH_RE = /^(?:refs\/heads\/)?(?:main|master|production|staging|release\/[^\s]+)$/i;
const PROTECTED_BRANCH_TOKEN_RE = /\b(?:refs\/heads\/)?(?:main|master|production|staging|release\/[^\s]+)\b/i;
const MAX_STDIN_BYTES = 262144;
const MAX_RECURSION_DEPTH = 6;

function extractSubstitutions(raw) {
  const found = [];
  const input = String(raw || '');
  // Extract $(...) allowing nested parens, skipping single-quoted literals.
  let inSingle = false;
  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if (ch === '\\' && !inSingle && i + 1 < input.length) {
      i++;
      continue;
    }
    if (ch === "'") {
      inSingle = !inSingle;
      continue;
    }
    if (inSingle) continue;
    if (ch === '$' && input[i + 1] === '(') {
      let depth = 1;
      let j = i + 2;
      while (j < input.length && depth > 0) {
        if (input[j] === '\\' && j + 1 < input.length) { j += 2; continue; }
        if (input[j] === '(') depth++;
        else if (input[j] === ')') depth--;
        j++;
      }
      if (depth === 0) found.push(input.slice(i + 2, j - 1));
    } else if (ch === '`') {
      const end = input.indexOf('`', i + 1);
      if (end > i + 1) {
        found.push(input.slice(i + 1, end));
        i = end;
      }
    }
  }
  return found;
}

function stripOuterGroup(seg) {
  let s = seg.trim();
  let prev;
  do {
    prev = s;
    if (s.length >= 2 && s[0] === '(' && s[s.length - 1] === ')') {
      s = s.slice(1, -1).trim();
    } else if (s.length >= 2 && s[0] === '{' && s[s.length - 1] === '}') {
      s = s.slice(1, -1).replace(/;$/, '').trim();
    } else if (/^\{\s+/.test(s)) {
      s = s.replace(/^\{\s+/, '').trim();
    } else if (/^\(\s*/.test(s) && !s.includes(')')) {
      s = s.slice(1).trim();
    } else if (/\s+\}$/.test(s)) {
      s = s.replace(/\s+\}$/, '').trim();
    }
  } while (s !== prev);
  return s;
}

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
      if (trimmed) segments.push(stripOuterGroup(trimmed));
      buf = '';
      if ((ch === '|' || ch === '&') && input[i + 1] === ch) i++;
      continue;
    }
    buf += ch;
  }
  const tail = buf.trim();
  if (tail) segments.push(stripOuterGroup(tail));
  return segments.filter(Boolean);
}

function tokenizeSimple(segment) {
  const tokens = [];
  // Handles concatenated quotes like refs/heads/"main" or --"hard" as a single normalized token.
  const re = /(?:[^\s"']+|"(?:\\.|[^"\\])*"|'[^']*')+/g;
  let match;
  while ((match = re.exec(segment)) !== null) {
    const rawTok = match[0];
    let val = '';
    let quoted = false;
    for (let i = 0; i < rawTok.length; i++) {
      const ch = rawTok[i];
      if (ch === '"') {
        quoted = true;
        i++;
        while (i < rawTok.length && rawTok[i] !== '"') {
          if (rawTok[i] === '\\' && i + 1 < rawTok.length && /["\\$`]/.test(rawTok[i + 1])) {
            val += rawTok[i + 1];
            i += 2;
          } else {
            val += rawTok[i];
            i++;
          }
        }
      } else if (ch === "'") {
        quoted = true;
        i++;
        while (i < rawTok.length && rawTok[i] !== "'") {
          val += rawTok[i];
          i++;
        }
      } else {
        val += ch;
      }
    }
    tokens.push({ quoted, value: val });
  }
  return tokens;
}

function findGitInvocation(tokens) {
  for (let i = 0; i < tokens.length; i++) {
    const val = tokens[i].value;
    if (/^[A-Za-z_][A-Za-z0-9_]*=/.test(val)) continue;
    if (val === 'env') {
      i++;
      while (i < tokens.length) {
        if (tokens[i].value === '--') { i++; break; }
        if (/^(?:-C|-u|-S|--chdir|--unset)$/.test(tokens[i].value)) { i += 2; continue; }
        if (tokens[i].value.startsWith('-') || /^[A-Za-z_][A-Za-z0-9_]*=/.test(tokens[i].value)) { i++; continue; }
        break;
      }
      i--;
      continue;
    }
    if (val === 'sudo') {
      i++;
      while (i < tokens.length) {
        if (tokens[i].value === '--') { i++; break; }
        if (/^(?:-u|-g|-C|-h|-p|-r|-t|-U)$/.test(tokens[i].value)) { i += 2; continue; }
        if (tokens[i].value.startsWith('-')) { i++; continue; }
        break;
      }
      i--;
      continue;
    }
    if (val === 'timeout') {
      i++;
      while (i < tokens.length && tokens[i].value.startsWith('-')) {
        i += /^(?:-k|-s|--kill-after|--signal)$/.test(tokens[i].value) ? 2 : 1;
      }
      // skip duration token
      continue;
    }
    if (/^(?:command|nohup|time|xargs|busybox|nice|stdbuf|setsid|exec)$/i.test(val)) {
      if (val === 'nice' && tokens[i + 1]?.value === '-n') i += 2;
      continue;
    }
    if (/^-[A-Za-z0-9-]+$/.test(val) && i > 0) continue;
    if (/^(?:.*[/\\])?git(?:\.exe)?$/i.test(val)) return i;
    break;
  }
  return -1;
}

function parseGitSubcommand(tokens, gitIndex) {
  let i = gitIndex + 1;
  const configOverrides = [];
  while (i < tokens.length) {
    const t = tokens[i].value;
    if (t === '-c' && tokens[i + 1]) {
      configOverrides.push(tokens[i + 1].value);
      i += 2;
      continue;
    }
    if (t.startsWith('-c') && t.length > 2) {
      configOverrides.push(t.slice(2));
      i += 1;
      continue;
    }
    if (t === '-C' || t === '--git-dir' || t === '--work-tree' || t === '--namespace' || t === '--exec-path') {
      i += 2;
      continue;
    }
    if (t.startsWith('-')) {
      i += 1;
      continue;
    }
    return { subcommand: t.toLowerCase(), args: tokens.slice(i + 1), configOverrides };
  }
  return configOverrides.length ? { subcommand: '', args: [], configOverrides } : null;
}

function inspectWrapper(tokens, mode, depth) {
  if (!tokens.length || depth >= MAX_RECURSION_DEPTH) return null;
  const first = tokens[0].value;
  // POSIX shells: bash/sh/zsh/dash with -c, -lc, -ec, optionally followed by --
  if (/^(?:.*[/\\])?(?:bash|sh|zsh|dash)(?:\.exe)?$/i.test(first)) {
    const cIdx = tokens.findIndex((t, idx) => idx > 0 && /^-[a-z]*c[a-z]*$/i.test(t.value));
    if (cIdx !== -1) {
      let cmdIdx = cIdx + 1;
      if (tokens[cmdIdx]?.value === '--') cmdIdx++;
      if (tokens[cmdIdx]) return inspectCommand(tokens[cmdIdx].value, mode, depth + 1);
    }
  }
  // PowerShell / pwsh -Command / -c / -EncodedCommand
  if (/^(?:.*[/\\])?(?:powershell|pwsh)(?:\.exe)?$/i.test(first)) {
    if (tokens.some((t, idx) => idx > 0 && /^(?:-enc|-encodedcommand|-e)$/i.test(t.value))) {
      return {
        rule: 'git-encoded-powershell',
        reason: 'Blocked by git-destructive-guard: encoded PowerShell command cannot be safely inspected and requires confirmation.',
      };
    }
    const cIdx = tokens.findIndex((t, idx) => idx > 0 && /^(?:-c|-command)$/i.test(t.value));
    if (cIdx !== -1 && tokens[cIdx + 1]) {
      return inspectCommand(tokens.slice(cIdx + 1).map((t) => t.value).join(' '), mode, depth + 1);
    }
  }
  // Windows cmd /c or /c"..."
  if (/^(?:.*[/\\])?cmd(?:\.exe)?$/i.test(first)) {
    const inlineIdx = tokens.findIndex((t, idx) => idx > 0 && /^\/[ck].+/i.test(t.value));
    if (inlineIdx !== -1) {
      const rest = [tokens[inlineIdx].value.slice(2), ...tokens.slice(inlineIdx + 1).map((t) => t.value)].join(' ');
      return inspectCommand(rest, mode, depth + 1);
    }
    const cIdx = tokens.findIndex((t, idx) => idx > 0 && /^\/[ck]$/i.test(t.value));
    if (cIdx !== -1 && tokens[cIdx + 1]) {
      return inspectCommand(tokens.slice(cIdx + 1).map((t) => t.value).join(' '), mode, depth + 1);
    }
  }
  // Interpreters invoking git inline (node -e, python -c, perl -e, ruby -e)
  if (/^(?:.*[/\\])?(?:node|python3?|perl|ruby)(?:\.exe)?$/i.test(first)) {
    const flagRe = /^(?:node|perl|ruby)/i.test(path.basename(first)) ? /^(?:-e|--eval)$/ : /^-c$/;
    const cIdx = tokens.findIndex((t, idx) => idx > 0 && flagRe.test(t.value));
    if (cIdx !== -1 && tokens[cIdx + 1]) {
      const code = tokens.slice(cIdx + 1).map((t) => t.value).join(' ');
      if (/\bgit\b/i.test(code) && /\b(?:push|reset|clean|branch|restore|checkout|switch|stash|update-ref|hooksPath)\b/i.test(code)) {
        return {
          rule: 'git-interpreter-exec',
          reason: 'Blocked by git-destructive-guard: inline interpreter code appears to invoke a sensitive git command and requires confirmation.',
        };
      }
    }
  }
  // eval "..."
  if (first === 'eval' && tokens.length > 1) {
    return inspectCommand(tokens.slice(1).map((t) => t.value).join(' '), mode, depth + 1);
  }
  return null;
}

function inspectSegment(seg, mode, depth) {
  const tokens = tokenizeSimple(seg);
  if (!tokens.length) return null;

  const wrapperHit = inspectWrapper(tokens, mode, depth);
  if (wrapperHit) return wrapperHit;

  const gitIdx = findGitInvocation(tokens);
  if (gitIdx === -1) return null;
  const parsed = parseGitSubcommand(tokens, gitIdx);
  if (!parsed) return null;

  const { subcommand, args, configOverrides } = parsed;
  if (configOverrides.some((ov) => /^(?:alias\.|core\.hookspath)/i.test(ov.trim()))) {
    return {
      rule: 'git-config-override',
      reason: 'Blocked by git-destructive-guard: overriding git aliases or core.hooksPath via -c requires explicit confirmation.',
    };
  }

  // Normalized values (quotes already stripped by tokenizeSimple)
  const normArgs = args.map((a) => a.value);

  if (subcommand === 'push') {
    const hasProtectedRef = normArgs.some((arg) => {
      if (arg.startsWith('-')) return false;
      const stripped = arg.replace(/^\+/, '');
      const refTarget = stripped.includes(':') ? stripped.split(':').pop().replace(/^\+/, '') : stripped;
      return PROTECTED_BRANCH_RE.test(refTarget) || (stripped.includes(':') && PROTECTED_BRANCH_TOKEN_RE.test(refTarget));
    });
    if (hasProtectedRef) {
      return {
        rule: 'git-protected-push',
        reason: 'Blocked by git-destructive-guard: direct push to protected branch (main/master/release/*/production/staging) requires explicit user confirmation.',
      };
    }
    if (mode === 'legacy') return null;

    if (normArgs.some((arg) => /^:refs\/tags\//i.test(arg) || /^:[^:\s]+/.test(arg))) {
      return {
        rule: 'git-delete-remote-ref',
        reason: 'Blocked by git-destructive-guard (strict mode): deleting a remote branch/tag ref requires confirmation.',
      };
    }
    if (normArgs.some((a) => a === '--delete' || a === '-d')) {
      return {
        rule: 'git-delete-remote-ref',
        reason: 'Blocked by git-destructive-guard (strict mode): git push --delete requires confirmation.',
      };
    }
    if (normArgs.some((a) => a === '--all' || a === '--mirror' || a === '--prune')) {
      return {
        rule: 'git-bulk-push',
        reason: 'Blocked by git-destructive-guard (strict mode): git push --all/--mirror/--prune can delete or overwrite protected refs and requires confirmation.',
      };
    }
    if (normArgs.some((a) => a === '--force' || a.startsWith('--force=') || /^-[a-z]*f[a-z]*$/i.test(a) && !/^--force-with-lease/i.test(a))) {
      return {
        rule: 'git-force-push',
        reason: 'Blocked by git-destructive-guard (strict mode): raw --force/-f push requires confirmation (prefer --force-with-lease on feature branches).',
      };
    }
    return null;
  }

  if (mode === 'legacy') return null;

  if (subcommand === 'reset' && normArgs.some((a) => a === '--hard' || a === '--merge')) {
    return {
      rule: 'git-reset-hard',
      reason: 'Blocked by git-destructive-guard (strict mode): git reset --hard/--merge discards uncommitted work and requires confirmation.',
    };
  }

  if (subcommand === 'clean') {
    const hasForce = normArgs.some((a) => a === '--force' || /^-[a-z]*f[a-z]*$/i.test(a));
    const hasDir = normArgs.some((a) => /^-[a-z]*d[a-z]*$/i.test(a));
    if (hasForce && hasDir) {
      return {
        rule: 'git-clean-fd',
        reason: 'Blocked by git-destructive-guard (strict mode): git clean -fd/-fdx deletes untracked files and requires confirmation.',
      };
    }
  }

  if (subcommand === 'branch') {
    const hasDelete = normArgs.some((a) => a === '-d' || a === '-D' || a === '--delete' || /^-[a-z]*d[a-z]*$/i.test(a));
    const hasForce = normArgs.some((a) => a === '-D' || a === '-f' || a === '--force' || /^-[a-z]*f[a-z]*$/i.test(a));
    if (hasDelete && hasForce && normArgs.some((a) => PROTECTED_BRANCH_RE.test(a))) {
      return {
        rule: 'git-branch-delete-protected',
        reason: 'Blocked by git-destructive-guard (strict mode): force-deleting a protected branch requires explicit confirmation.',
      };
    }
  }

  if (subcommand === 'restore' && normArgs.some((a) => a === '.' || a === ':/')) {
    return {
      rule: 'git-restore-all',
      reason: 'Blocked by git-destructive-guard (strict mode): git restore . discards uncommitted working-tree changes and requires confirmation.',
    };
  }

  if (subcommand === 'checkout') {
    const hasForce = normArgs.some((a) => a === '--force' || a === '-f');
    const dashDash = normArgs.indexOf('--');
    const discardsAll = (dashDash !== -1 && normArgs.slice(dashDash + 1).some((a) => a === '.' || a === ':/'))
      || normArgs.some((a) => a === '.' || a === ':/');
    if (hasForce || discardsAll) {
      return {
        rule: 'git-checkout-discard',
        reason: 'Blocked by git-destructive-guard (strict mode): git checkout -f/. discards uncommitted working-tree changes and requires confirmation.',
      };
    }
  }

  if (subcommand === 'switch') {
    const hasDiscard = normArgs.includes('--discard-changes');
    const forceProtected = normArgs.some((a) => a === '-C' || a === '--force-create')
      && normArgs.some((a) => PROTECTED_BRANCH_RE.test(a));
    if (hasDiscard || forceProtected) {
      return {
        rule: 'git-switch-discard',
        reason: 'Blocked by git-destructive-guard (strict mode): git switch --discard-changes / -C <protected> discards uncommitted work or moves protected refs and requires confirmation.',
      };
    }
  }

  if (subcommand === 'stash' && (normArgs[0] === 'clear' || normArgs[0] === 'drop')) {
    return {
      rule: 'git-stash-discard',
      reason: 'Blocked by git-destructive-guard (strict mode): git stash clear/drop deletes stashed work and requires confirmation.',
    };
  }

  if (subcommand === 'update-ref' && normArgs.includes('-d') && normArgs.some((a) => PROTECTED_BRANCH_RE.test(a))) {
    return {
      rule: 'git-update-ref-delete',
      reason: 'Blocked by git-destructive-guard (strict mode): deleting a protected ref with git update-ref -d requires explicit confirmation.',
    };
  }

  if (subcommand === 'config' && normArgs.some((a) => /^core\.hookspath$/i.test(a))) {
    return {
      rule: 'git-hooks-path-config',
      reason: 'Blocked by git-destructive-guard (strict mode): modifying core.hooksPath requires explicit confirmation.',
    };
  }

  return null;
}

function inspectCommand(raw, mode, depth = 0) {
  if (depth >= MAX_RECURSION_DEPTH) return null;
  for (const sub of extractSubstitutions(raw)) {
    const hit = inspectCommand(sub, mode, depth + 1);
    if (hit) return hit;
  }
  for (const seg of splitShellSegments(raw)) {
    const hit = inspectSegment(seg, mode, depth);
    if (hit) return hit;
  }
  return null;
}

function checkGitGuard(payload) {
  const start = Date.now();
  const rawInput = payload?.toolCall?.args?.CommandLine ?? payload?.tool_input?.CommandLine;
  if (typeof rawInput !== 'string' || !rawInput.trim()) {
    return { decision: 'force_ask', reason: 'Guard fail-closed: missing or non-string CommandLine.' };
  }
  const raw = rawInput.trim();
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
  let parts = [];
  let size = 0;
  process.stdin.on('data', (d) => {
    size += d.length;
    if (size <= MAX_STDIN_BYTES) parts.push(d);
  }).on('end', () => {
    try {
      if (size > MAX_STDIN_BYTES) {
        process.stdout.write(JSON.stringify({ decision: 'force_ask', reason: 'Guard fail-closed: payload exceeded limit.' }) + '\n');
        return;
      }
      const payload = JSON.parse(Buffer.concat(parts).toString('utf8') || '{}');
      process.stdout.write(JSON.stringify(checkGitGuard(payload)) + '\n');
    } catch {
      process.stdout.write(JSON.stringify({ decision: 'force_ask', reason: 'Guard fail-closed on unparseable payload.' }) + '\n');
    }
  });
} else {
  module.exports = checkGitGuard;
}
