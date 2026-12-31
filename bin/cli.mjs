#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { managedHookStatus, migrateHookGroup } from './install-hooks.mjs';

const require = createRequire(import.meta.url);
const readBounded = require('../.agents/bounded-file.cjs');
const policy = require('../.agents/policy-rules.cjs');
const VERSION = '7.2.0';
const packageRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const MAX_JSON_BYTES = 1024 * 1024;
const MAX_INSTALL_BYTES = 64 * 1024 * 1024;
const PROJECT_ID_RE = /^[A-Za-z0-9._-]{1,128}$/;
const COMMANDS = new Set(['init', 'upgrade', 'uninstall', 'doctor', 'help']);

let cmd = null;
let targetDir = process.cwd();
let force = false;
let dryRun = false;
let withSidecar = false;
let strict = false;
let asJson = false;
let runInit = false;
let projectId = process.env.AAC_PROJECT_ID || '';

const readRequiredValue = (flag, next) => {
  if (next === undefined || !next.trim() || next.startsWith('-')) {
    console.error(`❌ ${flag} requires a value.`);
    process.exit(1);
  }
  return next;
};

for (let i = 0; i < args.length; i++) {
  const a = args[i];
  if (COMMANDS.has(a)) {
    if (cmd !== null) {
      console.error(`❌ Unexpected duplicate command: ${a} (already using '${cmd}').`);
      process.exit(1);
    }
    cmd = a;
  } else if (a === '--help' || a === '-h') cmd = 'help';
  else if (a === '--version' || a === '-v') {
    if (cmd !== null && cmd !== 'version') {
      console.error(`❌ Cannot combine ${a} with '${cmd}'.`);
      process.exit(1);
    }
    cmd = 'version';
  } else if (a === '--force' || a === '-f') force = true;
  else if (a === '--dry-run') dryRun = true;
  else if (a === '--with-sidecar') withSidecar = true;
  else if (a === '--strict') strict = true;
  else if (a === '--json') asJson = true;
  else if (a === '--run-init') runInit = true;
  else if (a === '--project-id') projectId = readRequiredValue('--project-id', args[++i]);
  else if (a.startsWith('--project-id=')) {
    const val = a.slice('--project-id='.length);
    if (!val.trim()) {
      console.error('❌ --project-id requires a non-empty value.');
      process.exit(1);
    }
    projectId = val;
  } else if (a === '--target') targetDir = path.resolve(readRequiredValue('--target', args[++i]));
  else if (a.startsWith('--target=')) {
    const val = a.slice('--target='.length);
    if (!val.trim()) {
      console.error('❌ --target requires a non-empty directory path.');
      process.exit(1);
    }
    targetDir = path.resolve(val);
  } else if (a.startsWith('-')) {
    console.error(`❌ Unknown flag: ${a}`);
    process.exit(1);
  } else {
    console.error(`❌ Unknown argument: ${a}`);
    process.exit(1);
  }
}

if (cmd === null) cmd = 'help';
if (cmd !== 'doctor' && (strict || asJson || runInit)) {
  console.error('❌ --strict, --json, and --run-init are only valid with the doctor command.');
  process.exit(1);
}
if (cmd === 'doctor' && (force || dryRun || withSidecar)) {
  console.error('❌ --force, --dry-run, and --with-sidecar cannot be used with doctor.');
  process.exit(1);
}
if (cmd === 'uninstall' && withSidecar) {
  console.error('❌ --with-sidecar cannot be used with uninstall.');
  process.exit(1);
}

const sha256 = (buf) => crypto.createHash('sha256').update(buf).digest('hex');
const escapeControl = (s) => String(s || '').replace(/[\u0000-\u001f\u007f]/g, (ch) => `\\x${ch.charCodeAt(0).toString(16).padStart(2, '0')}`);

function hasForbiddenKey(obj) {
  if (!obj || typeof obj !== 'object') return false;
  if (Array.isArray(obj)) return obj.some(hasForbiddenKey);
  for (const key of Object.keys(obj)) {
    if (FORBIDDEN_KEYS.has(key)) return true;
    if (hasForbiddenKey(obj[key])) return true;
  }
  return false;
}

function readJsonObjectSafe(filePath, maxBytes = MAX_JSON_BYTES) {
  const raw = readBounded(filePath, maxBytes).toString('utf8');
  const parsed = JSON.parse(raw);
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('Top-level JSON must be an object');
  }
  if (hasForbiddenKey(parsed)) {
    throw new Error('JSON contains forbidden prototype key');
  }
  return parsed;
}

function isRelOutside(realRoot, candidatePath) {
  const rel = path.relative(realRoot, candidatePath);
  if (path.isAbsolute(rel)) return true;
  const checkRel = process.platform === 'win32' ? rel.toLowerCase() : rel;
  return checkRel === '..' || checkRel.startsWith(`..${path.sep}`);
}

function hasSymlinkSegment(realRoot, relPath) {
  let cur = realRoot;
  const parts = relPath.replace(/\\/g, '/').split('/').filter(Boolean);
  for (const part of parts) {
    cur = path.join(cur, part);
    const st = fs.lstatSync(cur, { throwIfNoEntry: false });
    if (!st) break;
    if (st.isSymbolicLink()) return true;
  }
  return false;
}

function atomicWrite(filePath, content, { mode = 0o644, root = null } = {}) {
  if (dryRun) return;
  const parent = path.dirname(filePath);
  if (root) {
    const realRoot = fs.realpathSync.native(root);
    const relParent = path.relative(realRoot, parent);
    if (isRelOutside(realRoot, parent) || hasSymlinkSegment(realRoot, relParent)) {
      throw new Error(`Unsafe write path (escapes or traverses symlink): ${escapeControl(filePath)}`);
    }
  }
  fs.mkdirSync(parent, { recursive: true });
  if (root) {
    const realRoot = fs.realpathSync.native(root);
    const realParent = fs.realpathSync.native(parent);
    if (isRelOutside(realRoot, realParent)) {
      throw new Error(`Unsafe parent directory (escapes root): ${escapeControl(filePath)}`);
    }
  }
  const existing = fs.lstatSync(filePath, { throwIfNoEntry: false });
  if (existing && existing.isSymbolicLink()) {
    throw new Error(`Refusing to write over symlink: ${escapeControl(filePath)}`);
  }
  const tmp = `${filePath}.${process.pid}.${crypto.randomBytes(6).toString('hex')}.tmp`;
  const fd = fs.openSync(tmp, 'wx', mode);
  try {
    try {
      fs.writeFileSync(fd, content);
    } finally {
      fs.closeSync(fd);
    }
    fs.renameSync(tmp, filePath);
  } finally {
    fs.rmSync(tmp, { force: true });
  }
}

