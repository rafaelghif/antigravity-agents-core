#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import readBounded from '../../../bounded-file.cjs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
let harnessConfig = null;
try {
  harnessConfig = require('../../../harness-config.cjs');
} catch {
  // Standalone fixture fallback when harness-config.cjs is not adjacent.
}

const args = process.argv.slice(2);
const emitNext = args.includes('--next');
const emitResume = args.includes('--resume');
const syncBoard = args.includes('--sync');
const checkLocks = args.includes('--check-locks');
const checkScope = args.includes('--check-scope');
const strictFlag = args.includes('--strict');
const baseArgs = args.filter((a) => a.startsWith('--base='));
const briefArgs = args.filter((a) => a.startsWith('--brief='));
const specArgs = args.filter((a) => a.startsWith('--spec='));
const positional = args.filter((a) => !a.startsWith('-'));

if (args.includes('--help') || args.includes('-h') || positional.length === 0) {
  console.log(`validate-board.mjs - Validates Sprint Board (STATE.json or SPRINT.md) and ticket files.

Usage:
  node .agents/skills/to-tickets/scripts/validate-board.mjs <STATE.json|SPRINT.md> [--sync] [--next | --resume | --brief=#<ID> | --spec=<ready-spec-path> | --check-scope [--base=<ref>] [--strict]] [--check-locks]

Options:
  --sync         Unblock eligible 'blocked' tickets (all blockers 'done', no externalBlocker), recompute boardStatus, and sync STATE.json + SPRINT.md + ticket status lines
  --next         Validate DAG and emit the deterministically sorted queue as JSON (including unblocks[])
  --resume       Validate DAG and emit counts and up to three next candidates as JSON
  --brief        Emit compact anti-drift execution brief for one ticket (includes locked decisions, EARS acceptance, upstream contracts, v2 refs, initCommand & unblocks[])
  --check-scope  Compare changed files against active ticket(s) touchpoints[] (warn exit 0, strict exit 1)
  --base=<ref>   Optional git base ref for --check-scope (also checks <ref>...HEAD)
  --strict       Force strict exit 1 for --check-scope regardless of harness.json enforcement.scopeDrift
  --check-locks  Verify locked decisions and EARS acceptance criteria in STATE.json match Git HEAD (blocks silent softening/deletion)
  --spec         Verify explicit board traceability against a ready spec and its tickets

Checks:
  - Ticket files referenced in SPRINT.md exist
  - No circular Blocked By dependencies
  - Tickets cannot be placed in an earlier Wave than a blocker
  - Ticket Wave/Status agree with the board row and sibling STATE.json when declared
  - Tickets marked 'ready', 'in-progress', 'in-review', or 'done' have all Blocked By tickets in 'done'
  - Tickets marked 'blocked' with non-empty Blocked By cannot stay 'blocked' once all blockers are 'done' (unless externalBlocker is set)
  - Every ticket includes Reusable Codebase Assets, Source Requirements, Source Decisions, and Verification Command
  - Tickets marked 'ready' or 'in-progress' declare Exact File Touchpoints and Do-Not-Invent guards
  - No OPEN/TBD/TODO markers on tickets marked ready`);
  process.exit(args.includes('--help') || args.includes('-h') ? 0 : 1);
}

if (Number(emitResume) + Number(emitNext) + Number(checkScope) + briefArgs.length + specArgs.length > 1 || positional.length !== 1
    || baseArgs.length > 1
    || (!checkScope && (baseArgs.length > 0 || strictFlag))
    || args.some((arg) => arg.startsWith('-') && !['--next', '--resume', '--sync', '--check-locks', '--check-scope', '--strict'].includes(arg) && !arg.startsWith('--spec=') && !arg.startsWith('--brief=') && !arg.startsWith('--base='))) {
  console.error('FAIL: Use one board path and at most one of --next, --resume, --brief=#<ID>, --spec=<ready-spec-path>, or --check-scope [--base=<ref>] [--strict] (plus optional --sync / --check-locks).');
  process.exit(1);
}

function hasExternalBlocker(raw) {
  const s = String(raw ?? '').replace(/`/g, '').trim();
  return Boolean(s) && !/^(?:none|null|n\/a|-)$/i.test(s);
}

function writeAtomic(filePath, content) {
  const tmp = `${filePath}.${process.pid}.${crypto.randomBytes(6).toString('hex')}.tmp`;
  const fd = fs.openSync(tmp, 'wx', 0o600);
  try {
    try {
      fs.writeFileSync(fd, content, 'utf8');
    } finally {
      fs.closeSync(fd);
    }
    fs.renameSync(tmp, filePath);
  } finally {
    fs.rmSync(tmp, { force: true });
  }
}

function updateTicketStatusInMarkdown(ticketPath, status) {
  const raw = readBounded(ticketPath, 128 * 1024).toString('utf8');
  const next = raw.replace(/^(\s*-\s*\*\*Status\*\*:\s*)`?[a-z-]+`?/im, `$1\`${status}\``);
  if (next !== raw) {
    writeAtomic(ticketPath, next);
    return true;
  }
  return false;
}

