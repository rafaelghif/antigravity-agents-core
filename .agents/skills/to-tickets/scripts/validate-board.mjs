#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import readBounded from '../../../bounded-file.cjs';

const args = process.argv.slice(2);
const emitNext = args.includes('--next');
const emitResume = args.includes('--resume');
const specArgs = args.filter((a) => a.startsWith('--spec='));
const positional = args.filter((a) => !a.startsWith('-'));

if (args.includes('--help') || args.includes('-h') || positional.length === 0) {
  console.log(`validate-board.mjs - Validates Sprint Board (SPRINT.md) and ticket files.

Usage:
  node .agents/skills/to-tickets/scripts/validate-board.mjs <sprint-board-path> [--next | --resume | --spec=<ready-spec-path>]

Options:
  --next    Validate DAG and emit the deterministically sorted queue as JSON
  --resume  Validate DAG and emit counts and up to three next candidates as JSON
  --spec    Verify explicit board traceability against a ready spec and its tickets

Checks:
  - Ticket files referenced in SPRINT.md exist
  - No circular Blocked By dependencies
  - Tickets cannot be placed in an earlier Wave than a blocker
  - Ticket Wave/Status agree with the board row when both are declared
  - Tickets marked 'ready', 'in-progress', or 'in-review' have all Blocked By tickets in 'done'
  - Every ticket includes Reusable Codebase Assets, Source Requirements, Source Decisions, and Verification Command
  - Tickets marked 'ready' or 'in-progress' declare Exact File Touchpoints and Do-Not-Invent guards
  - No OPEN/TBD/TODO markers on tickets marked ready`);
  process.exit(args.includes('--help') || args.includes('-h') ? 0 : 1);
}

if (Number(emitResume) + Number(emitNext) + specArgs.length > 1 || positional.length !== 1
    || args.some((arg) => arg.startsWith('-') && !['--next', '--resume'].includes(arg) && !arg.startsWith('--spec='))) {
  console.error('FAIL: Use one board path and at most one of --next, --resume, or --spec=<ready-spec-path>.');
  process.exit(1);
}

function parseWaveOrder(raw) {
  if (!raw) return Number.POSITIVE_INFINITY;
  const cleaned = String(raw).replace(/[*`]/g, '').trim();
  const match = /\b(\d+)\b/.exec(cleaned);
  return match ? Number(match[1]) : Number.POSITIVE_INFINITY;
}

function normalizeWave(raw) {
  if (!raw) return undefined;
  const cleaned = String(raw).replace(/[*`]/g, '').trim();
  return cleaned || undefined;
}

const boardPath = path.resolve(positional[0]);
let boardDir, board;
try {
  boardDir = fs.realpathSync(path.dirname(boardPath));
  board = readBounded(fs.realpathSync(boardPath), 1024 * 1024).toString('utf8');
} catch {
  console.error('FAIL: Board must be a readable Markdown file of at most 1 MiB.');
  process.exit(1);
}
const errors = [];