const MANAGED_PREFIXES = ['.agents/rules/', '.agents/skills/', '.agents/agents/', '.agents/sidecars/', '.agents/harness-presets/'];
const MANAGED_FILES = new Set([
  'AGENTS.md', '.agents/mcp_config.example.json', '.agents/mcp.env.example',
  '.agents/git-guard.cjs', '.agents/stop-quality.cjs', '.agents/bounded-file.cjs',
  '.agents/policy-rules.cjs', '.agents/harness-config.cjs', '.agents/harness.example.json',
  '.agents/post-command.cjs', '.agents/post-edit.cjs', '.agents/session-start.cjs',
  '.agents/run-hook.cjs', '.agents/hook-context.cjs', '.agents/sprint-state.cjs', '.agents/codemap-hash.cjs',
]);

// The manifest is user-writable and therefore untrusted: only AAC-managed paths inside the target
// repository may be deleted. Anything else (absolute paths, `..` escapes, repo source files) is skipped.
function resolveManagedPath(realRoot, relPath) {
  if (typeof relPath !== 'string' || relPath.length === 0 || relPath.includes('\0')) return null;
  const normalized = relPath.replace(/\\/g, '/');
  if (normalized.split('/').some((segment) => segment === '..' || segment === '.')) return null;
  const isManaged = MANAGED_FILES.has(normalized) || MANAGED_PREFIXES.some((prefix) => normalized.startsWith(prefix));
  if (!isManaged) return null;
  if (hasSymlinkSegment(realRoot, normalized)) return null;
  const resolved = path.resolve(realRoot, normalized);
  if (isRelOutside(realRoot, resolved)) return null;
  return resolved;
}

function listFilesRecursive(dir, baseDir = dir) {
  if (!fs.existsSync(dir)) return [];
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) results.push(...listFilesRecursive(full, baseDir));
    else results.push(path.relative(baseDir, full).replace(/\\/g, '/'));
  }
  return results;
}

function resolveInstallRoot(dir) {
  const stat = fs.statSync(dir, { throwIfNoEntry: false });
  if (stat) {
    if (!stat.isDirectory()) throw new Error(`Install root is not a directory: ${escapeControl(dir)}`);
    return fs.realpathSync.native(dir);
  }
  const parent = path.dirname(dir);
  if (parent === dir || fs.lstatSync(dir, { throwIfNoEntry: false })) {
    throw new Error(`Install root is unavailable: ${escapeControl(dir)}`);
  }
  return path.join(resolveInstallRoot(parent), path.basename(dir));
}

const sidecarHomeRoot = () => resolveInstallRoot(path.resolve(process.env.HOME || os.homedir()));

function withInstallLocks(run) {
  if (dryRun) return run();
  const project = resolveInstallRoot(targetDir);
  const roots = withSidecar ? [project, sidecarHomeRoot()] : [project];
  const acquired = [];
  try {
    for (const root of new Set(roots.sort())) {
      const identity = process.platform === 'win32' ? root.toLowerCase() : root;
      const lock = path.join(os.tmpdir(), `aac-install-${sha256(identity)}.lock`);
      try {
        fs.mkdirSync(lock, { mode: 0o700 });
      } catch (error) {
        if (error.code === 'EEXIST') {
          throw new Error(`Another AAC install may be using this target. Check the active process before removing ${escapeControl(lock)}.`);
        }
        throw error;
      }
      acquired.push(lock);
    }
    return run();
  } finally {
    for (const lock of acquired.reverse()) fs.rmdirSync(lock);
  }
}

function inspectInstallFile(root, file) {
  if (file === root || isRelOutside(root, file)) throw new Error(`Unsafe install path: ${escapeControl(file)}`);
  const segments = path.relative(root, file).split(path.sep);
  let current = root;
  for (const [index, segment] of segments.entries()) {
    current = path.join(current, segment);
    const stat = fs.lstatSync(current, { throwIfNoEntry: false });
    if (!stat) return undefined;
    const atFile = index === segments.length - 1;
    if (atFile ? !stat.isFile() : !stat.isDirectory()) {
      throw new Error(`Unsafe install path (symlink or unexpected file type): ${escapeControl(current)}`);
    }
    if (atFile) return stat;
  }
}

const hooksRel = '.agents/hooks.json';
const loadPackagedHooks = () => readJsonObjectSafe(path.join(packageRoot, hooksRel));

function planHooks(dstPath, backupRoot, rootDir, planWrite) {
  const src = loadPackagedHooks();
  if (!inspectInstallFile(rootDir, dstPath)) {
    planWrite(rootDir, dstPath, JSON.stringify(src, null, 2) + '\n', '✔ Installed .agents/hooks.json');
    return;
  }
  let dst;
  try {
    dst = readJsonObjectSafe(dstPath);
  } catch {
    reportMalformedInstallInput(rootDir, dstPath, path.join(backupRoot, '.agents/hooks.json'), '.agents/hooks.json');
  }
  const merged = { ...dst };
  const incoming = { ...dst };
  const conflicts = [];
  for (const [name, upstream] of Object.entries(src)) {
    if (!Object.hasOwn(dst, name)) {
      merged[name] = incoming[name] = upstream;
      continue;
    }
    const status = managedHookStatus(name, dst[name], upstream);
    incoming[name] = migrateHookGroup(dst[name], upstream);
    if (status === 'legacy' || force) merged[name] = incoming[name];
    else if (status !== 'current') conflicts.push(name);
  }
  if (conflicts.length) {
    const pending = JSON.stringify(incoming, null, 2) + '\n';
    planWrite(rootDir, `${dstPath}.aac-new`, pending, `⚠️ Preserved hook edits (${conflicts.join(', ')}). Review .agents/hooks.json.aac-new.`);
  }
  const nextRaw = JSON.stringify(merged, null, 2) + '\n';
  if (nextRaw === JSON.stringify(dst, null, 2) + '\n') return;
  planWrite(rootDir, path.join(backupRoot, '.agents/hooks.json'), readBounded(dstPath, MAX_JSON_BYTES), '', 0o600);
  planWrite(rootDir, dstPath, nextRaw, '🔄 Merged .agents/hooks.json (preserved custom hooks, toggles and timeouts)');
}

