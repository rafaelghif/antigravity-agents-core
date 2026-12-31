const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const readBounded = require('./bounded-file.cjs');
const { mountedRoots } = require('./hook-context.cjs');
const hashCodemapFiles = require('./codemap-hash.cjs');
const { normalizeTicketId, hasExternalBlocker, parseSprintState } = require('./sprint-state.cjs');
const MAX_SESSION_HASH_BYTES = 4 * 1024 * 1024;
const MAX_SESSION_STATE_BYTES = 64 * 1024;
const MAX_BOARD_BYTES = 131072;
const HEADER_PROBE_BYTES = 65536;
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

function reciteState(root) {
  const resume = 'Run node .agents/skills/to-tickets/scripts/validate-board.mjs .agents/memory/sprint/STATE.json --resume before selecting work.';
  try {
    const stateFile = path.join(root, '.agents', 'memory', 'sprint', 'STATE.json');
    const state = parseSprintState(readBounded(stateFile, MAX_SESSION_STATE_BYTES));
    if (String(state.boardStatus || '').toUpperCase() === 'DONE') return '';
    const statusByNum = new Map(state.tickets.map((t) => [normalizeTicketId(t.id), String(t.status || '').toLowerCase()]));
    const staleBlocked = state.tickets
      .filter((t) => t && t.status === 'blocked' && !hasExternalBlocker(t.externalBlocker)
        && Array.isArray(t.blockedBy) && t.blockedBy.length > 0
        && t.blockedBy.every((dep) => statusByNum.get(normalizeTicketId(dep)) === 'done'))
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
  try {
    return hashCodemapFiles(root, relPaths, MAX_SESSION_HASH_BYTES);
  } catch {
    return null;
  }
}

const ROOT_MANIFESTS = [
  'package.json', 'pubspec.yaml', 'go.mod', 'go.work', 'Cargo.toml',
  'pyproject.toml', 'requirements.txt', 'Gemfile', 'composer.json',
  'pom.xml', 'build.gradle', 'build.gradle.kts', 'Package.swift', 'mix.exs',
];

function hasProjectManifest(root) {
  if (ROOT_MANIFESTS.some((name) => fs.existsSync(path.join(root, name)))) return true;
  try {
    return fs.readdirSync(root, { withFileTypes: true }).some((entry) =>
      /\.(?:csproj|sln)$/i.test(entry.name) || (entry.isFile() && /\.slnx$/i.test(entry.name)));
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

function isMatchingHandoff(root, file, maxAgeMs) {
  try {
    const stat = fs.lstatSync(file);
    if (!stat.isFile() || (maxAgeMs && Date.now() - stat.mtimeMs > maxAgeMs)) return false;
    const base = /^-\s+\*\*Git Base\*\*:\s*`([^\r\n`]+)@([a-f0-9]{40}|[a-f0-9]{64})`/im.exec(readHeader(file));
    if (!base) return true;
    const git = (...args) => execFileSync('git', args, {
      cwd: root, timeout: 500, killSignal: 'SIGKILL', maxBuffer: 4096,
      encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
    if (git('rev-parse', '--verify', 'HEAD') !== base[2].toLowerCase()) return false;
    const ref = git('rev-parse', '--symbolic-full-name', 'HEAD');
    const branch = ref === 'HEAD' ? 'HEAD' : ref.replace(/^refs\/heads\//, '');
    return base[1] === branch || base[1] === ref;
  } catch {
    return false;
  }
}

function buildSessionStart(event) {
  const safeEvent = event && typeof event === 'object' ? event : {};
  const steps = [];
  const emit = (message) => steps.push({ systemMessage: { systemMessage: `[AAC SessionStart] ${message}` } });
  const rawDays = Number(process.env.AAC_SCRATCH_HANDOFF_MAX_AGE_DAYS);
  const maxAgeMs = (Number.isFinite(rawDays) && rawDays >= 0 ? rawDays : 14) * 86400000;
  const isSubagent = Boolean(safeEvent.rootConversationId && safeEvent.conversationId && safeEvent.rootConversationId !== safeEvent.conversationId);

  if (!isSubagent) {
    const mounted = mountedRoots(safeEvent);
    const cwd = safeEvent.cwd === undefined ? process.cwd() : safeEvent.cwd;
    const declaredMounts = Array.isArray(safeEvent.workspacePaths) && safeEvent.workspacePaths.length > 0;
    const roots = [...new Set(declaredMounts ? mounted : typeof cwd === 'string' && path.isAbsolute(cwd) ? [cwd] : [])];
    const notes = [];

    for (const [index, root] of roots.entries()) {
      const exists = (rel) => fs.existsSync(path.join(root, rel));
      const located = (preferred, legacy) => [preferred, legacy].find(exists);
      const scratch = '.scratch/handoff.md';
      const stateLine = reciteState(root);
      const board = located('.agents/memory/sprint/SPRINT.md', 'docs/sprint/SPRINT.md');
      const handoff = located('.agents/memory/sprint/HANDOFF.md', 'docs/sprint/HANDOFF.md');
      const boardDone = board && /Board Status\*\*:\s*`?DONE\b/i.test(readHeader(path.join(root, board)));
      const handoffDone = handoff && !board && /Next action\*\*:\s*Complete\b/i.test(readHeader(path.join(root, handoff)));
      const done = boardDone || handoffDone;
      const pointers = [!stateLine && isMatchingHandoff(root, path.join(root, scratch), maxAgeMs) && scratch, !done && !stateLine && (handoff || board)].filter(Boolean);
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

module.exports = { buildSessionStart, checkIndexDrift, computeManifestHash };
if (require.main === module) void require('./run-hook.cjs')('session');