const ticketLink = /\[`#(\d+)`\]\(([^)]+)\)/g;
const cells = (line) => line.trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map((cell) => cell.trim());
const lines = board.split(/\r?\n/);
const ticketRefs = [];
let hasExecutionTable = false;
let currentSectionWave;
for (let i = 0; i < lines.length; i++) {
  const headingWave = /^#{2,4}\s+(Wave\s+\d+[^#\r\n]*)/i.exec(lines[i].trim());
  if (headingWave) currentSectionWave = normalizeWave(headingWave[1].replace(/\s*[—–-].*$/, ''));
  if (!lines[i].trim().startsWith('|') || !/^\s*\|[\s:|\-]+$/.test(lines[i + 1] || '')) continue;
  const header = cells(lines[i]);
  const ticketColumn = header.indexOf('Ticket');
  const statusColumn = header.indexOf('Status');
  const waveColumn = header.findIndex((h) => /^wave$/i.test(h));
  if (ticketColumn === -1 || statusColumn === -1) continue;
  hasExecutionTable = true;
  for (i += 2; lines[i]?.trim().startsWith('|'); i++) {
    const row = cells(lines[i]);
    const links = [...(row[ticketColumn] || '').matchAll(ticketLink)];
    if (links.length !== 1) {
      errors.push(`Ticket table line ${i + 1} must link exactly one ticket.`);
      continue;
    }
    const [, id, rel] = links[0];
    const status = row[statusColumn]?.replace(/^`|`$/g, '').toLowerCase() || '';
    const boardWave = waveColumn !== -1 ? normalizeWave(row[waveColumn]) : currentSectionWave;
    ticketRefs.push({ id, rel, boardStatus: status, boardWave });
  }
}
if (!hasExecutionTable) {
  for (const [, id, rel] of board.matchAll(ticketLink)) ticketRefs.push({ id, rel });
}
if (!ticketRefs.length) {
  errors.push('No ticket links found in SPRINT.md.');
}
if (ticketRefs.length > 4096) {
  console.error('FAIL: Board exceeds 4096 ticket references.');
  process.exit(1);
}

const edges = new Map();
const ticketFiles = new Map();
const ticketSources = new Map();
const seenPaths = new Set();
const ticketStatuses = new Map();
const ticketMeta = new Map();
const allowedStatuses = new Set(['blocked', 'ready', 'in-progress', 'in-review', 'done']);
const actionableStatuses = new Set(['ready', 'in-progress', 'in-review']);
const statusWithProof = new Set([...actionableStatuses, 'done']);
const sourcePattern = /\b(?:REQ|NFR|SEC|INV|ERR)-\d+\b/g;
const unquote = (value) => value.trim().replace(/^`|`$/g, '');
let remaining = 16 * 1024 * 1024;