function reportMalformedInstallInput(root, file, backupPath, label) {
  let note = '';
  if (!dryRun) {
    try {
      inspectInstallFile(root, backupPath);
      atomicWrite(backupPath, readBounded(file, MAX_JSON_BYTES * 2), { mode: 0o600, root });
      note = ` Backed up to ${escapeControl(backupPath)}.`;
    } catch {
      note = ' Diagnostic backup could not be written.';
    }
  }
  throw new Error(`existing ${label} is malformed.${note}`);
}

function planSidecar(planWrite) {
  if (!projectId || !projectId.trim()) {
    throw new Error('--with-sidecar requires --project-id <id> (or AAC_PROJECT_ID).');
  }
  projectId = projectId.trim();
  if (!PROJECT_ID_RE.test(projectId)) {
    throw new Error('Invalid --project-id: use 1-128 alphanumeric, dot, underscore, or hyphen characters.');
  }
  const home = sidecarHomeRoot();
  const sidecarDst = path.join(home, '.gemini', 'config', 'sidecars', 'repo-health', 'sidecar.json');
  const configPath = path.join(home, '.gemini', 'config', 'config.json');
  const sidecarSrc = fs.readFileSync(path.join(packageRoot, '.agents', 'sidecars', 'repo-health', 'sidecar.json'), 'utf8');
  let cfg = {};
  if (inspectInstallFile(home, configPath)) {
    try {
      cfg = readJsonObjectSafe(configPath);
    } catch {
      const stamp = new Date().toISOString().replace(/[:.]/g, '-');
      reportMalformedInstallInput(home, configPath, `${configPath}.aac-backup-${stamp}`, escapeControl(configPath));
    }
  }
  const sidecars = cfg.sidecars ?? {};
  const current = sidecars['repo-health'] ?? {};
  if (typeof sidecars !== 'object' || Array.isArray(sidecars) || typeof current !== 'object' || Array.isArray(current)) {
    throw new Error('Existing sidecar configuration has an invalid structure.');
  }
  cfg.sidecars = { ...sidecars, 'repo-health': { ...current, enabled: true, projectId } };
  planWrite(home, sidecarDst, sidecarSrc, '', 0o600);
  planWrite(home, configPath, JSON.stringify(cfg, null, 2) + '\n', `✅ Installed & enabled sidecar (projectId: ${projectId}) in ${configPath}`, 0o600);
}

