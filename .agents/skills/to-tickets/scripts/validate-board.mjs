#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
const emitNext = args.includes('--next');
const emitResume = args.includes('--resume');
const positional = args.filter((a) => !a.startsWith('-'));

if (args.includes('--help') || args.includes('-h') || positional.length === 0) {
  console.log(`validate-board.mjs - Validates Sprint Board (SPRINT.md) and ticket files.

Usage:
  node .agents/skills/to-tickets/scripts/validate-board.mjs <sprint-board-path> [--next | --resume]

Options:
  --next    Validate DAG and emit the full queue as JSON
  --resume  Validate DAG and emit counts and up to three next candidates as JSON

Checks:
  - Ticket files referenced in SPRINT.md exist
  - No circular Blocked By dependencies
  - Tickets marked 'ready', 'in-progress', or 'in-review' have all Blocked By tickets in 'done'
  - Every ticket includes Reusable Codebase Assets, Source Requirements, Source Decisions, and Verification Command
  - Tickets marked 'ready' or 'in-progress' declare Exact File Touchpoints and Do-Not-Invent guards
  - No OPEN/TBD/TODO markers on tickets marked ready`);
  process.exit(args.includes('--help') || args.includes('-h') ? 0 : 1);
}

if (emitResume && emitNext) {
  console.error('FAIL: Use either --next or --resume.');
  process.exit(1);
}

const boardPath = path.resolve(positional[0]);
if (!fs.existsSync(boardPath)) {
  console.error(`FAIL: Board not found at ${boardPath}`);
  process.exit(1);
}

const boardDir = path.dirname(boardPath);
const board = fs.readFileSync(boardPath, 'utf8');
const errors = [];

const ticketLink = /\[`#(\d+)`\]\(([^)]+)\)/g;
const cells = (line) => line.trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map((cell) => cell.trim());
const lines = board.split(/\r?\n/);
const ticketRefs = [];
let hasExecutionTable = false;
for (let i = 0; i < lines.length; i++) {
  if (!lines[i].trim().startsWith('|') || !/^\s*\|[\s:|\-]+$/.test(lines[i + 1] || '')) continue;
  const header = cells(lines[i]);
  const ticketColumn = header.indexOf('Ticket');
  const statusColumn = header.indexOf('Status');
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
    ticketRefs.push({ id, rel, boardStatus: status });
  }
}
if (!hasExecutionTable) {
  for (const [, id, rel] of board.matchAll(ticketLink)) ticketRefs.push({ id, rel });
}
if (!ticketRefs.length) {
  errors.push('No ticket links found in SPRINT.md.');
}

const edges = new Map();
const ticketFiles = new Map();
const ticketRelPaths = new Map();
const ticketStatuses = new Map();
const ticketMeta = new Map();
const allowedStatuses = new Set(['blocked', 'ready', 'in-progress', 'in-review', 'done']);
const actionableStatuses = new Set(['ready', 'in-progress', 'in-review']);

