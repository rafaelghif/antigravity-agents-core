const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { redactText, appendAuditLog, isContainedScratchDir } = require('./policy-rules.cjs');

const MAX_STDIN_BYTES = 4 * 1024 * 1024;
const MAX_SPILL_BYTES = 512 * 1024;
const MAX_SIGNAL_LINES = 50;
const MAX_LINE_CHARS = 240;
const EXPLORATION_PASSTHROUGH_MAX_BYTES = 16 * 1024;
const ANSI_RE = /\x1b(?:\[[0-9;?]*[ -/]*[@-~]|\][^\x07\x1b]*(?:\x07|\x1b\\))/g;
const OVERSIZED_NOTICE = '[AAC Output Filter] Command output exceeded 4 MB guard limit and was suppressed to prevent unredacted secret leaks. Narrow the command output and retry.';
const EXPLORATION_CMD_RE = /^\s*(?:ls|dir|find|tree|wc|stat|curl|jq|agy|rg|cat|head|tail|git\s+(?:status|log|branch|tag|remote|rev-parse|diff\s+--stat|diff\s+--name-only))\b/i;
const SIGNAL_LINE_RE = /(?:^|\b)(?:fail(?:ed|ure|ing)?|error|err\b|exception|traceback|panic|assert(?:ion)?|expected|received|warn(?:ing)?|fatal|denied|timed out|exit(?:\s+code)?\s+[1-9]\d*|not ok\b|---\s+FAIL|passes?|passed|skipped|ok\s+\S+)|\bat\s+\S+:\d+|\bFile\s+"|:\d+:\d+/i;

function parseBoundedInt(raw, fallback, min, max) {
  const num = Number(raw);
  if (!Number.isInteger(num) || num < min || num > max) return fallback;
  return num;
}

function resolveRoot(payload) {
  const roots = Array.isArray(payload?.workspacePaths)
    ? payload.workspacePaths.filter((r) => typeof r === 'string' && path.isAbsolute(r))
    : [];
  const cwd = typeof payload?.cwd === 'string' && path.isAbsolute(payload.cwd) ? payload.cwd : '';
  if (cwd) {
    const matched = roots.find((r) => {
      const rel = path.relative(r, cwd);
      return rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel));
    });
    if (matched) return matched;
  }
  if (roots.length) return roots[0];
  return cwd || process.cwd();
}

function stripAnsiAndCr(text) {
  const cleaned = String(text || '').replace(ANSI_RE, '').replace(/\r\n/g, '\n');
  if (!cleaned.includes('\r')) return cleaned;
  return cleaned.split('\n').map((line) => {
    if (!line.includes('\r')) return line;
    const parts = line.split('\r').filter((p) => p.length > 0);
    return parts.length ? parts[parts.length - 1] : '';
  }).join('\n');
}

function capLine(line) {
  if (line.length <= MAX_LINE_CHARS) return line;
  return `${line.slice(0, MAX_LINE_CHARS - 18)}... [+${line.length - (MAX_LINE_CHARS - 18)} chars]`;
}

function collapseRepeats(lines) {
  const out = [];
  let prev = null;
  let count = 0;
  const flush = () => {
    if (prev === null) return;
    out.push(count > 1 ? `${prev} (repeated ${count}x)` : prev);
  };
  for (const line of lines) {
    if (line === prev) {
      count += 1;
    } else {
      flush();
      prev = line;
      count = 1;
    }
  }
  flush();
  return out;
}

function spillRedactedLog(rootDir, redactedText) {
  try {
    if (!rootDir || !path.isAbsolute(rootDir)) return false;
    const scratchDir = isContainedScratchDir(rootDir);
    if (!scratchDir) return false;
    const logPath = path.join(scratchDir, 'last-cmd.log');
    const temp = `${logPath}.${process.pid}.${crypto.randomBytes(6).toString('hex')}.tmp`;
    const buf = Buffer.from(redactedText, 'utf8');
    let body = buf;
    if (buf.length > MAX_SPILL_BYTES) {
      const half = Math.floor((MAX_SPILL_BYTES - 128) / 2);
      const marker = Buffer.from(`\n... [AAC truncated ${buf.length - half * 2} bytes to respect 512 KB spill cap] ...\n`, 'utf8');
      body = Buffer.concat([buf.subarray(0, half), marker, buf.subarray(buf.length - half)]);
    }
    const fd = fs.openSync(temp, 'wx', 0o600);
    try {
      try {
        fs.writeFileSync(fd, body);
      } finally {
        fs.closeSync(fd);
      }
      fs.renameSync(temp, logPath);
    } finally {
      fs.rmSync(temp, { force: true });
    }
    return true;
  } catch {
    return false;
  }
}