function runInstallOrUpgrade() {
  const realTargetRoot = resolveInstallRoot(targetDir);
  if (realTargetRoot === fs.realpathSync.native(packageRoot)) {
    console.log('ℹ️ Target directory is the AAC source repository itself.');
    return;
  }
  const operations = [];
  let plannedBytes = 0;
  const planWrite = (root, file, bytes, message, mode) => {
    inspectInstallFile(root, file);
    plannedBytes += Buffer.byteLength(bytes);
    if (plannedBytes > MAX_INSTALL_BYTES) throw new Error('Install plan exceeds the 64 MiB write budget.');
    operations.push(() => {
      atomicWrite(file, bytes, { root, mode });
      if (message) console.log(`${dryRun ? '[dry-run] ' : ''}${message}`);
    });
  };
  const planRemove = (file) => {
    inspectInstallFile(realTargetRoot, file);
    if (!dryRun) operations.push(() => {
      inspectInstallFile(realTargetRoot, file);
      fs.rmSync(file, { force: true });
    });
  };
  const manifestPath = path.join(realTargetRoot, '.agents', '.aac-manifest.json');
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const backupRoot = path.join(realTargetRoot, '.scratch', 'backups', stamp);
  let prevManifest = { version: VERSION, files: {} };
  if (inspectInstallFile(realTargetRoot, manifestPath)) {
    try {
      prevManifest = readJsonObjectSafe(manifestPath);
      if (!prevManifest.files || typeof prevManifest.files !== 'object' || Array.isArray(prevManifest.files)) {
        throw new Error('Expected an object with a files map');
      }
    } catch {
      reportMalformedInstallInput(realTargetRoot, manifestPath, path.join(backupRoot, '.agents/.aac-manifest.json'), '.agents/.aac-manifest.json');
    }
  }
  const nextManifest = { version: VERSION, files: { ...prevManifest.files } };

  const managedRelPaths = [...MANAGED_FILES].filter((rel) => fs.existsSync(path.join(packageRoot, rel)));
  for (const sub of ['rules', 'skills', 'agents', 'sidecars', 'harness-presets']) {
    const subDir = path.join(packageRoot, '.agents', sub);
    for (const rel of listFilesRecursive(subDir)) {
      managedRelPaths.push(`.agents/${sub}/${rel}`);
    }
  }

  for (const relPath of managedRelPaths) {
    const srcPath = path.join(packageRoot, relPath);
    const dstPath = resolveManagedPath(realTargetRoot, relPath);
    if (!dstPath) {
      throw new Error(`Unsafe symlink or path at ${escapeControl(relPath)}.`);
    }
    const srcBuf = readBounded(srcPath, MAX_JSON_BYTES * 2);
    const srcHash = sha256(srcBuf);
    const existingDst = inspectInstallFile(realTargetRoot, dstPath);

    if (!existingDst) {
      planWrite(realTargetRoot, dstPath, srcBuf, `✔ Installed ${relPath}`);
      nextManifest.files[relPath] = srcHash;
      continue;
    }

    const dstBuf = readBounded(dstPath, MAX_JSON_BYTES * 2);
    const dstHash = sha256(dstBuf);
    if (dstHash === srcHash) {
      nextManifest.files[relPath] = srcHash;
      if (force) planRemove(`${dstPath}.aac-new`);
      continue;
    }

    const wasUnmodifiedManaged = prevManifest.files[relPath] && prevManifest.files[relPath] === dstHash;
    planWrite(realTargetRoot, path.join(backupRoot, relPath), dstBuf, '', 0o600);
    if (wasUnmodifiedManaged || force) {
      planWrite(realTargetRoot, dstPath, srcBuf, `✔ Updated ${relPath}`);
      if (force) planRemove(`${dstPath}.aac-new`);
      nextManifest.files[relPath] = srcHash;
    } else {
      planWrite(realTargetRoot, `${dstPath}.aac-new`, srcBuf, `⚠️ Preserved user-modified ${relPath} (incoming update at ${relPath}.aac-new)`);
    }
  }

  // Prune deprecated upstream files on upgrade (or drop absent entries on init too).
  const managedSet = new Set(managedRelPaths);
  for (const [prevRel, prevHash] of Object.entries(prevManifest.files || {})) {
    if (managedSet.has(prevRel)) continue;
    const obsoletePath = resolveManagedPath(realTargetRoot, prevRel);
    if (!obsoletePath) {
      delete nextManifest.files[prevRel];
      continue;
    }
    const stat = fs.lstatSync(obsoletePath, { throwIfNoEntry: false });
    if (!stat) {
      delete nextManifest.files[prevRel];
      continue;
    }
    if (cmd !== 'upgrade') continue;
    if (!stat.isFile() || stat.isSymbolicLink()) continue;
    const obsoleteBytes = readBounded(obsoletePath, MAX_JSON_BYTES * 2);
    const curHash = sha256(obsoleteBytes);
    if (curHash === prevHash || force) {
      planWrite(realTargetRoot, path.join(backupRoot, prevRel), obsoleteBytes, '', 0o600);
      planRemove(obsoletePath);
      planRemove(`${obsoletePath}.aac-new`);
      delete nextManifest.files[prevRel];
      operations.push(() => console.log(`${dryRun ? '[dry-run] ' : ''}🗑️ Removed deprecated ${prevRel}`));
    } else {
      console.log(`⚠️ Kept user-modified deprecated file ${prevRel}`);
    }
  }

  planHooks(path.join(realTargetRoot, '.agents', 'hooks.json'), backupRoot, realTargetRoot, planWrite);

  const dstContext = path.join(realTargetRoot, 'CONTEXT.md');
  if (!fs.existsSync(dstContext)) {
    const contextTemplatePath = path.join(packageRoot, '.agents', 'skills', 'index-project', 'resources', 'context-template.md');
    if (!fs.existsSync(contextTemplatePath)) {
      throw new Error('Missing clean CONTEXT.md template in the AAC package.');
    }
    planWrite(realTargetRoot, dstContext, fs.readFileSync(contextTemplatePath), '✔ Created clean CONTEXT.md template (run /index-project to index this repository)');
  } else {
    console.log('🔒 Preserved user-defined CONTEXT.md');
  }

  const scratchKeep = path.join(realTargetRoot, '.scratch', '.gitkeep');
  if (!fs.existsSync(scratchKeep)) planWrite(realTargetRoot, scratchKeep, '# Ephemeral scratchpad\n', '');

  const gitignore = path.join(realTargetRoot, '.gitignore');
  const existingIgnore = inspectInstallFile(realTargetRoot, gitignore) ? readBounded(gitignore, MAX_JSON_BYTES * 2).toString('utf8') : '';
  if (!/^\.scratch\/\*?\r?$/m.test(existingIgnore)) {
    const eol = existingIgnore.includes('\r\n') ? '\r\n' : '\n';
    const block = `${eol}${eol}# Antigravity Ephemeral State & Secrets${eol}.scratch/*${eol}!.scratch/.gitkeep${eol}.agents/mcp_config.json${eol}.agents/mcp.env${eol}`;
    planWrite(realTargetRoot, gitignore, `${existingIgnore.trimEnd()}${block}`.trimStart(), '');
  }

  if (withSidecar) planSidecar(planWrite);
  const manifestContents = JSON.stringify(nextManifest, null, 2) + '\n';
  if (Buffer.byteLength(manifestContents) > MAX_JSON_BYTES) throw new Error('Install manifest exceeds the 1 MiB limit.');
  planWrite(realTargetRoot, manifestPath, manifestContents, '', 0o600);
  if (!dryRun) fs.mkdirSync(realTargetRoot, { recursive: true });
  for (const apply of operations) apply();
  console.log(`✅ AAC v${VERSION} ${cmd} complete.`);
}