for (const { id, rel, boardStatus } of ticketRefs) {
  const tPath = path.resolve(boardDir, rel);
  if (ticketFiles.has(id)) {
    if (hasExecutionTable || ticketFiles.get(id) !== tPath) {
      errors.push(`Duplicate ticket #${id} in SPRINT.md.`);
    }
    continue;
  }
  ticketFiles.set(id, tPath);
  ticketRelPaths.set(id, path.relative(process.cwd(), tPath).replace(/\\/g, '/'));
  if (!fs.existsSync(tPath)) {
    errors.push(`Ticket #${id} references missing file: ${rel}`);
    continue;
  }
  const tText = fs.readFileSync(tPath, 'utf8');
  const statusMatch = tText.match(/\*\*Status\*\*:\s*`?([a-z-]+)`?/i);
  const status = statusMatch ? statusMatch[1].toLowerCase() : 'unknown';
  ticketStatuses.set(id, status);
  if (!allowedStatuses.has(status)) errors.push(`Ticket #${id} is missing a valid Status.`);
  if (boardStatus !== undefined && boardStatus !== status) {
    errors.push(`Ticket #${id} status '${status}' disagrees with its board row '${boardStatus}'.`);
  }

  const waveMatch = tText.match(/\*\*Wave\*\*:\s*`?([^`\n|]+)`?/i);
  const riskMatch = tText.match(/\*\*Risk(?:\s+Tier)?\*\*:\s*`?([^`\n|]+)`?/i);
  const verifyMatch = tText.match(/\*\*Verification Command\*\*:\s*`([^`]+)`/i);
  ticketMeta.set(id, {
    id: `#${id}`,
    file: ticketRelPaths.get(id),
    wave: waveMatch ? waveMatch[1].trim() : undefined,
    risk: riskMatch ? riskMatch[1].trim() : undefined,
    verify: verifyMatch ? verifyMatch[1].trim() : undefined,
  });

  const blockedMatch = tText.match(/\*\*Blocked by\*\*:\s*([^|\n]+)/i);
  const deps = blockedMatch && !/None/i.test(blockedMatch[1])
    ? [...blockedMatch[1].matchAll(/#(\d+)/g)].map((m) => m[1])
    : [];
  edges.set(id, deps);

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

// Detect cycles and actionable tickets with unfinished blockers.
const state = new Map(); // 0=unvisited, 1=visiting, 2=done
function hasCycle(node) {
  const s = state.get(node) || 0;
  if (s === 1) return true;
  if (s === 2) return false;
  state.set(node, 1);
  for (const dep of edges.get(node) || []) {
    if (!ticketFiles.has(dep)) errors.push(`Ticket #${node} blocked by unknown ticket #${dep}.`);
    else if (hasCycle(dep)) return true;
  }
  state.set(node, 2);
  return false;
}

for (const id of edges.keys()) {
  if (hasCycle(id)) {
    errors.push(`Cycle detected in Blocked by graph involving ticket #${id}.`);
    break;
  }
  const st = ticketStatuses.get(id);
  if (actionableStatuses.has(st)) {
    for (const dep of edges.get(id) || []) {
      const depStatus = ticketStatuses.get(dep);
      if (depStatus && depStatus !== 'done') {
        errors.push(`Ticket #${id} is '${st}' while blocker #${dep} is '${depStatus}' (must be 'done').`);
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
  const inProgress = [];
  const ready = [];
  const blocked = [];
  let doneCount = 0;
  for (const [id, st] of ticketStatuses.entries()) {
    if (st === 'done') doneCount++;
    else if (st === 'in-progress' || st === 'in-review') inProgress.push({ ...ticketMeta.get(id), status: st });
    else if (st === 'ready') ready.push(ticketMeta.get(id));
    else if (st === 'blocked') {
      const waitingOn = (edges.get(id) || []).filter((d) => ticketStatuses.get(d) !== 'done').map((d) => `#${d}`);
      blocked.push({ id: `#${id}`, waitingOn });
    }
  }
  const boardStatus = doneCount === ticketStatuses.size ? 'DONE' : (inProgress.length ? 'IN_PROGRESS' : (ready.length ? 'READY' : 'BLOCKED'));
  if (emitResume) {
    // Show work closest to completion first, then new work in board order.
    const review = inProgress.filter(({ status }) => status === 'in-review');
    const active = inProgress.filter(({ status }) => status === 'in-progress');
    const candidates = [...review, ...active, ...ready.map((ticket) => ({ ...ticket, status: 'ready' }))]
      .slice(0, 3)
      .map(({ id, file, status }) => ({ id, file, status }));
    if (candidates.length === 0) {
      for (const { id, waitingOn } of blocked.slice(0, 3)) {
        candidates.push({ id, status: 'blocked', waitingOn: waitingOn.slice(0, 3), blockerCount: waitingOn.length });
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
  console.log(JSON.stringify({ boardStatus, done: doneCount, total: ticketStatuses.size, inProgress, ready, blocked }));
  process.exit(0);
}

console.log(`PASS: ${path.basename(boardPath)} (${ticketFiles.size} tickets) validated with acyclic DAG.`);