function stripMdCell(raw) {
  return String(raw || '').replace(/[*`]/g, '').trim().toLowerCase();
}

function updateSprintBoardMarkdown(boardPath, statusByNum, boardStatus) {
  const raw = readBounded(boardPath, 1024 * 1024).toString('utf8');
  const eol = raw.includes('\r\n') ? '\r\n' : '\n';
  const lines = raw.split(/\r?\n/);
  let inTrace = false;
  let statusCol = -1;
  let ticketCol = -1;
  for (let i = 0; i < lines.length; i++) {
    if (/^##\s+(?:\d+\.\s+)?Traceability\b/i.test(lines[i])) { inTrace = true; break; }
    if (!inTrace && /^(\s*-\s*\*\*Board Status\*\*:\s*)`?[A-Z_]+`?/i.test(lines[i])) {
      lines[i] = lines[i].replace(/^(\s*-\s*\*\*Board Status\*\*:\s*)`?[A-Z_]+`?/i, `$1\`${boardStatus}\``);
      continue;
    }
    if (!lines[i].trimStart().startsWith('|')) continue;
    if (/^\s*\|[\s:|\-]+\|$/.test(lines[i + 1] || '')) {
      const hdr = lines[i].trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map(stripMdCell);
      ticketCol = hdr.indexOf('ticket');
      statusCol = hdr.indexOf('status');
      continue;
    }
    if (ticketCol === -1 || statusCol === -1) continue;
    const cols = lines[i].trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/);
    const idMatch = /#(\d+)/.exec(cols[ticketCol] || '');
    if (!idMatch) continue;
    const num = String(Number(idMatch[1]));
    const targetStatus = statusByNum.get(num);
    if (!targetStatus) continue;
    cols[statusCol] = ` \`${targetStatus}\` `;
    lines[i] = `|${cols.join('|')}|`;
  }
  const updated = lines.join(eol);
  if (updated !== raw) {
    writeAtomic(boardPath, updated);
    return true;
  }
  return false;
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

const inputPath = path.resolve(positional[0]);
const siblingStatePath = path.join(path.dirname(inputPath), 'STATE.json');
const isJsonInput = /\.json$/i.test(inputPath);
const stateModePath = isJsonInput ? inputPath : (fs.existsSync(siblingStatePath) ? siblingStatePath : null);