function runUninstall() {
  if (!fs.existsSync(targetDir)) {
    throw new Error('Target directory not found.');
  }
  const realTargetRoot = fs.realpathSync.native(targetDir);
  const manifestPath = path.join(realTargetRoot, '.agents', '.aac-manifest.json');
  const manifestStat = inspectInstallFile(realTargetRoot, manifestPath);
  if (!manifestStat) {
    throw new Error('No .agents/.aac-manifest.json found in target directory.');
  }
  let manifest;
  try {
    manifest = readJsonObjectSafe(manifestPath);
    if (!manifest.files || typeof manifest.files !== 'object' || Array.isArray(manifest.files)) {
      throw new Error('Expected an object with a files map');
    }
  } catch (err) {
    throw new Error(`.agents/.aac-manifest.json is malformed (${err.message}). Fix or restore it before uninstalling.`);
  }
  const hooksPath = path.join(realTargetRoot, hooksRel);
  let hookChange;
  if (inspectInstallFile(realTargetRoot, hooksPath)) {
    let current;
    try {
      current = readJsonObjectSafe(hooksPath);
    } catch {
      throw new Error('Existing .agents/hooks.json is malformed. Restore it before uninstalling.');
    }
    const next = { ...current };
    const conflicts = [];
    for (const [name, upstream] of Object.entries(loadPackagedHooks())) {
      if (!Object.hasOwn(current, name)) continue;
      const status = managedHookStatus(name, current[name], upstream);
      if (!force && status !== 'current' && status !== 'legacy') conflicts.push(name);
      else delete next[name];
    }
    if (conflicts.length) {
      throw new Error(`Review customized .agents/hooks.json groups before uninstalling: ${conflicts.join(', ')}. Use --force to remove those groups.`);
    }
    if (Object.keys(next).length !== Object.keys(current).length) hookChange = next;
  }

  const remove = [];
  for (const [relPath, recordedHash] of Object.entries(manifest.files)) {
    const dstPath = resolveManagedPath(realTargetRoot, relPath);
    if (!dstPath) {
      console.error(`⚠️ Skipped unsafe manifest entry: ${escapeControl(relPath)} (not an AAC-managed path inside the target directory)`);
      continue;
    }
    const stat = fs.lstatSync(dstPath, { throwIfNoEntry: false });
    if (!stat) continue;
    if (stat.isSymbolicLink() || !stat.isFile()) {
      console.error(`⚠️ Skipped non-file or symlink manifest entry: ${escapeControl(relPath)}`);
      continue;
    }
    const currentHash = sha256(readBounded(dstPath, MAX_JSON_BYTES * 2));
    if (currentHash === recordedHash || force) {
      inspectInstallFile(realTargetRoot, `${dstPath}.aac-new`);
      remove.push([relPath, dstPath]);
    } else {
      console.log(`⚠️ Kept user-modified ${relPath} (use --force to remove)`);
    }
  }
  // Disconnect hooks before deleting their runtime. Keep the manifest until cleanup succeeds.
  if (hookChange) {
    if (Object.keys(hookChange).length) {
      atomicWrite(hooksPath, JSON.stringify(hookChange, null, 2) + '\n', { root: realTargetRoot });
    } else if (!dryRun) {
      fs.rmSync(hooksPath);
    }
    console.log(`${dryRun ? '[dry-run] ' : ''}🔄 Removed AAC groups from .agents/hooks.json`);
  }
  for (const [relPath, dstPath] of remove) {
    if (!dryRun) {
      inspectInstallFile(realTargetRoot, dstPath);
      fs.rmSync(dstPath, { force: true });
      fs.rmSync(`${dstPath}.aac-new`, { force: true });
    }
    console.log(`${dryRun ? '[dry-run] ' : ''}🗑️ Removed ${relPath}`);
  }
  if (!dryRun) fs.rmSync(manifestPath, { force: true });
  console.log('✅ Uninstall complete (CONTEXT.md, .agents/memory/, and user modifications preserved).');
}

function isWithinRealRoot(realRoot, targetPath) {
  try {
    const resolved = fs.realpathSync.native(targetPath);
    return !isRelOutside(realRoot, resolved);
  } catch {
    return false;
  }
}