function compressOutput(text) {
  const normalized = stripAnsiAndCr(text);
  const rawLines = normalized.split('\n');
  const deduped = collapseRepeats(rawLines).filter((line) => line.trim().length > 0);
  const originalLineCount = rawLines.length;
  const originalBytes = Buffer.byteLength(text, 'utf8');

  if (deduped.length <= 60) {
    const capped = deduped.map(capLine);
    return {
      text: capped.join('\n'),
      originalLineCount,
      originalBytes,
      compressedLineCount: capped.length,
    };
  }

  const head = deduped.slice(0, 12).map(capLine);
  const tail = deduped.slice(-20).map(capLine);
  const middle = deduped.slice(12, deduped.length - 20);
  const signals = [];
  for (const line of middle) {
    if (SIGNAL_LINE_RE.test(line)) {
      signals.push(capLine(line));
      if (signals.length >= MAX_SIGNAL_LINES) break;
    }
  }
  const omitted = Math.max(0, middle.length - signals.length);
  const parts = [
    ...head,
    ...(signals.length ? ['... [high-signal lines] ...', ...signals] : []),
    ...(omitted > 0 ? [`... [${omitted} lines omitted] ...`] : []),
    ...tail,
  ];
  return {
    text: parts.join('\n'),
    originalLineCount,
    originalBytes,
    compressedLineCount: parts.length,
  };
}

function getCommandLine(payload) {
  const args = payload?.toolCall?.args || payload?.tool_input || {};
  return typeof args.CommandLine === 'string' ? args.CommandLine : '';
}

function isValidJsonResult(text, maxBytes) {
  if (!text || Buffer.byteLength(text, 'utf8') > maxBytes) return false;
  let candidate = String(text).trim();
  const marker = /Command output:\r?\n/.exec(candidate);
  if (marker) {
    candidate = candidate.slice(marker.index + marker[0].length).trim();
  }
  if (!candidate || (candidate[0] !== '{' && candidate[0] !== '[')) return false;
  try {
    JSON.parse(candidate);
    return true;
  } catch {
    return false;
  }
}

function processPostCommand(payload) {
  const startedAt = Date.now();
  if (!payload || typeof payload !== 'object') return {};
  const rawResult = typeof payload.result === 'string' ? payload.result : '';
  if (!rawResult) return {};

  const minBytes = parseBoundedInt(process.env.AAC_CMD_COMPRESS_MIN_BYTES, 4096, 512, 1024 * 1024);
  const minLines = parseBoundedInt(process.env.AAC_CMD_COMPRESS_MIN_LINES, 80, 20, 10000);
  const jsonMaxBytes = parseBoundedInt(process.env.AAC_CMD_JSON_PASSTHROUGH_MAX_BYTES, 65536, 1024, 262144);
  const disableCompress = /^(1|true)$/i.test(String(process.env.AAC_CMD_COMPRESS_DISABLE || ''));

  // Always redact secrets before spilling to disk or returning to model context (INV-001, SEC-001).
  const redacted = redactText(rawResult);
  const wasRedacted = redacted !== rawResult;
  const rawBytes = Buffer.byteLength(rawResult, 'utf8');
  const rawLines = rawResult.split('\n').length;
  const isLarge = rawBytes > minBytes || rawLines > minLines;
  const cmdLine = getCommandLine(payload);
  const skipForExploration = rawBytes <= EXPLORATION_PASSTHROUGH_MAX_BYTES && EXPLORATION_CMD_RE.test(cmdLine);
  const skipForJson = isValidJsonResult(redacted, jsonMaxBytes);
  const rootDir = resolveRoot(payload);

  if (!wasRedacted && (!isLarge || skipForExploration || skipForJson)) {
    return {};
  }

  if (!isLarge || disableCompress || skipForExploration || skipForJson) {
    appendAuditLog(rootDir, {
      hook: 'post-command-output-filter',
      decision: 'redact',
      rule: wasRedacted ? 'secret-redacted' : 'passthrough',
      durationMs: Date.now() - startedAt,
      conversationId: payload.conversationId,
    });
    return { overwriteResult: redacted };
  }

  const spilled = spillRedactedLog(rootDir, redacted);
  const compressed = compressOutput(redacted);
  const header = `[AAC Output Filter: ${compressed.originalLineCount} lines / ${compressed.originalBytes} B -> ${compressed.compressedLineCount} lines${wasRedacted ? '; secrets <REDACTED>' : ''}${spilled ? '; full redacted log: .scratch/last-cmd.log' : ''}]`;
  const candidate = `${header}\n${compressed.text}`;
  const isSmaller = Buffer.byteLength(candidate, 'utf8') < Buffer.byteLength(redacted, 'utf8');

  if (!isSmaller) {
    if (!wasRedacted) return {};
    appendAuditLog(rootDir, {
      hook: 'post-command-output-filter',
      decision: 'redact',
      rule: 'secret-redacted',
      durationMs: Date.now() - startedAt,
      conversationId: payload.conversationId,
    });
    return { overwriteResult: redacted };
  }

  appendAuditLog(rootDir, {
    hook: 'post-command-output-filter',
    decision: 'compress',
    rule: wasRedacted ? 'compress+redact' : 'compress',
    durationMs: Date.now() - startedAt,
    conversationId: payload.conversationId,
  });
  return { overwriteResult: candidate };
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
      if (size > MAX_STDIN_BYTES) return out({ overwriteResult: OVERSIZED_NOTICE });
      const payload = JSON.parse(Buffer.concat(parts).toString('utf8') || '{}');
      parts = [];
      out(processPostCommand(payload));
    } catch {
      out({});
    }
  });
} else {
  module.exports = { processPostCommand, compressOutput, spillRedactedLog, stripAnsiAndCr };
}
