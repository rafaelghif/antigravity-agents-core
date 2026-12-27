const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const readBounded = require('./bounded-file.cjs');

const MAX_STDIN_BYTES = 262144;
const MAX_STATE_BYTES = 65536;
const MAX_BOARD_BYTES = 131072;
const HEADER_PROBE_BYTES = 65536;
const MAX_MANIFEST_BYTES = 1048576;
const STATUS_RANK = { 'in-review': 0, 'in-progress': 1, ready: 2, blocked: 3 };

function readHeader(filePath) {
  let fd;
  try {
    const st = fs.lstatSync(filePath);
    if (!st.isFile()) return '';
    const flags = fs.constants.O_RDONLY | (fs.constants.O_NOFOLLOW ?? 0) | (fs.constants.O_NONBLOCK ?? 0);
    fd = fs.openSync(filePath, flags);
    const buffer = Buffer.alloc(HEADER_PROBE_BYTES);
    return buffer.toString('utf8', 0, fs.readSync(fd, buffer));
  } catch {
    return '';
  } finally {
    if (fd !== undefined) {
      try { fs.closeSync(fd); } catch { /* ignore close error */ }
    }
  }
}

function normTicketNum(raw) {
  return String(Number(String(raw || '').replace(/^#/, '')));
}

function hasExternalBlocker(value) {
  const text = String(value || '').trim();
  return Boolean(text) && !/^(?:none|null|n\/a|-)$/i.test(text);
}

function reciteState(root) {
  const resume = 'Run node .agents/skills/to-tickets/scripts/validate-board.mjs .agents/memory/sprint/STATE.json --resume before selecting work.';
  try {
    const stateFile = path.join(root, '.agents', 'memory', 'sprint', 'STATE.json');
    const state = JSON.parse(readBounded(stateFile, MAX_STATE_BYTES).toString('utf8'));
    if (!Array.isArray(state.tickets)) return resume;
    if (String(state.boardStatus || '').toUpperCase() === 'DONE') return '';
    const statusByNum = new Map(state.tickets.map((t) => [normTicketNum(t.id), String(t.status || '').toLowerCase()]));
    const staleBlocked = state.tickets
      .filter((t) => t && t.status === 'blocked' && !hasExternalBlocker(t.externalBlocker)
        && Array.isArray(t.blockedBy) && t.blockedBy.length > 0
        && t.blockedBy.every((dep) => statusByNum.get(normTicketNum(dep)) === 'done'))
      .map((t) => t.id);
    if (staleBlocked.length) {
      return (`UNBLOCK ${staleBlocked.join(', ')} -> ready (run validate-board.mjs .agents/memory/sprint/STATE.json --sync).`).slice(0, 320);
    }
    const candidates = state.tickets
      .filter((t) => t && t.status !== 'done')
      .sort((a, b) => (STATUS_RANK[a.status] ?? 9) - (STATUS_RANK[b.status] ?? 9));
    const [active, second] = candidates;
    if (!active) return '';
    if (!['ready', 'in-progress', 'in-review'].includes(active.status) || !/^#?\d+$/.test(active.id) || hasExternalBlocker(active.externalBlocker) || active.status === second?.status) return resume;
    const steps = Array.isArray(active.steps) ? active.steps : [];
    const done = steps.filter((step) => step && step.done).length;
    const next = (steps.find((step) => step && !step.done) || {}).text || '';
    const lockedCount = Array.isArray(state.decisions) ? state.decisions.filter((d) => d && d.locked).length : 0;
    return (`Active ${active.id} (${active.status}) | Steps ${done}/${steps.length} | Locked DEC ${lockedCount}${next ? ` | Next: ${String(next).slice(0, 80)}` : ''} | Read only --brief=${active.id} and relevant PROGRESS.md tail.`).slice(0, 320);
  } catch (error) {
    if (error.code !== 'ENOENT') return resume;
  }

  try {
    const boardFile = path.join(root, '.agents', 'memory', 'sprint', 'SPRINT.md');
    const st = fs.lstatSync(boardFile);
    if (st.isFile() && st.size <= MAX_BOARD_BYTES) {
      const raw = fs.readFileSync(boardFile, 'utf8');
      if (/Board Status\*\*:\s*`?DONE\b/i.test(raw.slice(0, HEADER_PROBE_BYTES))) return '';
      const rows = [];
      for (const line of raw.split(/\r?\n/)) {
        if (/^##\s+(?:\d+\.\s+)?Traceability\b/i.test(line)) break;
        if (!line.trimStart().startsWith('|')) continue;
        const id = /\[`?#(\d+)`?\]|`#(\d+)`/.exec(line);
        const status = /`(blocked|ready|in-progress|in-review|done)`/i.exec(line);
        if (id && status && status[1].toLowerCase() !== 'done') {
          rows.push({ id: `#${id[1] || id[2]}`, status: status[1].toLowerCase() });
        }
      }
      const active = rows.sort((a, b) => (STATUS_RANK[a.status] ?? 9) - (STATUS_RANK[b.status] ?? 9))[0];
      if (active) return (`Active ${active.id} (${active.status}) | Read SPRINT.md + HANDOFF.md.`).slice(0, 320);
    }
  } catch {
    // Missing or unreadable SPRINT.md fails quiet.
  }
  return '';
}

function computeManifestHash(root, relPaths) {
  const hash = crypto.createHash('sha256');
  const sorted = [...new Set(relPaths)].sort();
  let realRoot;
  try {
    realRoot = fs.realpathSync.native(root);
  } catch {
    return null;
  }
  for (const rel of sorted) {
    if (typeof rel !== 'string' || !rel || rel.includes('\0')) return null;
    const normalized = rel.replace(/\\/g, '/');
    if (path.isAbsolute(normalized) || normalized.split('/').some((seg) => seg === '..' || seg === '.')) return null;
    const abs = path.resolve(root, normalized);
    try {
      const st = fs.lstatSync(abs);
      if (!st.isFile() || st.size > MAX_MANIFEST_BYTES) {
        hash.update(`${normalized}:MISSING\0`);
        continue;
      }
      const realParent = fs.realpathSync.native(path.dirname(abs));
      const relCheck = path.relative(realRoot, realParent);
      if (relCheck.startsWith('..') || path.isAbsolute(relCheck)) return null;
      hash.update(`${normalized}:`);
      const buf = fs.readFileSync(abs);
      if (!buf.includes(0)) {
        hash.update(Buffer.from(buf.toString('utf8').replace(/\r\n/g, '\n'), 'utf8'));
      } else {
        hash.update(buf);
      }
      hash.update('\0');
    } catch {
      hash.update(`${normalized}:MISSING\0`);
    }
  }
  return hash.digest('hex').slice(0, 16);
}

const ROOT_MANIFESTS = [
  'package.json', 'pubspec.yaml', 'go.mod', 'go.work', 'Cargo.toml',
  'pyproject.toml', 'requirements.txt', 'Gemfile', 'composer.json',
  'pom.xml', 'build.gradle', 'build.gradle.kts', 'Package.swift', 'mix.exs',
];

function hasProjectManifest(root) {
  if (ROOT_MANIFESTS.some((name) => fs.existsSync(path.join(root, name)))) return true;
  try {
    return fs.readdirSync(root).some((name) => /\.(?:csproj|sln)$/i.test(name));
  } catch {
    return false;
  }
}

function checkIndexDrift(root) {
  const hints = [];
  const contextPath = path.join(root, 'CONTEXT.md');
  if (!fs.existsSync(contextPath)) {
    if (hasProjectManifest(root)) {
      hints.push('Missing CONTEXT.md: run /index-project before code changes.');
    }
  } else if (/_\[(?:To be indexed|exact )/i.test(readHeader(contextPath))) {
    hints.push('Unindexed CONTEXT.md: run /index-project before code changes.');
  }

  const codemapPath = path.join(root, '.agents', 'memory', 'CODEMAP.md');
  if (fs.existsSync(codemapPath)) {
    const header = readHeader(codemapPath);
    const metaMatch = /<!--\s*aac-codemap:([^>]*)-->/.exec(header);
    const manifestsMatch = /<!--\s*aac-manifests:([^>]*)-->/.exec(header);
    if (!metaMatch) {
      hints.push('Stale CODEMAP.md: run node .agents/skills/index-project/scripts/scan-repo.mjs --write-codemap.');
    } else {
      const recordedHash = /\bmanifestHash=([a-f0-9]{16})\b/.exec(metaMatch[1])?.[1] || '';
      if (recordedHash && manifestsMatch) {
        try {
          const list = JSON.parse(manifestsMatch[1].trim());
          if (Array.isArray(list) && list.length <= 128) {
            const currentHash = computeManifestHash(root, list);
            if (currentHash && currentHash !== recordedHash) {
              hints.push('Stale CODEMAP.md: run node .agents/skills/index-project/scripts/scan-repo.mjs --write-codemap.');
            }
          }
        } catch {
          hints.push('Stale CODEMAP.md: run node .agents/skills/index-project/scripts/scan-repo.mjs --write-codemap.');
        }
      }
    }
  }
  return hints;
}

function buildSessionStart(event) {
  const safeEvent = event && typeof event === 'object' ? event : {};
  const steps = [];
  const emit = (message) => steps.push({ systemMessage: { systemMessage: `[AAC SessionStart] ${message}` } });
  const rawDays = Number(process.env.AAC_SCRATCH_HANDOFF_MAX_AGE_DAYS);
  const maxAgeMs = (Number.isFinite(rawDays) && rawDays >= 0 ? rawDays : 14) * 86400000;
  const isSubagent = Boolean(safeEvent.rootConversationId && safeEvent.conversationId && safeEvent.rootConversationId !== safeEvent.conversationId);

  if (!isSubagent) {
    const mounted = Array.isArray(safeEvent.workspacePaths) ? safeEvent.workspacePaths : [];
    const candidates = mounted.length ? mounted : [safeEvent.cwd === undefined ? process.cwd() : safeEvent.cwd];
    const roots = [...new Set(candidates.filter((root) => typeof root === 'string' && path.isAbsolute(root)))];
    const notes = [];

    for (const [index, root] of roots.entries()) {
      const exists = (rel) => fs.existsSync(path.join(root, rel));
      const isFresh = (rel) => {
        try {
          const st = fs.statSync(path.join(root, rel));
          return maxAgeMs === 0 || (Date.now() - st.mtimeMs) <= maxAgeMs;
        } catch {
          return false;
        }
      };
      const located = (preferred, legacy) => [preferred, legacy].find(exists);
      const scratch = '.scratch/handoff.md';
      const stateLine = reciteState(root);
      const board = located('.agents/memory/sprint/SPRINT.md', 'docs/sprint/SPRINT.md');
      const handoff = located('.agents/memory/sprint/HANDOFF.md', 'docs/sprint/HANDOFF.md');
      const boardDone = board && /Board Status\*\*:\s*`?DONE\b/i.test(readHeader(path.join(root, board)));
      const handoffDone = handoff && !board && /Next action\*\*:\s*Complete\b/i.test(readHeader(path.join(root, handoff)));
      const done = boardDone || handoffDone;
      const pointers = [!stateLine && exists(scratch) && isFresh(scratch) && scratch, !done && !stateLine && (handoff || board)].filter(Boolean);
      const hints = [];

      if (stateLine) hints.push(stateLine);
      if (pointers.length) hints.push(`Resume only matching work: ${pointers.join(', ')}.`);
      hints.push(...checkIndexDrift(root));
      if (!exists('.agents/memory/LESSONS.md') && exists('docs/learnings/LESSONS.md')) {
        hints.push('Legacy lessons: docs/learnings/LESSONS.md.');
      }
      if (hints.length) notes.push(`${roots.length > 1 ? `Workspace ${index + 1}: ` : ''}${hints.join(' ')}`);
    }
    if (notes.length) emit(notes.join(' '));
  }

  if (String(process.env.AAC_PERSONA || '').toLowerCase() === 'neutral') {
    emit('AAC_PERSONA=neutral is active. Use direct, clinical prose with verification evidence.');
  }
  return { injectSteps: steps };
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
      if (size > MAX_STDIN_BYTES) return out({ injectSteps: [] });
      const event = JSON.parse(Buffer.concat(parts).toString('utf8') || '{}');
      parts = [];
      out(buildSessionStart(event));
    } catch {
      out({ injectSteps: [] });
    }
  });
} else {
  module.exports = { buildSessionStart, checkIndexDrift, computeManifestHash };
}