function redactOutput(raw) {
  return policy.redactText(String(raw || ''))
    .replace(/\bBearer\s+[A-Za-z0-9._~+/=-]+/gi, 'Bearer <REDACTED>')
    .replace(/\bBasic\s+[A-Za-z0-9+/=]{12,}/gi, 'Basic <REDACTED>')
    .replace(/((?:password|token|secret|api[_-]?key)\s*[:=]\s*["']?)[^\s"'&]+/gi, '$1<REDACTED>')
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '')
    .slice(0, 400);
}

function readHeaderSafe(filePath, realRoot, maxBytes = 4096) {
  if (!isWithinRealRoot(realRoot, filePath)) return null;
  let fd;
  try {
    const st = fs.lstatSync(filePath);
    if (!st.isFile()) return null;
    const flags = fs.constants.O_RDONLY | (fs.constants.O_NOFOLLOW ?? 0) | (fs.constants.O_NONBLOCK ?? 0);
    fd = fs.openSync(filePath, flags);
    const fst = fs.fstatSync(fd);
    if (!fst.isFile()) return null;
    const buf = Buffer.alloc(maxBytes);
    const n = fs.readSync(fd, buf, 0, maxBytes, 0);
    return buf.toString('utf8', 0, n);
  } finally {
    if (fd !== undefined) {
      try { fs.closeSync(fd); } catch { /* ignore close error */ }
    }
  }
}

function checkDoctorMarkdownLinks(realRoot) {
  const MAX_FILES = 500;
  const MAX_MD_BYTES = 262144;
  const scanRoots = ['docs', '.agents/memory'];
  const broken = [];
  const escaped = [];
  let scanned = 0;
  let truncated = false;

  const walk = (dir) => {
    if (scanned >= MAX_FILES) {
      truncated = true;
      return;
    }
    if (!fs.existsSync(dir)) return;
    if (!isWithinRealRoot(realRoot, dir)) {
      escaped.push(path.relative(realRoot, dir).replace(/\\/g, '/'));
      return;
    }
    let entries;
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      if (scanned >= MAX_FILES) {
        truncated = true;
        break;
      }
      const full = path.join(dir, entry.name);
      if (entry.name === 'node_modules' || entry.name === '.git') continue;
      if (entry.isSymbolicLink()) {
        if (!isWithinRealRoot(realRoot, full)) {
          escaped.push(path.relative(realRoot, full).replace(/\\/g, '/'));
        }
        continue;
      }
      if (entry.isDirectory()) {
        walk(full);
      } else if (entry.isFile() && entry.name.endsWith('.md')) {
        scanned += 1;
        let st;
        try {
          st = fs.lstatSync(full);
        } catch {
          continue;
        }
        if (!st.isFile() || st.size > MAX_MD_BYTES) continue;
        const content = fs.readFileSync(full, 'utf8')
          .replace(/```[\s\S]*?```/g, '')
          .replace(/~~~[\s\S]*?~~~/g, '')
          .replace(/`[^`\n]+`/g, '');
        const relFile = path.relative(realRoot, full).replace(/\\/g, '/');
        for (const match of content.matchAll(/\]\(([^)\s]+)\)/g)) {
          const href = match[1];
          if (/^(https?:|mailto:|#|file:|conversation:)/i.test(href)) continue;
          const rawPart = href.split('#')[0].split('?')[0];
          if (!rawPart || /[<>{*]/.test(rawPart)) continue;
          let targetPart = rawPart;
          try {
            targetPart = decodeURIComponent(rawPart);
          } catch {
            broken.push(`${relFile} -> ${href}`);
            continue;
          }
          if (targetPart.includes('\0')) {
            escaped.push(`${relFile} -> ${escapeControl(href)}`);
            continue;
          }
          const resolved = path.resolve(path.dirname(full), targetPart);
          if (isRelOutside(realRoot, resolved)) {
            escaped.push(`${relFile} -> ${href}`);
            continue;
          }
          const targetStat = fs.lstatSync(resolved, { throwIfNoEntry: false });
          if (!targetStat) {
            broken.push(`${relFile} -> ${href}`);
            continue;
          }
          if (!isWithinRealRoot(realRoot, resolved)) {
            escaped.push(`${relFile} -> ${href}`);
          }
        }
      }
    }
  };

  for (const rel of scanRoots) walk(path.join(realRoot, rel));

  if (escaped.length > 0) {
    return {
      id: 'markdown-links',
      status: 'fail',
      message: `Symlink or path escape detected in docs/ or .agents/memory/: ${escaped.slice(0, 5).join(', ')}${escaped.length > 5 ? ` (+${escaped.length - 5} more)` : ''}.`,
      remediation: 'Replace escaping symlinks or relative links with paths contained inside the repository root.',
    };
  }
  if (broken.length > 0) {
    return {
      id: 'markdown-links',
      status: 'fail',
      message: `Found ${broken.length} broken relative markdown link(s): ${broken.slice(0, 5).join(', ')}${broken.length > 5 ? ` (+${broken.length - 5} more)` : ''}.`,
      remediation: 'Fix or remove stale relative links in docs/ and .agents/memory/.',
    };
  }
  if (truncated) {
    return {
      id: 'markdown-links',
      status: 'warn',
      message: `Scanned first ${scanned} markdown file(s) (cap ${MAX_FILES} reached); remaining files were not checked.`,
      remediation: 'Run a full link checker in CI for large docs trees.',
    };
  }
  return {
    id: 'markdown-links',
    status: 'pass',
    message: `Scanned ${scanned} markdown file(s) in docs/ and .agents/memory/ with zero broken links.`,
  };
}

function quoteWinArg(arg) {
  const s = String(arg);
  if (!/[\s"&|<>^%()]/.test(s)) return s;
  return `"${s.replace(/(\\*)"/g, '$1$1\\"').replace(/(\\+)$/, '$1$1')}"`;
}

function scrubbedEnv() {
  const env = { ...process.env };
  for (const key of Object.keys(env)) {
    if (/^(?:NPM_TOKEN|GH_TOKEN|GITHUB_TOKEN|GITHUB_PERSONAL_ACCESS_TOKEN|GH_PAT|OPENAI_API_KEY|ANTHROPIC_API_KEY|AWS_SECRET_ACCESS_KEY|AWS_SESSION_TOKEN)$/i.test(key)) {
      delete env[key];
    }
  }
  return env;
}

function runDoctor() {
  const checks = [];
  const finish = (code, report) => {
    if (asJson) {
      console.log(JSON.stringify(report, null, 2));
    } else {
      console.log(`AAC Doctor v${VERSION} — ${report.targetDir}`);
      for (const c of report.checks) {
        const icon = c.status === 'pass' ? '✔' : c.status === 'warn' ? '⚠️' : '❌';
        console.log(`  ${icon} [${c.status.toUpperCase()}] ${c.id}: ${c.message}`);
        if (c.remediation && c.status !== 'pass') console.log(`      Remediation: ${c.remediation}`);
      }
      console.log(`Result: ${report.status.toUpperCase()}${strict ? ' (strict)' : ''}`);
    }
    process.exitCode = code;
  };

  let targetOk = false;
  try {
    targetOk = fs.existsSync(targetDir) && fs.statSync(targetDir).isDirectory();
  } catch {
    targetOk = false;
  }
  if (!targetOk) {
    finish(1, {
      ok: false,
      status: 'fail',
      targetDir,
      checks: [{
        id: 'target',
        status: 'fail',
        message: `Target directory not found or unreadable: ${escapeControl(targetDir)}`,
        remediation: 'Pass a valid readable repository directory via --target <dir>.',
      }],
    });
    return;
  }

  const realTargetRoot = fs.realpathSync.native(targetDir);
  const isSelfRepo = realTargetRoot === fs.realpathSync.native(packageRoot);

  // 1. Manifest integrity
  const manifestPath = path.join(realTargetRoot, '.agents', '.aac-manifest.json');
  const manifestLstat = fs.lstatSync(manifestPath, { throwIfNoEntry: false });
  if (!manifestLstat) {
    if (isSelfRepo) {
      checks.push({ id: 'manifest', status: 'pass', message: 'AAC source repository (no .aac-manifest.json required).' });
    } else {
      checks.push({
        id: 'manifest',
        status: 'warn',
        message: 'Missing .agents/.aac-manifest.json (AAC not initialized in this directory).',
        remediation: 'Run npx @rafaelghif/aac-core init --target <dir>.',
      });
    }
  } else if (manifestLstat.isSymbolicLink() || !isWithinRealRoot(realTargetRoot, manifestPath)) {
    checks.push({
      id: 'manifest',
      status: 'fail',
      message: '.agents/.aac-manifest.json escapes the target directory via symlink.',
      remediation: 'Replace the symlink with a regular manifest file inside .agents/.',
    });
  } else {
    try {
      const manifest = readJsonObjectSafe(manifestPath);
      if (!manifest.files || typeof manifest.files !== 'object' || Array.isArray(manifest.files)) {
        throw new Error('Expected an object with a files map');
      }
      const badEntries = [];
      const missingOrInvalid = [];
      const modified = [];
      for (const [relPath, recordedHash] of Object.entries(manifest.files)) {
        const dstPath = resolveManagedPath(realTargetRoot, relPath);
        if (!dstPath) {
          badEntries.push(escapeControl(relPath));
          continue;
        }
        const fileStat = fs.lstatSync(dstPath, { throwIfNoEntry: false });
        if (!fileStat) {
          missingOrInvalid.push(`missing:${escapeControl(relPath)}`);
          continue;
        }
        if (fileStat.isSymbolicLink() || !isWithinRealRoot(realTargetRoot, dstPath)) {
          badEntries.push(`escape:${escapeControl(relPath)}`);
          continue;
        }
        if (!fileStat.isFile()) {
          missingOrInvalid.push(`non-file:${escapeControl(relPath)}`);
          continue;
        }
        if (sha256(readBounded(dstPath, MAX_JSON_BYTES * 2)) !== recordedHash) {
          const hasPending = fs.existsSync(`${dstPath}.aac-new`);
          modified.push(`${escapeControl(relPath)}${hasPending ? ' (*.aac-new pending)' : ''}`);
        }
      }
      if (badEntries.length > 0) {
        checks.push({
          id: 'manifest',
          status: 'fail',
          message: `Unsafe manifest entries: ${badEntries.slice(0, 5).join(', ')}.`,
          remediation: 'Restore a clean .agents/.aac-manifest.json or re-run npx @rafaelghif/aac-core init --force.',
        });
      } else if (missingOrInvalid.length > 0) {
        checks.push({
          id: 'manifest',
          status: 'fail',
          message: `Manifest integrity failure on ${missingOrInvalid.length} file(s): ${missingOrInvalid.slice(0, 5).join(', ')}${missingOrInvalid.length > 5 ? ` (+${missingOrInvalid.length - 5} more)` : ''}.`,
          remediation: 'Run npx @rafaelghif/aac-core upgrade --target <dir> --force to restore missing managed files.',
        });
      } else if (modified.length > 0) {
        checks.push({
          id: 'manifest',
          status: 'warn',
          message: `Local customization detected on ${modified.length} managed file(s): ${modified.slice(0, 5).join(', ')}${modified.length > 5 ? ` (+${modified.length - 5} more)` : ''}.`,
          remediation: 'Review sibling *.aac-new files and merge updates, or re-run upgrade --force to reset managed files.',
        });
      } else {
        checks.push({
          id: 'manifest',
          status: 'pass',
          message: `Manifest v${manifest.version || 'unknown'} verified (${Object.keys(manifest.files).length} file(s)).`,
        });
      }
    } catch (err) {
      checks.push({
        id: 'manifest',
        status: 'fail',
        message: `Malformed .agents/.aac-manifest.json (${escapeControl(err.message)}).`,
        remediation: 'Restore or re-run npx @rafaelghif/aac-core init --force.',
      });
    }
  }

  if (manifestLstat || isSelfRepo) {
    try {
      const hooksPath = path.join(realTargetRoot, hooksRel);
      if (!inspectInstallFile(realTargetRoot, hooksPath)) throw new Error('Missing .agents/hooks.json.');
      const hooks = readJsonObjectSafe(hooksPath);
      const review = [];
      for (const [name, upstream] of Object.entries(loadPackagedHooks())) {
        const status = managedHookStatus(name, hooks[name], upstream);
        if (status === 'invalid') throw new Error(`Missing or invalid AAC hook group: ${name}.`);
        if (status !== 'current') review.push(name);
      }
      if (!inspectInstallFile(realTargetRoot, path.join(realTargetRoot, '.agents', 'run-hook.cjs'))) {
        throw new Error('Missing .agents/run-hook.cjs.');
      }
      checks.push(review.length
        ? { id: 'hooks', status: 'warn', message: `Review customized or legacy AAC hook groups: ${review.join(', ')}.`, remediation: 'Run upgrade and review any .agents/hooks.json.aac-new changes.' }
        : { id: 'hooks', status: 'pass', message: 'AAC hook groups and their entry point are installed.' });
    } catch (error) {
      checks.push({ id: 'hooks', status: 'fail', message: redactOutput(error.message), remediation: 'Restore .agents/hooks.json or repair the AAC install and re-run doctor.' });
    }
  }

  // 2. CONTEXT.md presence / unindexed placeholder check
  const contextPath = path.join(realTargetRoot, 'CONTEXT.md');
  const contextLstat = fs.lstatSync(contextPath, { throwIfNoEntry: false });
  if (!contextLstat) {
    checks.push({
      id: 'context',
      status: 'warn',
      message: 'Missing CONTEXT.md.',
      remediation: 'Run /index-project to index this repository.',
    });
  } else if (contextLstat.isSymbolicLink() || !isWithinRealRoot(realTargetRoot, contextPath)) {
    checks.push({
      id: 'context',
      status: 'fail',
      message: 'CONTEXT.md escapes the target directory via symlink.',
      remediation: 'Replace CONTEXT.md with a regular file inside the repository root.',
    });
  } else {
    const header = readHeaderSafe(contextPath, realTargetRoot) || '';
    if (/_\[(?:To be indexed|exact )/i.test(header)) {
      checks.push({
        id: 'context',
        status: 'warn',
        message: 'CONTEXT.md still contains unindexed template placeholders.',
        remediation: 'Run /index-project to populate CONTEXT.md.',
      });
    } else {
      checks.push({ id: 'context', status: 'pass', message: 'CONTEXT.md is present and indexed.' });
    }
  }

  // 3. CODEMAP.md drift check via scan-repo.mjs --check-stale (shell: false)
  const scanScript = path.join(packageRoot, '.agents', 'skills', 'index-project', 'scripts', 'scan-repo.mjs');
  const codemapPath = path.join(realTargetRoot, '.agents', 'memory', 'CODEMAP.md');
  const codemapLstat = fs.lstatSync(codemapPath, { throwIfNoEntry: false });
  if (codemapLstat && (codemapLstat.isSymbolicLink() || !isWithinRealRoot(realTargetRoot, codemapPath))) {
    checks.push({
      id: 'codemap',
      status: 'fail',
      message: '.agents/memory/CODEMAP.md escapes the target directory via symlink.',
      remediation: 'Remove the symlink and run node .agents/skills/index-project/scripts/scan-repo.mjs --write-codemap.',
    });
  } else {
    const scanRes = spawnSync(process.execPath, [scanScript, '--root', realTargetRoot, '--check-stale'], {
      encoding: 'utf8',
      shell: false,
      timeout: 10000,
    });
    if (scanRes.error) {
      checks.push({
        id: 'codemap',
        status: 'fail',
        message: `CODEMAP check failed to execute (${redactOutput(scanRes.error.message)}).`,
        remediation: 'Verify Node.js runtime and run node .agents/skills/index-project/scripts/scan-repo.mjs --check-stale.',
      });
    } else if (scanRes.status === 0) {
      checks.push({ id: 'codemap', status: 'pass', message: 'CODEMAP.md is fresh.' });
    } else if (scanRes.status === 2) {
      const detail = redactOutput((scanRes.stdout || scanRes.stderr || '').trim().split(/\r?\n/)[0] || 'CODEMAP.md is missing or stale.');
      checks.push({
        id: 'codemap',
        status: 'warn',
        message: detail,
        remediation: 'Run node .agents/skills/index-project/scripts/scan-repo.mjs --write-codemap.',
      });
    } else {
      const detail = redactOutput((scanRes.stderr || scanRes.stdout || '').trim().split(/\r?\n/)[0] || `scan-repo exited ${scanRes.status}`);
      checks.push({
        id: 'codemap',
        status: 'fail',
        message: `CODEMAP check error: ${detail}`,
        remediation: 'Inspect symlink safety and run node .agents/skills/index-project/scripts/scan-repo.mjs --check-stale.',
      });
    }
  }

  // 4. .agents/harness.json v1/v2 validation
  let harnessCfg = null;
  const harnessPath = path.join(realTargetRoot, '.agents', 'harness.json');
  const harnessLstat = fs.lstatSync(harnessPath, { throwIfNoEntry: false });
  if (harnessLstat && (harnessLstat.isSymbolicLink() || !isWithinRealRoot(realTargetRoot, harnessPath))) {
    checks.push({
      id: 'harness-config',
      status: 'fail',
      message: '.agents/harness.json escapes the target directory via symlink.',
      remediation: 'Replace .agents/harness.json with a regular file inside .agents/.',
    });
  } else {
    try {
      const { loadHarnessConfig } = require(path.join(packageRoot, '.agents', 'harness-config.cjs'));
      harnessCfg = loadHarnessConfig(realTargetRoot);
      if (harnessLstat) {
        checks.push({
          id: 'harness-config',
          status: 'pass',
          message: `.agents/harness.json v${harnessCfg.version} is valid.`,
        });
      } else {
        checks.push({
          id: 'harness-config',
          status: 'pass',
          message: 'No .agents/harness.json found (using warn-first defaults).',
        });
      }
    } catch (err) {
      checks.push({
        id: 'harness-config',
        status: 'fail',
        message: redactOutput(err.message),
        remediation: 'Fix .agents/harness.json or copy a preset from .agents/harness-presets/.',
      });
    }
  }

  // 5. Broken relative markdown links in docs/ and .agents/memory/
  checks.push(checkDoctorMarkdownLinks(realTargetRoot));

  // 6. initCommand status (NEVER execute without explicit --run-init)
  const initCmd = harnessCfg && harnessCfg.initCommand ? harnessCfg.initCommand : null;
  if (!initCmd) {
    checks.push({ id: 'init-command', status: 'pass', message: 'No initCommand configured.' });
  } else if (!runInit) {
    checks.push({
      id: 'init-command',
      status: 'pass',
      message: `initCommand is configured (${initCmd.command.length} arg(s)); skipped (pass --run-init to execute — only in trusted repos).`,
      remediation: 'Run npx @rafaelghif/aac-core doctor --target <dir> --run-init to execute.',
    });
  } else {
    const isWin = process.platform === 'win32';
    const useWinShell = isWin && !(path.isAbsolute(initCmd.command[0]) && /\.(?:exe|com)$/i.test(initCmd.command[0])) && initCmd.command[0] !== process.execPath;
    const execRes = useWinShell
      ? spawnSync(initCmd.command.map(quoteWinArg).join(' '), [], {
        cwd: realTargetRoot,
        env: scrubbedEnv(),
        shell: true,
        timeout: initCmd.timeoutMs || 15000,
        encoding: 'utf8',
        maxBuffer: 256 * 1024,
      })
      : spawnSync(initCmd.command[0], initCmd.command.slice(1), {
        cwd: realTargetRoot,
        env: scrubbedEnv(),
        shell: false,
        timeout: initCmd.timeoutMs || 15000,
        encoding: 'utf8',
        maxBuffer: 256 * 1024,
      });
    if (execRes.error) {
      checks.push({
        id: 'init-command',
        status: 'fail',
        message: `initCommand failed to run (${redactOutput(execRes.error.message)}).`,
        remediation: 'Verify initCommand executable exists and completes within timeoutMs.',
      });
    } else if (execRes.status === 0) {
      checks.push({ id: 'init-command', status: 'pass', message: 'initCommand executed successfully (exit 0).' });
    } else {
      const detail = redactOutput((execRes.stderr || execRes.stdout || '').trim().split(/\r?\n/)[0] || '');
      checks.push({
        id: 'init-command',
        status: 'fail',
        message: `initCommand exited ${execRes.status}${detail ? `: ${detail}` : '.'}`,
        remediation: 'Fix the failing initCommand and re-run with --run-init.',
      });
    }
  }

  const hasFail = checks.some((c) => c.status === 'fail');
  const hasWarn = checks.some((c) => c.status === 'warn');
  const overallStatus = hasFail ? 'fail' : hasWarn ? 'warn' : 'pass';
  const ok = !(hasFail || (strict && hasWarn));
  finish(ok ? 0 : 1, { ok, status: overallStatus, targetDir: realTargetRoot, checks });
}

if (cmd === 'init' || cmd === 'upgrade' || cmd === 'uninstall') {
  try {
    withInstallLocks(cmd === 'uninstall' ? runUninstall : runInstallOrUpgrade);
  } catch (err) {
    console.error(`❌ Aborting: ${escapeControl(err.message)}`);
    process.exitCode = 1;
  }
}
else if (cmd === 'doctor') runDoctor();
else if (cmd === 'version') console.log(VERSION);
else {
  console.log(`AAC (Antigravity Agent Core) CLI v${VERSION}
Usage:
  npx @rafaelghif/aac-core init [--target <dir>] [--force] [--dry-run] [--with-sidecar --project-id <id>]
  npx @rafaelghif/aac-core upgrade [--target <dir>] [--force] [--dry-run] [--with-sidecar --project-id <id>]
  npx @rafaelghif/aac-core uninstall [--target <dir>] [--force] [--dry-run]
  npx @rafaelghif/aac-core doctor [--target <dir>] [--strict] [--json] [--run-init]
  npx @rafaelghif/aac-core --version`);
}