function validateAndHandleStateJson(stateFilePath) {
  let state;
  try {
    state = JSON.parse(readBounded(fs.realpathSync(stateFilePath), 1024 * 1024).toString('utf8'));
  } catch {
    console.error('FAIL: STATE.json must be valid readable JSON of at most 1 MiB.');
    process.exit(1);
  }
  const stErrors = [];
  const stWarnings = [];
  const allowedStatuses = new Set(['blocked', 'ready', 'in-progress', 'in-review', 'done']);
  const allowedVerdicts = new Set(['PASS', 'APPROVE', 'APPROVE WITH NITS']);
  const allowedTicketTypes = new Set(['feature', 'bug', 'spike', 'migration', 'refactor', 'chore']);
  const allowedSliceTypes = new Set(['vertical', 'enabler']);
  const isPlaceholder = (v) => !String(v || '').trim() || /^(?:pending|tbd|todo|none|n\/a|-|looks good)$/i.test(String(v).trim());
  const normId = (raw) => String(raw || '').trim().replace(/^#/, '');
  const normNum = (raw) => {
    const d = normId(raw);
    return /^\d+$/.test(d) ? String(Number(d)) : d;
  };
  const isSafeRef = (r) => typeof r === 'string' && r.trim() && !r.includes('\0') && !/(?:^|[\\/])\.\.(?:[\\/]|$)/.test(r);

  let loadedCfg = null;
  try {
    const dir = fs.realpathSync.native(path.dirname(stateFilePath));
    let repoRoot = dir;
    try {
      repoRoot = execFileSync('git', ['rev-parse', '--show-toplevel'], { cwd: dir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim() || dir;
    } catch {
      repoRoot = dir;
    }
    loadedCfg = harnessConfig ? harnessConfig.loadHarnessConfig(repoRoot) : null;
  } catch (err) {
    stErrors.push(`Invalid harness.json: ${err.message}`);
  }
  const maxTouchpoints = loadedCfg?.ticketScope?.maxTouchpoints ?? 8;

  if (!state || typeof state !== 'object' || Array.isArray(state) || (state.version !== 1 && state.version !== 2)) {
    stErrors.push('STATE.json must be an object with version: 1 or 2.');
  }
  if (state?.initCommand !== undefined && state?.initCommand !== null) {
    const ic = state.initCommand;
    if (harnessConfig) {
      try {
        harnessConfig.validateHarnessConfig({ version: 2, initCommand: ic });
      } catch (err) {
        stErrors.push(`STATE.json initCommand invalid: ${err.message}`);
      }
    } else if (!ic || typeof ic !== 'object' || Array.isArray(ic)
        || !Array.isArray(ic.command) || ic.command.length === 0 || ic.command.length > 16
        || ic.command.some((c) => typeof c !== 'string' || !c.trim() || c.includes('\0'))) {
      stErrors.push('STATE.json initCommand must be { command: string[1..16], timeoutMs?: number } (never a shell string).');
    } else if (ic.timeoutMs !== undefined && (!Number.isInteger(ic.timeoutMs) || ic.timeoutMs < 1000 || ic.timeoutMs > 60000)) {
      stErrors.push('STATE.json initCommand.timeoutMs must be an integer between 1000 and 60000.');
    }
  }
  const decisions = Array.isArray(state?.decisions) ? state.decisions : [];
  const tickets = Array.isArray(state?.tickets) ? state.tickets : [];
  if (!Array.isArray(state?.decisions)) stErrors.push('STATE.json decisions must be an array.');
  if (!Array.isArray(state?.tickets) || tickets.length === 0) stErrors.push('STATE.json tickets must be a non-empty array.');

  const decIds = new Set();
  for (const dec of decisions) {
    if (!dec?.id || !/^DEC-\d+$/.test(dec.id)) stErrors.push(`Invalid decision ID: ${String(dec?.id)}.`);
    else if (decIds.has(dec.id)) stErrors.push(`Duplicate decision ID: ${dec.id}.`);
    decIds.add(dec?.id);
    if (!String(dec?.statement || '').trim()) stErrors.push(`Decision ${dec?.id || '?'} is missing statement.`);
  }

  const byId = new Map();
  const byNum = new Map();
  for (const t of tickets) {
    const id = normId(t?.id);
    if (!/^\d+$/.test(id)) {
      stErrors.push(`Invalid ticket ID: ${String(t?.id)}.`);
      continue;
    }
    const numKey = normNum(id);
    if (byNum.has(numKey)) stErrors.push(`Duplicate ticket ID: #${id} (collides with #${byNum.get(numKey)}).`);
    byNum.set(numKey, id);
    byId.set(id, t);
    const st = String(t?.status || '').toLowerCase();
    if (!allowedStatuses.has(st)) stErrors.push(`Ticket #${id} has invalid status '${st}'.`);
    if (t?.type !== undefined && !allowedTicketTypes.has(String(t.type))) {
      stErrors.push(`Ticket #${id} has invalid type '${String(t.type)}'. Allowed: ${[...allowedTicketTypes].join(', ')}.`);
    }
    if (t?.sliceType !== undefined && !allowedSliceTypes.has(String(t.sliceType))) {
      stErrors.push(`Ticket #${id} has invalid sliceType '${String(t.sliceType)}'. Allowed: ${[...allowedSliceTypes].join(', ')}.`);
    }
    if (t?.contractRefs !== undefined && (!Array.isArray(t.contractRefs) || t.contractRefs.some((r) => !isSafeRef(r)))) {
      stErrors.push(`Ticket #${id} contractRefs must be an array of safe non-empty strings.`);
    }
    if (t?.adrRefs !== undefined && (!Array.isArray(t.adrRefs) || t.adrRefs.some((r) => !isSafeRef(r)))) {
      stErrors.push(`Ticket #${id} adrRefs must be an array of safe non-empty strings.`);
    }
    if (t?.migrationRef !== undefined && t?.migrationRef !== null && !isSafeRef(t.migrationRef)) {
      stErrors.push(`Ticket #${id} migrationRef must be a safe non-empty string or null.`);
    }
    if (Array.isArray(t?.touchpoints) && t.touchpoints.length > maxTouchpoints) {
      stWarnings.push(`WARN: Ticket #${id} declares ${t.touchpoints.length} touchpoints (maxTouchpoints=${maxTouchpoints}). Consider splitting into smaller vertical slices.`);
    }
    if (t?.type === 'feature' && t?.sliceType === 'enabler' && !String(t?.sliceJustification || '').trim()) {
      stWarnings.push(`WARN: Ticket #${id} is type 'feature' with sliceType 'enabler' without sliceJustification.`);
    }
    if (st === 'done') {
      const steps = Array.isArray(t.steps) ? t.steps : [];
      if (steps.some((s) => s?.done !== true)) stErrors.push(`Ticket #${id} is 'done' with unfinished steps.`);
      const acs = Array.isArray(t.acceptance) ? t.acceptance : [];
      if (acs.length === 0) stErrors.push(`Ticket #${id} is 'done' with no acceptance criteria.`);
      for (const ac of acs) {
        if (ac?.passes !== true) stErrors.push(`Ticket #${id} acceptance ${ac?.id || '?'} has passes !== true.`);
        if (isPlaceholder(ac?.evidence)) stErrors.push(`Ticket #${id} acceptance ${ac?.id || '?'} is missing concrete evidence.`);
      }
      if (!allowedVerdicts.has(String(t.reviewVerdict || ''))) {
        stErrors.push(`Ticket #${id} is 'done' without passing reviewVerdict (PASS | APPROVE | APPROVE WITH NITS).`);
      }
    }
    for (const ac of Array.isArray(t.acceptance) ? t.acceptance : []) {
      if (!ac?.id || !String(ac?.ears || '').trim()) stErrors.push(`Ticket #${id} acceptance entry needs id and ears statement.`);
      if (!/\b(?:WHEN|IF|WHILE|WHERE|THE)\b[\s\S]*\bSHALL\b/i.test(String(ac?.ears || ''))) {
        stErrors.push(`Ticket #${id} acceptance ${ac?.id || '?'} should use EARS format (WHEN ..., THE ... SHALL ...).`);
      }
      for (const ref of Array.isArray(ac?.decRefs) ? ac.decRefs : []) {
        if (!decIds.has(ref)) stErrors.push(`Ticket #${id} acceptance ${ac?.id || '?'} cites unknown decision ${ref}.`);
      }
    }
  }

  // DAG + wave monotonicity + blocker status + auto-unblock / stale-blocked detection
  const depsMap = new Map();
  const indeg = new Map();
  const adj = new Map();
  for (const [id, t] of byId) {
    const rawDeps = Array.isArray(t.blockedBy) ? t.blockedBy.map(normId) : [];
    const deps = rawDeps.map((d) => byNum.get(normNum(d)) || d);
    if (new Set(deps).size !== deps.length) stErrors.push(`Ticket #${id} has duplicate blockedBy entries.`);
    depsMap.set(id, deps);
    indeg.set(id, deps.length);
    const myWave = parseWaveOrder(t.wave);
    for (const dep of deps) {
      if (!byId.has(dep)) {
        stErrors.push(`Ticket #${id} blocked by unknown ticket #${dep}.`);
        continue;
      }
      const depObj = byId.get(dep);
      if (Number.isFinite(myWave) && Number.isFinite(parseWaveOrder(depObj.wave)) && myWave < parseWaveOrder(depObj.wave)) {
        stErrors.push(`Ticket #${id} (${t.wave}) cannot depend on later-wave ticket #${dep} (${depObj.wave}).`);
      }
      if (['ready', 'in-progress', 'in-review', 'done'].includes(String(t.status).toLowerCase())
          && String(depObj.status).toLowerCase() !== 'done') {
        stErrors.push(`Ticket #${id} is '${t.status}' while blocker #${dep} is '${depObj.status}'.`);
      }
      if (!adj.has(dep)) adj.set(dep, []);
      adj.get(dep).push(id);
    }
  }

  const unblockedIds = [];
  const updatedFiles = [];
  const sprintDir = fs.realpathSync(path.dirname(stateFilePath));
  if (syncBoard && stErrors.length === 0) {
    let stateMutated = false;
    for (const [id, t] of byId) {
      const deps = depsMap.get(id) || [];
      if (String(t.status).toLowerCase() === 'blocked' && !hasExternalBlocker(t.externalBlocker)
          && deps.length > 0 && deps.every((dep) => String(byId.get(dep)?.status).toLowerCase() === 'done')) {
        t.status = 'ready';
        unblockedIds.push(`#${id}`);
        stateMutated = true;
      }
    }
    const vals = [...byId.values()].map((t) => String(t.status).toLowerCase());
    const computedBoardStatus = vals.every((s) => s === 'done')
      ? 'DONE'
      : vals.some((s) => s === 'in-progress' || s === 'in-review')
        ? 'IN_PROGRESS'
        : vals.some((s) => s === 'ready')
          ? 'READY'
          : 'BLOCKED';
    if (state.boardStatus !== computedBoardStatus) {
      state.boardStatus = computedBoardStatus;
      stateMutated = true;
    }
    if (stateMutated) {
      writeAtomic(stateFilePath, JSON.stringify(state, null, 2) + '\n');
      updatedFiles.push(path.basename(stateFilePath));
    }
    const statusByNum = new Map([...byId.entries()].map(([id, t]) => [normNum(id), String(t.status).toLowerCase()]));
    const boardSibling = path.join(sprintDir, 'SPRINT.md');
    if (fs.existsSync(boardSibling) && updateSprintBoardMarkdown(boardSibling, statusByNum, state.boardStatus)) {
      updatedFiles.push('SPRINT.md');
    }
    for (const [, t] of byId) {
      if (!t?.file || typeof t.file !== 'string' || path.isAbsolute(t.file)) continue;
      try {
        const candidate = fs.realpathSync(path.resolve(sprintDir, t.file));
        const rel = path.relative(sprintDir, candidate);
        if (!rel || rel.startsWith('..') || path.isAbsolute(rel) || !/\.md$/i.test(rel)) continue;
        if (updateTicketStatusInMarkdown(candidate, String(t.status).toLowerCase())) {
          updatedFiles.push(rel.replace(/\\/g, '/'));
        }
      } catch {
        // Optional ticket markdown file not yet created.
      }
    }
  } else {
    for (const [id, t] of byId) {
      const deps = depsMap.get(id) || [];
      if (String(t.status).toLowerCase() === 'blocked' && !hasExternalBlocker(t.externalBlocker)
          && deps.length > 0 && deps.every((dep) => String(byId.get(dep)?.status).toLowerCase() === 'done')) {
        stErrors.push(`Ticket #${id} is still 'blocked' while all blockers (${deps.map((d) => `#${d}`).join(', ')}) are 'done'. Flip it to 'ready' or run with --sync.`);
      }
    }
    const boardSibling = path.join(sprintDir, 'SPRINT.md');
    if (fs.existsSync(boardSibling)) {
      const boardText = readBounded(boardSibling, 1024 * 1024).toString('utf8');
      const boardLines = boardText.split(/\r?\n/);
      let ticketCol = -1;
      let statusCol = -1;
      for (let i = 0; i < boardLines.length; i++) {
        const line = boardLines[i];
        if (/^##\s+(?:\d+\.\s+)?Traceability\b/i.test(line)) break;
        if (!line.trimStart().startsWith('|')) continue;
        if (/^\s*\|[\s:|\-]+\|$/.test(boardLines[i + 1] || '')) {
          const hdr = line.trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map(stripMdCell);
          ticketCol = hdr.indexOf('ticket');
          statusCol = hdr.indexOf('status');
          continue;
        }
        if (ticketCol === -1 || statusCol === -1) continue;
        const cols = line.trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/);
        const idM = /#(\d+)/.exec(cols[ticketCol] || '');
        const stCell = stripMdCell(cols[statusCol] || '');
        if (!idM || !allowedStatuses.has(stCell)) continue;
        const rowId = byNum.get(normNum(idM[1]));
        if (rowId && String(byId.get(rowId).status).toLowerCase() !== stCell) {
          stErrors.push(`Status mismatch for #${rowId}: STATE.json='${byId.get(rowId).status}' vs SPRINT.md='${stCell}'. Run with --sync.`);
        }
      }
    }
  }
  const cmp = (a, b) => (parseWaveOrder(byId.get(a)?.wave) - parseWaveOrder(byId.get(b)?.wave)) || (Number(a) - Number(b));
  const q = [...indeg].filter(([, d]) => d === 0).map(([id]) => id).sort(cmp);
  const topo = new Map();
  while (q.length) {
    const cur = q.shift();
    topo.set(cur, topo.size);
    for (const nxt of adj.get(cur) || []) {
      const rem = indeg.get(nxt) - 1;
      indeg.set(nxt, rem);
      if (rem === 0) { q.push(nxt); q.sort(cmp); }
    }
  }
  if (topo.size !== byId.size && stErrors.length === 0) stErrors.push('Cycle detected in blockedBy graph.');
  if (String(state?.boardStatus || '').toUpperCase() === 'DONE' && [...byId.values()].some((t) => String(t.status).toLowerCase() !== 'done')) {
    stErrors.push('boardStatus is DONE while tickets remain unfinished.');
  }

  // Immutable lock check against Git HEAD (prevents LLM softening/deleting locked DEC or EARS criteria).
  if (checkLocks) {
    try {
      const dir = fs.realpathSync.native(path.dirname(stateFilePath));
      const top = execFileSync('git', ['rev-parse', '--show-toplevel'], { cwd: dir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
      const rel = path.relative(fs.realpathSync.native(top), fs.realpathSync.native(stateFilePath)).replace(/\\/g, '/');
      const headRaw = execFileSync('git', ['show', `HEAD:${rel}`], { cwd: top, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
      const headState = JSON.parse(headRaw);
      const canonArr = (arr, fn = (x) => String(x)) => JSON.stringify([...(Array.isArray(arr) ? arr : [])].map(fn).sort());
      const curDec = new Map(decisions.map((d) => [d.id, d]));
      for (const hd of (headState.decisions || []).filter((d) => d?.locked)) {
        const cd = curDec.get(hd.id);
        if (!cd || cd.statement !== hd.statement || cd.rejected !== hd.rejected || cd.locked !== true
            || (Array.isArray(hd.appliesTo) && canonArr(cd.appliesTo, normNum) !== canonArr(hd.appliesTo, normNum))) {
          stErrors.push(`Locked decision ${hd.id} was modified, narrowed, unlocked, or deleted compared to HEAD.`);
        }
      }
      for (const ht of headState.tickets || []) {
        const ct = byId.get(byNum.get(normNum(ht.id)) || normId(ht.id));
        const curAcs = new Map((ct?.acceptance || []).map((a) => [a.id, a]));
        for (const ha of (ht.acceptance || []).filter((a) => a?.locked)) {
          const ca = curAcs.get(ha.id);
          if (!ca || ca.ears !== ha.ears || ca.locked !== true
              || (Array.isArray(ha.decRefs) && canonArr(ca.decRefs) !== canonArr(ha.decRefs))) {
            stErrors.push(`Locked acceptance ${ht.id}/${ha.id} EARS statement or decRefs was modified, unlocked, or deleted compared to HEAD.`);
          }
        }
      }
    } catch {
      stErrors.push('--check-locks could not read STATE.json from Git HEAD (commit baseline STATE.json first).');
    }
  }

  if (stErrors.length) {
    console.error(`FAIL (${stErrors.length} issue(s)) in ${stateFilePath}:`);
    for (const e of (emitResume ? stErrors.slice(0, 8) : stErrors)) console.error(`- ${e}`);
    process.exit(1);
  }
  for (const w of stWarnings) console.error(w);

  const ordered = [...byId.keys()].sort((a, b) => (parseWaveOrder(byId.get(a)?.wave) - parseWaveOrder(byId.get(b)?.wave))
    || ((topo.get(a) ?? 9999) - (topo.get(b) ?? 9999)) || (Number(a) - Number(b)));

  if (checkScope) {
    const mode = strictFlag ? 'strict' : (loadedCfg?.enforcement?.scopeDrift || 'warn');
    if (mode === 'off') {
      console.log('SKIP: scopeDrift enforcement is off.');
      process.exit(0);
    }
    const active = [...byId.entries()].filter(([, t]) => ['in-progress', 'in-review'].includes(String(t.status || '').toLowerCase()));
    if (active.length === 0) {
      console.log('PASS: No active in-progress/in-review ticket for scope check.');
      process.exit(0);
    }
    const normPath = (raw) => String(raw || '')
      .replace(/^(?:CREATE|MODIFY|DELETE|UPDATE|ADD|REMOVE|RENAME)\s+/i, '')
      .trim()
      .replace(/^`|`$/g, '')
      .replace(/\\/g, '/')
      .replace(/^\.\//, '');
    const allowedExact = new Set();
    const allowedPrefixes = [];
    for (const [, t] of active) {
      for (const tp of Array.isArray(t.touchpoints) ? t.touchpoints : []) {
        const clean = normPath(tp);
        if (!clean) continue;
        if (clean.endsWith('/')) allowedPrefixes.push(clean);
        else allowedExact.add(clean);
      }
    }
    const isIgnoredScopePath = (rel) =>
      rel.startsWith('.agents/memory/sprint/')
      || rel.startsWith('.scratch/')
      || rel === '.agents/memory/CODEMAP.md';

    let repoRoot;
    try {
      const dir = fs.realpathSync.native(path.dirname(stateFilePath));
      repoRoot = execFileSync('git', ['rev-parse', '--show-toplevel'], { cwd: dir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
    } catch {
      console.error('FAIL: --check-scope requires a Git repository.');
      process.exit(1);
    }
    const changed = new Set();
    try {
      const rawStatus = execFileSync('git', ['status', '--porcelain=v1', '-z', '--no-renames', '--untracked-files=all'], {
        cwd: repoRoot,
        stdio: ['ignore', 'pipe', 'pipe'],
      }).toString('utf8');
      for (const entry of rawStatus.split('\0').filter(Boolean)) {
        const rel = entry.slice(3).replace(/\\/g, '/').replace(/^\.\//, '');
        if (rel && !isIgnoredScopePath(rel)) changed.add(rel);
      }
      if (baseArgs.length) {
        const baseRef = baseArgs[0].slice('--base='.length).trim();
        if (!baseRef || baseRef.startsWith('-') || baseRef.includes('\0')) {
          console.error('FAIL: Invalid --base ref for --check-scope.');
          process.exit(1);
        }
        const rawDiff = execFileSync('git', ['diff', '--name-only', '-z', `${baseRef}...HEAD`, '--'], {
          cwd: repoRoot,
          stdio: ['ignore', 'pipe', 'pipe'],
        }).toString('utf8');
        for (const entry of rawDiff.split('\0').filter(Boolean)) {
          const rel = entry.replace(/\\/g, '/').replace(/^\.\//, '');
          if (rel && !isIgnoredScopePath(rel)) changed.add(rel);
        }
      }
    } catch (err) {
      console.error(`FAIL: --check-scope git inspection failed: ${err.message}`);
      process.exit(1);
    }

    const outOfScope = [...changed]
      .filter((f) => !allowedExact.has(f) && !allowedPrefixes.some((p) => f.startsWith(p)))
      .sort();
    const activeIds = active.map(([id]) => `#${id}`);
    if (outOfScope.length === 0) {
      console.log(`PASS: Scope check clean (${activeIds.join(', ')}; ${changed.size} file(s) in scope).`);
      process.exit(0);
    }
    const prefix = mode === 'strict' ? 'FAIL' : 'WARN';
    console.error(`${prefix}: Scope drift detected for ${activeIds.join(', ')} (${outOfScope.length} out-of-scope file(s)):`);
    for (const f of outOfScope) console.error(`- ${f}`);
    console.error('Update the active ticket touchpoints[] or revert unintended edits (or run with strict mode in CI).');
    process.exit(mode === 'strict' ? 1 : 0);
  }

  if (briefArgs.length) {
    const rawTid = normId(briefArgs[0].slice('--brief='.length));
    const tid = byNum.get(normNum(rawTid)) || rawTid;
    const t = byId.get(tid);
    if (!t) {
      console.error(`FAIL: Ticket #${tid} not found in ${stateFilePath}.`);
      process.exit(1);
    }
    const deps = depsMap.get(tid) || [];
    const lockedDecisions = decisions.filter((d) => !Array.isArray(d.appliesTo) || d.appliesTo.length === 0 || d.appliesTo.map(normId).includes(tid));
    const steps = Array.isArray(t.steps) ? t.steps : [];
    const nextStep = steps.find((s) => !s.done)?.text || null;
    console.log(JSON.stringify({
      id: `#${tid}`,
      wave: t.wave,
      title: t.title,
      file: t.file,
      status: t.status,
      ...(t.type ? { type: t.type } : {}),
      ...(t.sliceType ? { sliceType: t.sliceType } : {}),
      ...(Array.isArray(t.contractRefs) && t.contractRefs.length ? { contractRefs: t.contractRefs } : {}),
      ...(t.migrationRef ? { migrationRef: t.migrationRef } : {}),
      ...(Array.isArray(t.adrRefs) && t.adrRefs.length ? { adrRefs: t.adrRefs } : {}),
      ...(state.initCommand ? { initCommand: state.initCommand } : {}),
      outOfScope: t.outOfScope || [],
      doNotInvent: t.doNotInvent || [],
      touchpoints: t.touchpoints || [],
      pendingBlockers: deps.filter((d) => String(byId.get(d).status).toLowerCase() !== 'done').map((d) => `#${d}`),
      unblocks: (adj.get(tid) || []).map((u) => `#${u}`),
      ...(hasExternalBlocker(t.externalBlocker) ? { externalBlocker: String(t.externalBlocker).trim() } : {}),
      upstreamContracts: deps.flatMap((d) => (byId.get(d).downstreamContracts || []).map((c) => ({ id: `#${d}`, contract: c }))),
      lockedDecisions: lockedDecisions.map(({ id, statement, rejected }) => ({ id, statement, rejected })),
      acceptance: (t.acceptance || []).map(({ id, ears, passes, decRefs }) => ({ id, ears, passes, decRefs })),
      nextPendingStep: nextStep,
      doneSteps: steps.filter((s) => s.done).length,
      totalSteps: steps.length,
      verify: state.verificationCommand,
    }));
    process.exit(0);
  }

  if (emitNext || emitResume) {
    const inProgress = [];
    const ready = [];
    const blocked = [];
    let doneCount = 0;
    for (const id of ordered) {
      const t = byId.get(id);
      const st = String(t.status).toLowerCase();
      const item = { id: `#${id}`, file: t.file, status: st, ...(t.wave ? { wave: t.wave } : {}), title: t.title, ...(adj.get(id)?.length ? { unblocks: adj.get(id).map((u) => `#${u}`) } : {}) };
      if (st === 'done') doneCount++;
      else if (st === 'in-progress' || st === 'in-review') inProgress.push(item);
      else if (st === 'ready') ready.push(item);
      else blocked.push({ ...item, waitingOn: (depsMap.get(id) || []).filter((d) => String(byId.get(d).status).toLowerCase() !== 'done').map((d) => `#${d}`), ...(hasExternalBlocker(t.externalBlocker) ? { externalBlocker: String(t.externalBlocker).trim() } : {}) });
    }
    const boardStatus = doneCount === ordered.length ? 'DONE' : (inProgress.length ? 'IN_PROGRESS' : (ready.length ? 'READY' : 'BLOCKED'));
    if (emitResume) {
      const candidates = [
        ...inProgress.filter((t) => t.status === 'in-review'),
        ...inProgress.filter((t) => t.status === 'in-progress'),
        ...ready,
      ].slice(0, 3);
      if (!candidates.length) candidates.push(...blocked.slice(0, 3));
      console.log(JSON.stringify({ boardStatus, done: doneCount, total: ordered.length, inProgress: inProgress.length, ready: ready.length, blocked: blocked.length, lockedDecisions: decisions.filter((d) => d.locked).length, candidates }));
    } else {
      console.log(JSON.stringify({ boardStatus, done: doneCount, total: ordered.length, inProgress, ready, blocked }));
    }
    process.exit(0);
  }

  if (syncBoard) {
    console.log(JSON.stringify({ synced: true, boardStatus: state.boardStatus, unblocked: unblockedIds, updatedFiles }));
    process.exit(0);
  }

  console.log(`PASS: ${path.basename(stateFilePath)} (${ordered.length} tickets, ${decisions.length} locked decisions) validated with acyclic DAG.`);
  process.exit(0);
}

if (stateModePath && !specArgs.length) {
  validateAndHandleStateJson(stateModePath);
}
if (specArgs.length && isJsonInput) {
  const siblingBoard = path.join(path.dirname(inputPath), 'SPRINT.md');
  if (!fs.existsSync(siblingBoard)) {
    console.error('FAIL: --spec= requires a SPRINT.md file alongside STATE.json (or pass SPRINT.md directly).');
    process.exit(1);
  }
}

const boardPath = (specArgs.length && isJsonInput) ? path.join(path.dirname(inputPath), 'SPRINT.md') : inputPath;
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
const ticketBodies = new Map();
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
  ticketBodies.set(id, tText);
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

  const externalBlockerMatch = tText.match(/\*\*External blocker\*\*:\s*(.+)/i);
  const externalBlocker = externalBlockerMatch ? externalBlockerMatch[1].trim() : '';
  const blockedMatch = tText.match(/\*\*Blocked by\*\*:[ \t]*([^|\r\n]+)/i);
  const blockers = blockedMatch?.[1].replaceAll('`', '').trim() ?? '';
  const entries = /^none$/i.test(blockers) ? [] : blockers.split(/,\s*(?=#)/);
  const deps = entries.map((entry) => /^#(\d+)(?:\s*:\s*\S[^#]*|\s*)$/.exec(entry)?.[1]);
  if (deps.includes(undefined) || new Set(deps).size !== deps.length) {
    errors.push(`Ticket #${id} needs a valid Blocked by field (None or unique comma-separated ticket IDs).`);
  }
  edges.set(id, deps.filter(Boolean));
  ticketMeta.get(id).externalBlocker = hasExternalBlocker(externalBlocker) ? externalBlocker : undefined;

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

const mdUnblockedIds = [];
const mdUpdatedFiles = [];
if (syncBoard && errors.length === 0) {
  for (const [id, deps] of edges) {
    if (ticketStatuses.get(id) === 'blocked' && !ticketMeta.get(id)?.externalBlocker
        && deps.length > 0 && deps.every((d) => ticketStatuses.get(d) === 'done')) {
      ticketStatuses.set(id, 'ready');
      mdUnblockedIds.push(`#${id}`);
      const tp = ticketFiles.get(id);
      if (tp && updateTicketStatusInMarkdown(tp, 'ready')) {
        mdUpdatedFiles.push(path.relative(boardDir, tp).replace(/\\/g, '/'));
      }
    }
  }
  const vals = [...ticketStatuses.values()];
  const computed = vals.every((s) => s === 'done')
    ? 'DONE'
    : vals.some((s) => s === 'in-progress' || s === 'in-review')
      ? 'IN_PROGRESS'
      : vals.some((s) => s === 'ready')
        ? 'READY'
        : 'BLOCKED';
  const statusByNum = new Map([...ticketStatuses.entries()].map(([id, st]) => [String(Number(id)), st]));
  if (updateSprintBoardMarkdown(boardPath, statusByNum, computed)) {
    mdUpdatedFiles.push(path.basename(boardPath));
  }
  if (!emitNext && !emitResume && !briefArgs.length && !specArgs.length) {
    console.log(JSON.stringify({ synced: true, boardStatus: computed, unblocked: mdUnblockedIds, updatedFiles: mdUpdatedFiles }));
    process.exit(0);
  }
} else {
  for (const [id, deps] of edges) {
    if (ticketStatuses.get(id) === 'blocked' && !ticketMeta.get(id)?.externalBlocker
        && deps.length > 0 && deps.every((d) => ticketStatuses.get(d) === 'done')) {
      errors.push(`Ticket #${id} is still 'blocked' while all blockers (${deps.map((d) => `#${d}`).join(', ')}) are 'done'. Flip it to 'ready' or run with --sync.`);
    }
  }
}

function extractReadySpecIds(specPathArg) {
  const specPath = path.resolve(specPathArg);
  const text = readBounded(fs.realpathSync(specPath), 1024 * 1024).toString('utf8');
  const lines = text.split(/\r?\n/);
  const sections = new Map();
  let sec = 0;
  let fence = '';
  for (const line of lines) {
    const marker = /^\s{0,3}(`{3,}|~{3,})(.*)$/.exec(line);
    if (fence) {
      if (marker?.[1][0] === fence[0] && marker[1].length >= fence.length && !marker[2].trim()) fence = '';
      continue;
    }
    const heading = /^## (\d+)\. /.exec(line);
    if (heading) {
      sec = Number(heading[1]);
      if (!sections.has(sec)) sections.set(sec, []);
    } else {
      if (!sections.has(sec)) sections.set(sec, []);
      sections.get(sec).push(line);
    }
    if (marker) fence = marker[1];
  }
  const front = (sections.get(0) || []).join('\n');
  if (!/^-?\s*\*\*Readiness Verdict\*\*:[ \t]*`?READY FOR TICKETS`?[ \t]*$/im.test(front)) {
    throw new Error('Spec is missing READY FOR TICKETS verdict.');
  }
  const splitCells = (l) => l.trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map((c) => c.trim().replace(/^`|`$/g, ''));
  const declared = new Set();
  const idMap = new Map([[3, 'INV'], [4, 'REQ'], [5, 'NFR'], [6, 'SEC'], [7, 'ERR']]);
  for (const [num, kind] of idMap) {
    for (const line of (sections.get(num) || []).filter((l) => /^\s*\|/.test(l))) {
      const [id] = splitCells(line);
      if (new RegExp(`^${kind}-\\d+$`).test(id)) declared.add(id);
    }
  }
  if (![...declared].some((id) => id.startsWith('REQ-'))) throw new Error('No REQ-### rows found.');
  return declared;
}

if (specArgs.length && errors.length === 0) {
  let declared;
  try {
    declared = extractReadySpecIds(specArgs[0].slice('--spec='.length));
  } catch {
    errors.push('Spec is unavailable or missing READY FOR TICKETS verdict / REQ-### rows.');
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

if (briefArgs.length) {
  const targetId = briefArgs[0].slice('--brief='.length).replace(/^#/, '').trim();
  if (!ticketMeta.has(targetId)) {
    console.error(`FAIL: Ticket #${targetId} not found in ${boardPath}.`);
    process.exit(1);
  }
  const meta = ticketMeta.get(targetId);
  const body = ticketBodies.get(targetId) || '';
  const extractBullet = (label) => {
    const match = body.match(new RegExp(`\\*\\*${label}\\*\\*:\\s*(.+)`, 'i'));
    return match ? match[1].trim() : undefined;
  };
  const extractTouchpoints = (text) => {
    const start = text.search(/###\s+Exact File Touchpoints/i);
    if (start === -1) return [];
    const slice = text.slice(start).split(/\r?\n/).slice(1, 20);
    const out = [];
    for (const line of slice) {
      if (/^##\s/.test(line)) break;
      if (!line.trim().startsWith('|') || /^\s*\|[\s:|\-]+\|$/.test(line) || /\|\s*Action\s*\|/i.test(line)) continue;
      const cols = cells(line);
      if (cols[0] && cols[1]) out.push(`${cols[0].replace(/`/g, '')} ${cols[1].replace(/`/g, '')}`);
    }
    return out;
  };
  const steps = body.split(/\r?\n/)
    .filter((line) => /^\s*-\s*\[[ xX]\]\s+/.test(line))
    .map((line) => line.trim())
    .slice(0, 12);
  const nextPendingStep = steps.find((line) => /^\-\s*\[\s\]/.test(line));
  const blockers = (edges.get(targetId) || []).map((dep) => ({
    id: `#${dep}`,
    status: ticketStatuses.get(dep),
    downstreamContracts: (ticketBodies.get(dep) || '').match(/\*\*Downstream Contracts\*\*:\s*(.+)/i)?.[1]?.trim() || null,
  }));
  const pendingBlockers = blockers.filter((b) => b.status !== 'done').map((b) => b.id);
  const unblocks = (dependents.get(targetId) || []).map((u) => `#${u}`);
  console.log(JSON.stringify({
    ...meta,
    status: ticketStatuses.get(targetId),
    outcome: extractBullet('Demoable Outcome'),
    outOfScope: extractBullet('Out of Scope\\s*(?:\\/\\s*Do-Not-Touch)?'),
    doNotInvent: extractBullet('Do-Not-Invent'),
    touchpoints: extractTouchpoints(body),
    pendingBlockers,
    unblocks,
    upstreamContracts: blockers.filter((b) => b.downstreamContracts && !/^none$/i.test(b.downstreamContracts))
      .map(({ id, downstreamContracts }) => ({ id, contract: downstreamContracts, contracts: downstreamContracts })),
    nextPendingStep: nextPendingStep || null,
    doneSteps: steps.filter((s) => /^\-\s*\[[xX]\]/.test(s)).length,
    totalSteps: steps.length,
  }));
  process.exit(0);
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