for (const { id, rel, boardStatus, boardWave } of ticketRefs) {
  let tPath;
  let tText;
  try {
    if (path.isAbsolute(rel) || /[\\:\p{Cc}]/u.test(rel)) throw new Error('Invalid ticket link');
    tPath = fs.realpathSync(path.resolve(boardDir, rel));
    const location = path.relative(boardDir, tPath);
    const info = fs.statSync(tPath);
    if (path.isAbsolute(location) || location.startsWith(`..${path.sep}`) || !/\.md$/i.test(location)
        || !info.isFile() || info.size > Math.min(remaining, 128 * 1024)) throw new Error('Unsupported ticket');
    if (!ticketFiles.has(id) && !seenPaths.has(tPath)) {
      const contents = readBounded(tPath, Math.min(remaining, 128 * 1024));
      tText = contents.toString('utf8');
      remaining -= contents.length;
    }
  } catch {
    errors.push(`Ticket #${id} must reference readable Markdown inside the board directory within the input budget.`);
    continue;
  }
  if (ticketFiles.has(id)) {
    if (hasExecutionTable || ticketFiles.get(id) !== tPath) {
      errors.push(`Duplicate ticket #${id} in SPRINT.md.`);
    }
    continue;
  }
  if (seenPaths.has(tPath)) {
    errors.push(`Multiple ticket IDs reference the same file (including #${id}).`);
    continue;
  }
  seenPaths.add(tPath);
  ticketFiles.set(id, tPath);
  const titleId = /^# Ticket #(\d+)\b/m.exec(tText)?.[1];
  if (titleId && titleId !== id) errors.push(`Ticket #${id} links to a file declaring #${titleId}.`);
  const statusMatch = tText.match(/\*\*Status\*\*:\s*`?([a-z-]+)`?/i);
  const status = statusMatch ? statusMatch[1].toLowerCase() : 'unknown';
  ticketStatuses.set(id, status);
  if (!allowedStatuses.has(status)) errors.push(`Ticket #${id} is missing a valid Status.`);
  if (boardStatus !== undefined && boardStatus !== status) {
    errors.push(`Ticket #${id} status '${status}' disagrees with its board row '${boardStatus}'.`);
  }

  const waveMatch = tText.match(/\*\*Wave\*\*:\s*`?([^`\n|]+)`?/i);
  const ticketWave = waveMatch ? normalizeWave(waveMatch[1]) : undefined;
  if (boardWave && ticketWave && parseWaveOrder(boardWave) !== parseWaveOrder(ticketWave)) {
    errors.push(`Ticket #${id} wave '${ticketWave}' disagrees with its board row '${boardWave}'.`);
  }
  const effectiveWave = boardWave ?? ticketWave;
  const riskMatch = tText.match(/\*\*Risk(?:\s+Tier)?\*\*:\s*`?([^`\n|]+)`?/i);
  const verifyMatch = tText.match(/\*\*Verification Command\*\*:\s*`([^`]+)`/i);
  ticketMeta.set(id, {
    id: `#${id}`,
    file: path.relative(process.cwd(), tPath).replace(/\\/g, '/'),
    ...(effectiveWave ? { wave: effectiveWave } : {}),
    risk: riskMatch ? riskMatch[1].trim() : undefined,
    verify: verifyMatch ? verifyMatch[1].trim() : undefined,
  });

  const blockedMatch = tText.match(/\*\*Blocked by\*\*:[ \t]*([^|\r\n]+)/i);
  const blockers = blockedMatch?.[1].replaceAll('`', '').trim() ?? '';
  const entries = /^none$/i.test(blockers) ? [] : blockers.split(/,\s*(?=#)/);
  const deps = entries.map((entry) => /^#(\d+)(?:\s*:\s*\S[^#]*|\s*)$/.exec(entry)?.[1]);
  if (deps.includes(undefined) || new Set(deps).size !== deps.length) {
    errors.push(`Ticket #${id} needs a valid Blocked by field (None or unique comma-separated ticket IDs).`);
  }
  edges.set(id, deps.filter(Boolean));

  if (specArgs.length) {
    const sources = [...tText.matchAll(/\*\*(?:Source Requirements|Traceability)\*\*:[ \t]*([^|\r\n]+)/gi)];
    ticketSources.set(id, new Set(sources.flatMap(([, value]) => value.match(sourcePattern) ?? [])));
    if (!verifyMatch?.[1].trim() || /<[^>]+>|\b(?:TBD|TODO|pending)\b/i.test(verifyMatch[1])) {
      errors.push(`Ticket #${id} needs an exact Verification Command.`);
    }
  }
  for (const field of ['Source Requirements', 'Source Decisions', 'Reusable Codebase Assets', 'Verification Command']) {
    if (!tText.includes(field)) errors.push(`Ticket #${id} is missing '${field}'.`);
  }
  if (actionableStatuses.has(status)) {
    for (const guardField of ['Exact File Touchpoints', 'Do-Not-Invent']) {
      if (!tText.includes(guardField)) {
        errors.push(`Ticket #${id} ('${status}') must declare '${guardField}' to prevent LLM assumptions.`);
      }
    }
  }
  if (status === 'ready' && /\b(?:TBD|TODO|OPEN)\b/.test(tText)) {
    errors.push(`Ticket #${id} is marked 'ready' but still contains TBD/TODO/OPEN.`);
  }
}

// Topological walk + wave monotonicity validation (blocks backward wave dependencies).
const dependents = new Map();
const remainingDeps = new Map();
for (const [id, deps] of edges) {
  remainingDeps.set(id, deps.length);
  const st = ticketStatuses.get(id);
  const myWaveOrder = parseWaveOrder(ticketMeta.get(id)?.wave);
  for (const dep of deps) {
    const depStatus = ticketStatuses.get(dep);
    if (!depStatus) {
      errors.push(`Ticket #${id} blocked by unknown ticket #${dep}.`);
      continue;
    }
    const depWaveOrder = parseWaveOrder(ticketMeta.get(dep)?.wave);
    if (Number.isFinite(myWaveOrder) && Number.isFinite(depWaveOrder) && myWaveOrder < depWaveOrder) {
      errors.push(`Ticket #${id} (${ticketMeta.get(id).wave}) cannot depend on later-wave ticket #${dep} (${ticketMeta.get(dep).wave}).`);
    }
    if (statusWithProof.has(st) && depStatus !== 'done') {
      errors.push(`Ticket #${id} is '${st}' while blocker #${dep} is '${depStatus}' (must be 'done').`);
    }
    if (!dependents.has(dep)) dependents.set(dep, []);
    dependents.get(dep).push(id);
  }
}
const compareTickets = (a, b) => {
  const waveDiff = parseWaveOrder(ticketMeta.get(a)?.wave) - parseWaveOrder(ticketMeta.get(b)?.wave);
  if (waveDiff !== 0) return waveDiff;
  return Number(a) - Number(b);
};
const queue = [...remainingDeps].filter(([, count]) => count === 0).map(([id]) => id).sort(compareTickets);
const topoOrder = new Map();
while (queue.length) {
  const current = queue.shift();
  topoOrder.set(current, topoOrder.size);
  for (const id of dependents.get(current) ?? []) {
    const remaining = remainingDeps.get(id) - 1;
    remainingDeps.set(id, remaining);
    if (remaining === 0) {
      queue.push(id);
      queue.sort(compareTickets);
    }
  }
}
if (topoOrder.size !== edges.size && errors.length === 0) errors.push('Cycle detected in Blocked by graph.');

if (specArgs.length && errors.length === 0) {
  let declared;
  try {
    const validator = fileURLToPath(new URL('../../to-spec/scripts/validate-spec.mjs', import.meta.url));
    const idOutput = execFileSync(process.execPath, [validator, specArgs[0].slice('--spec='.length), '--ids'], {
      encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], timeout: 3000, maxBuffer: 1024 * 1024,
    });
    declared = new Set(JSON.parse(idOutput));
  } catch {
    errors.push('Spec is unavailable or fails readiness checks. Run validate-spec.mjs for details.');
  }
  if (declared) {
    const ledger = new Map();
    const ledgerStart = lines.findIndex((line) => /^## (?:\d+\. )?Traceability Matrix\s*$/i.test(line));
    for (let i = ledgerStart + 1; ledgerStart >= 0 && i < lines.length && !/^## /.test(lines[i]); i++) {
      if (!lines[i].trimStart().startsWith('|')) continue;
      const [rawId, , owners, seam, test] = cells(lines[i]);
      const id = unquote(rawId);
      if (!/^(?:REQ|NFR|SEC|INV|ERR)-\d+$/.test(id)) continue;
      const tickets = new Set([...(owners ?? '').matchAll(/#(\d+)/g)].map((match) => match[1]));
      if (!declared.has(id) || ledger.has(id) || !tickets.size
          || [seam, test].some((cell) => !cell || /^\s*(?:`?N\/A`?|[-—])\s*$/i.test(cell) || /<[^>]+>|\b(?:TBD|TODO|pending)\b/i.test(cell))) {
        errors.push(`Invalid or duplicate board traceability row for ${id}.`);
        continue;
      }
      ledger.set(id, tickets);
      for (const ticket of tickets) {
        if (!ticketSources.get(ticket)?.has(id)) errors.push(`Board maps ${id} to #${ticket}, but that ticket does not declare it.`);
      }
    }
    for (const id of declared) {
      if (!ledger.has(id)) errors.push(`Missing board traceability row for ${id}.`);
    }
    for (const [ticket, sources] of ticketSources) {
      for (const id of sources) {
        if (!ledger.get(id)?.has(ticket)) errors.push(`Ticket #${ticket} declares ${id}, but the board does not map it back.`);
      }
    }
  }
}

if (/Board Status\*\*:\s*`?DONE\b/i.test(board) && [...ticketStatuses.values()].some((status) => status !== 'done')) {
  errors.push('Board Status is DONE while tickets remain unfinished.');
}

if (errors.length) {
  console.error(`FAIL (${errors.length} issue(s)) in ${boardPath}:`);
  const shown = emitResume ? errors.slice(0, 8) : errors;
  for (const error of shown) console.error(`- ${error}`);
  if (shown.length < errors.length) console.error('Run without --resume for the full diagnostics.');
  process.exit(1);
}

if (emitNext || emitResume) {
  const orderedIds = [...ticketStatuses.keys()].sort((a, b) => {
    const waveDiff = parseWaveOrder(ticketMeta.get(a)?.wave) - parseWaveOrder(ticketMeta.get(b)?.wave);
    if (waveDiff !== 0) return waveDiff;
    const topoDiff = (topoOrder.get(a) ?? Number.MAX_SAFE_INTEGER) - (topoOrder.get(b) ?? Number.MAX_SAFE_INTEGER);
    if (topoDiff !== 0) return topoDiff;
    return Number(a) - Number(b);
  });

  const inProgress = [];
  const ready = [];
  const blocked = [];
  const waveCounts = new Map();
  let hasAnyWave = false;
  let doneCount = 0;

  for (const id of orderedIds) {
    const st = ticketStatuses.get(id);
    const meta = ticketMeta.get(id);
    if (meta.wave) {
      hasAnyWave = true;
      const entry = waveCounts.get(meta.wave) ?? { wave: meta.wave, order: parseWaveOrder(meta.wave), done: 0, inProgress: 0, ready: 0, blocked: 0, total: 0 };
      entry.total++;
      if (st === 'done') entry.done++;
      else if (st === 'in-progress' || st === 'in-review') entry.inProgress++;
      else if (st === 'ready') entry.ready++;
      else if (st === 'blocked') entry.blocked++;
      waveCounts.set(meta.wave, entry);
    }

    if (st === 'done') doneCount++;
    else if (st === 'in-progress' || st === 'in-review') inProgress.push({ ...meta, status: st });
    else if (st === 'ready') ready.push(meta);
    else if (st === 'blocked') {
      const waitingOn = (edges.get(id) || [])
        .filter((d) => ticketStatuses.get(d) !== 'done')
        .sort((a, b) => Number(a) - Number(b))
        .map((d) => `#${d}`);
      blocked.push({ id: `#${id}`, ...(meta.wave ? { wave: meta.wave } : {}), waitingOn });
    }
  }
  const boardStatus = doneCount === ticketStatuses.size ? 'DONE' : (inProgress.length ? 'IN_PROGRESS' : (ready.length ? 'READY' : 'BLOCKED'));
  if (emitResume) {
    // Show work closest to completion first, then unblocked work sorted by wave -> dependencies -> numeric ID.
    const review = inProgress.filter(({ status }) => status === 'in-review');
    const active = inProgress.filter(({ status }) => status === 'in-progress');
    const candidates = [...review, ...active, ...ready.map((ticket) => ({ ...ticket, status: 'ready' }))]
      .slice(0, 3)
      .map(({ id, file, status, wave }) => ({ id, file, status, ...(wave ? { wave } : {}) }));
    if (candidates.length === 0) {
      for (const { id, waitingOn, wave } of blocked.slice(0, 3)) {
        candidates.push({ id, status: 'blocked', ...(wave ? { wave } : {}), waitingOn: waitingOn.slice(0, 3), blockerCount: waitingOn.length });
      }
    }
    console.log(JSON.stringify({
      boardStatus,
      done: doneCount,
      total: ticketStatuses.size,
      inProgress: inProgress.length,
      ready: ready.length,
      blocked: blocked.length,
      candidates,
    }));
    process.exit(0);
  }
  const waves = hasAnyWave
    ? [...waveCounts.values()].sort((a, b) => a.order - b.order).map(({ order, ...rest }) => rest)
    : undefined;
  console.log(JSON.stringify({
    boardStatus,
    done: doneCount,
    total: ticketStatuses.size,
    ...(waves ? { waves } : {}),
    inProgress,
    ready,
    blocked,
  }));
  process.exit(0);
}

console.log(`PASS: ${path.basename(boardPath)} (${ticketFiles.size} tickets) validated with acyclic DAG.`);
