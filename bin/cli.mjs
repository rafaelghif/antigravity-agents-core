#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const VERSION = '6.8.0';
const packageRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);

let cmd = 'help';
let targetDir = process.cwd();
let force = false;
let dryRun = false;
let withSidecar = false;
let strict = false;
let asJson = false;
let runInit = false;
let projectId = process.env.AAC_PROJECT_ID || '';

for (let i = 0; i < args.length; i++) {
  const a = args[i];
  if (a === 'init' || a === 'upgrade' || a === 'uninstall' || a === 'doctor' || a === 'help') cmd = a;
  else if (a === '--help' || a === '-h') cmd = 'help';
  else if (a === '--version' || a === '-v') cmd = 'version';
  else if (a === '--force' || a === '-f') force = true;
  else if (a === '--dry-run') dryRun = true;
  else if (a === '--with-sidecar') withSidecar = true;
  else if (a === '--strict') strict = true;
  else if (a === '--json') asJson = true;
  else if (a === '--run-init') runInit = true;
  else if (a === '--project-id' && args[i + 1]) projectId = args[++i];
  else if (a.startsWith('--project-id=')) projectId = a.slice('--project-id='.length);
  else if (a === '--target' && args[i + 1]) targetDir = path.resolve(args[++i]);
  else if (a.startsWith('--target=')) targetDir = path.resolve(a.slice('--target='.length));
  else if (a.startsWith('-')) {
    console.error(`❌ Unknown flag: ${a}`);
    process.exit(1);
  }
  else {
    console.error(`❌ Unknown argument: ${a}`);
    process.exit(1);
  }
}

const sha256 = (buf) => crypto.createHash('sha256').update(buf).digest('hex');

function atomicWrite(filePath, content) {
  if (dryRun) return;
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const tmp = `${filePath}.${process.pid}.tmp`;
  const fd = fs.openSync(tmp, 'wx');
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
]);

// The manifest is user-writable and therefore untrusted: only AAC-managed paths inside the target
// repository may be deleted. Anything else (absolute paths, `..` escapes, repo source files) is skipped.
function resolveManagedPath(rootDir, relPath) {
  if (typeof relPath !== 'string' || relPath.length === 0 || relPath.includes('\0')) return null;
  const normalized = relPath.replace(/\\/g, '/');
  if (normalized.split('/').some((segment) => segment === '..' || segment === '.')) return null;
  const isManaged = MANAGED_FILES.has(normalized) || MANAGED_PREFIXES.some((prefix) => normalized.startsWith(prefix));
  if (!isManaged) return null;
  const root = path.resolve(rootDir);
  const resolved = path.resolve(root, normalized);
  if (resolved !== root && !resolved.startsWith(root + path.sep)) return null;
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

function backupFile(dstPath, relPath, backupRoot) {
  if (dryRun || !fs.existsSync(dstPath)) return;
  const bPath = path.join(backupRoot, relPath);
  fs.mkdirSync(path.dirname(bPath), { recursive: true });
  fs.copyFileSync(dstPath, bPath);
}

function mergeHooks(srcPath, dstPath, backupRoot) {
  const srcRaw = fs.readFileSync(srcPath, 'utf8');
  if (!fs.existsSync(dstPath)) {
    console.log(`${dryRun ? '[dry-run] ' : ''}✔ Installed .agents/hooks.json`);
    atomicWrite(dstPath, srcRaw);
    return;
  }
  let dst;
  try {
    dst = JSON.parse(fs.readFileSync(dstPath, 'utf8'));
    if (!dst || typeof dst !== 'object' || Array.isArray(dst)) throw new Error('Top-level JSON must be an object');
  } catch (err) {
    backupFile(dstPath, '.agents/hooks.json', backupRoot);
    console.error(`❌ Aborting: existing .agents/hooks.json is malformed (${err.message}). Backed up to ${backupRoot}.`);
    process.exit(1);
  }
  const src = JSON.parse(srcRaw);
  const merged = { ...dst };
  for (const [k, v] of Object.entries(src)) {
    merged[k] = merged[k] && typeof merged[k].enabled === 'boolean' ? { ...v, enabled: merged[k].enabled } : v;
  }
  const nextRaw = JSON.stringify(merged, null, 2) + '\n';
  if (nextRaw === JSON.stringify(dst, null, 2) + '\n') return;
  backupFile(dstPath, '.agents/hooks.json', backupRoot);
  atomicWrite(dstPath, nextRaw);
  console.log(`${dryRun ? '[dry-run] ' : ''}🔄 Merged .agents/hooks.json (preserved custom hooks & toggles)`);
}

function configureSidecar() {
  if (!projectId || !projectId.trim()) {
    console.error('❌ --with-sidecar requires --project-id <id> (or AAC_PROJECT_ID) because Antigravity App sidecars need a projectId in ~/.gemini/config/config.json.');
    process.exit(1);
  }
  projectId = projectId.trim();
  const home = process.env.HOME || os.homedir();
  const sidecarDst = path.join(home, '.gemini', 'config', 'sidecars', 'repo-health', 'sidecar.json');
  const configPath = path.join(home, '.gemini', 'config', 'config.json');
  const sidecarSrc = fs.readFileSync(path.join(packageRoot, '.agents', 'sidecars', 'repo-health', 'sidecar.json'), 'utf8');
  atomicWrite(sidecarDst, sidecarSrc);

  let cfg = {};
  if (fs.existsSync(configPath)) {
    try {
      cfg = JSON.parse(fs.readFileSync(configPath, 'utf8'));
      if (!cfg || typeof cfg !== 'object' || Array.isArray(cfg)) throw new Error('Top-level JSON must be an object');
    } catch (err) {
      const stamp = new Date().toISOString().replace(/[:.]/g, '-');
      const backupPath = `${configPath}.aac-backup-${stamp}`;
      if (!dryRun) fs.copyFileSync(configPath, backupPath);
      console.error(`❌ Aborting: existing ${configPath} is malformed (${err.message}). Backed up to ${backupPath}.`);
      process.exit(1);
    }
  }
  cfg.sidecars = cfg.sidecars && typeof cfg.sidecars === 'object' ? cfg.sidecars : {};
  cfg.sidecars['repo-health'] = { enabled: true, projectId };
  atomicWrite(configPath, JSON.stringify(cfg, null, 2) + '\n');
  console.log(`${dryRun ? '[dry-run] ' : ''}✅ Installed & enabled sidecar (projectId: ${projectId}) in ${configPath}`);
}

function runInstallOrUpgrade() {
  if (withSidecar) configureSidecar();
  if (!dryRun) fs.mkdirSync(targetDir, { recursive: true });
  if (path.resolve(targetDir) === packageRoot) {
    console.log('ℹ️ Target directory is the AAC source repository itself.');
    return;
  }

  const manifestPath = path.join(targetDir, '.agents', '.aac-manifest.json');
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const backupRoot = path.join(targetDir, '.scratch', 'backups', stamp);
  let prevManifest = { version: VERSION, files: {} };
  if (fs.existsSync(manifestPath)) {
    try {
      prevManifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
      if (!prevManifest || typeof prevManifest !== 'object' || !prevManifest.files || typeof prevManifest.files !== 'object') {
        throw new Error('Expected an object with a files map');
      }
    } catch (err) {
      backupFile(manifestPath, '.agents/.aac-manifest.json', backupRoot);
      console.error(`❌ Aborting: existing .agents/.aac-manifest.json is malformed (${err.message}). Backed up to ${backupRoot}.`);
      process.exit(1);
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
    const dstPath = path.join(targetDir, relPath);
    const srcBuf = fs.readFileSync(srcPath);
    const srcHash = sha256(srcBuf);

    if (!fs.existsSync(dstPath)) {
      atomicWrite(dstPath, srcBuf);
      nextManifest.files[relPath] = srcHash;
      console.log(`${dryRun ? '[dry-run] ' : ''}✔ Installed ${relPath}`);
      continue;
    }

    const dstBuf = fs.readFileSync(dstPath);
    const dstHash = sha256(dstBuf);
    if (dstHash === srcHash) {
      nextManifest.files[relPath] = srcHash;
      continue;
    }

    const wasUnmodifiedManaged = prevManifest.files[relPath] && prevManifest.files[relPath] === dstHash;
    if (wasUnmodifiedManaged || force) {
      backupFile(dstPath, relPath, backupRoot);
      atomicWrite(dstPath, srcBuf);
      nextManifest.files[relPath] = srcHash;
      console.log(`${dryRun ? '[dry-run] ' : ''}✔ Updated ${relPath}`);
    } else {
      backupFile(dstPath, relPath, backupRoot);
      atomicWrite(`${dstPath}.aac-new`, srcBuf);
      console.log(`${dryRun ? '[dry-run] ' : ''}⚠️ Preserved user-modified ${relPath} (wrote incoming update to ${relPath}.aac-new)`);
    }
  }

  // Prune deprecated upstream files on upgrade (only if unmodified or --force)
  if (cmd === 'upgrade') {
    const managedSet = new Set(managedRelPaths);
    for (const [prevRel, prevHash] of Object.entries(prevManifest.files || {})) {
      if (managedSet.has(prevRel)) continue;
      const obsoletePath = resolveManagedPath(targetDir, prevRel);
      if (!obsoletePath || !fs.existsSync(obsoletePath)) {
        delete nextManifest.files[prevRel];
        continue;
      }
      const stat = fs.lstatSync(obsoletePath);
      if (!stat.isFile() && !stat.isSymbolicLink()) continue;
      const curHash = sha256(fs.readFileSync(obsoletePath));
      if (curHash === prevHash || force) {
        backupFile(obsoletePath, prevRel, backupRoot);
        if (!dryRun) fs.rmSync(obsoletePath, { force: true });
        delete nextManifest.files[prevRel];
        console.log(`${dryRun ? '[dry-run] ' : ''}🗑️ Removed deprecated ${prevRel}`);
      } else {
        console.log(`⚠️ Kept user-modified deprecated file ${prevRel}`);
      }
    }
  }

  mergeHooks(path.join(packageRoot, '.agents', 'hooks.json'), path.join(targetDir, '.agents', 'hooks.json'), backupRoot);

  const dstContext = path.join(targetDir, 'CONTEXT.md');
  if (!fs.existsSync(dstContext)) {
    const contextTemplatePath = path.join(packageRoot, '.agents', 'skills', 'index-project', 'resources', 'context-template.md');
    if (!fs.existsSync(contextTemplatePath)) {
      console.error(`❌ Aborting: missing clean CONTEXT.md template at ${contextTemplatePath}. Refusing to copy AAC's own CONTEXT.md into target repository.`);
      process.exit(1);
    }
    atomicWrite(dstContext, fs.readFileSync(contextTemplatePath));
    console.log(`${dryRun ? '[dry-run] ' : ''}✔ Created clean CONTEXT.md template (run /index-project to index this repository)`);
  } else {
    console.log('🔒 Preserved user-defined CONTEXT.md');
  }

  const scratchKeep = path.join(targetDir, '.scratch', '.gitkeep');
  if (!fs.existsSync(scratchKeep)) atomicWrite(scratchKeep, '# Ephemeral scratchpad\n');

  const gitignore = path.join(targetDir, '.gitignore');
  const existingIgnore = fs.existsSync(gitignore) ? fs.readFileSync(gitignore, 'utf8') : '';
  if (!/^\.scratch\/\*?$/m.test(existingIgnore)) {
    atomicWrite(gitignore, `${existingIgnore.trimEnd()}\n\n# Antigravity Ephemeral State & Secrets\n.scratch/*\n!.scratch/.gitkeep\n.agents/mcp_config.json\n.agents/mcp.env\n`.trimStart());
  }

  atomicWrite(manifestPath, JSON.stringify(nextManifest, null, 2) + '\n');
  console.log(`✅ AAC v${VERSION} ${cmd} complete.`);
}

function runUninstall() {
  const manifestPath = path.join(targetDir, '.agents', '.aac-manifest.json');
  if (!fs.existsSync(manifestPath)) {
    console.error('❌ No .agents/.aac-manifest.json found in target directory.');
    process.exit(1);
  }
  let manifest;
  try {
    manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    if (!manifest || typeof manifest !== 'object' || !manifest.files || typeof manifest.files !== 'object') {
      throw new Error('Expected an object with a files map');
    }
  } catch (err) {
    console.error(`❌ Aborting: .agents/.aac-manifest.json is malformed (${err.message}). Fix or restore it before uninstalling.`);
    process.exit(1);
  }
  for (const [relPath, recordedHash] of Object.entries(manifest.files || {})) {
    const dstPath = resolveManagedPath(targetDir, relPath);
    if (!dstPath) {
      console.error(`⚠️ Skipped unsafe manifest entry: ${String(relPath)} (not an AAC-managed path inside the target directory)`);
      continue;
    }
    if (!fs.existsSync(dstPath)) continue;
    const stat = fs.lstatSync(dstPath);
    if (!stat.isFile() && !stat.isSymbolicLink()) {
      console.error(`⚠️ Skipped non-file manifest entry: ${relPath}`);
      continue;
    }
    const currentHash = sha256(fs.readFileSync(dstPath));
    if (currentHash === recordedHash || force) {
      if (!dryRun) fs.rmSync(dstPath, { force: true });
      console.log(`${dryRun ? '[dry-run] ' : ''}🗑️ Removed ${relPath}`);
    } else {
      console.log(`⚠️ Kept user-modified ${relPath} (use --force to remove)`);
    }
  }
  // Remove AAC-managed hook entries so uninstall never leaves dangling fail-closed hooks.
  const hooksPath = path.join(targetDir, '.agents', 'hooks.json');
  if (fs.existsSync(hooksPath)) {
    try {
      const dstHooks = JSON.parse(fs.readFileSync(hooksPath, 'utf8'));
      const srcHooks = JSON.parse(fs.readFileSync(path.join(packageRoot, '.agents', 'hooks.json'), 'utf8'));
      if (dstHooks && typeof dstHooks === 'object' && !Array.isArray(dstHooks)) {
        const nextHooks = { ...dstHooks };
        let removedCount = 0;
        for (const key of Object.keys(srcHooks)) {
          if (key in nextHooks) {
            delete nextHooks[key];
            removedCount++;
          }
        }
        if (removedCount > 0) {
          if (Object.keys(nextHooks).length === 0) {
            if (!dryRun) fs.rmSync(hooksPath, { force: true });
            console.log(`${dryRun ? '[dry-run] ' : ''}🗑️ Removed .agents/hooks.json (${removedCount} AAC hook(s))`);
          } else {
            atomicWrite(hooksPath, JSON.stringify(nextHooks, null, 2) + '\n');
            console.log(`${dryRun ? '[dry-run] ' : ''}🔄 Removed ${removedCount} AAC hook(s) from .agents/hooks.json (preserved custom hooks)`);
          }
        }
      }
    } catch (err) {
      console.error(`⚠️ Could not clean .agents/hooks.json (${err.message}); remove AAC hook entries manually.`);
    }
  }
  if (!dryRun) fs.rmSync(manifestPath, { force: true });
  console.log('✅ Uninstall complete (CONTEXT.md, .agents/memory/, and user modifications preserved).');
}

function isWithinRealRoot(realRoot, targetPath) {
  try {
    const resolved = fs.realpathSync.native(targetPath);
    const rel = path.relative(realRoot, resolved);
    return !rel.startsWith('..') && !path.isAbsolute(rel);
  } catch {
    return false;
  }
}

function redactOutput(raw) {
  return String(raw || '')
    .replace(/\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{16,}\b/g, '<REDACTED>')
    .replace(/\bgithub_pat_[A-Za-z0-9_]{16,}\b/g, '<REDACTED>')
    .replace(/\bsk-[A-Za-z0-9_-]{16,}\b/g, '<REDACTED>')
    .replace(/\bAKIA[0-9A-Z]{16}\b/g, '<REDACTED>')
    .replace(/\bBearer\s+[A-Za-z0-9._~+/=-]+/gi, 'Bearer <REDACTED>')
    .replace(/((?:password|token|secret|api[_-]?key)\s*[:=]\s*["']?)[^\s"'&]+/gi, '$1<REDACTED>')
    .slice(0, 400);
}

function readHeaderSafe(filePath, realRoot, maxBytes = 4096) {
  if (!isWithinRealRoot(realRoot, filePath)) return null;
  let fd;
  try {
    fd = fs.openSync(filePath, 'r');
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

  const walk = (dir) => {
    if (scanned >= MAX_FILES || !fs.existsSync(dir)) return;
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
      if (scanned >= MAX_FILES) break;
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
        const content = fs.readFileSync(full, 'utf8').replace(/```[\s\S]*?```/g, '').replace(/~~~[\s\S]*?~~~/g, '');
        const relFile = path.relative(realRoot, full).replace(/\\/g, '/');
        for (const match of content.matchAll(/\]\(([^)\s]+)\)/g)) {
          const href = match[1];
          if (/^(https?:|mailto:|#|file:|conversation:)/i.test(href)) continue;
          const targetPart = href.split('#')[0].split('?')[0];
          if (!targetPart || /[<>{*]/.test(targetPart)) continue;
          const resolved = path.resolve(path.dirname(full), targetPart);
          const relCheck = path.relative(realRoot, resolved);
          if (relCheck.startsWith('..') || path.isAbsolute(relCheck)) {
            escaped.push(`${relFile} -> ${href}`);
            continue;
          }
          if (!fs.existsSync(resolved)) {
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
  return {
    id: 'markdown-links',
    status: 'pass',
    message: `Scanned ${scanned} markdown file(s) in docs/ and .agents/memory/ with zero broken links.`,
  };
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
    process.exit(code);
  };

  if (!fs.existsSync(targetDir) || !fs.statSync(targetDir).isDirectory()) {
    const report = {
      ok: false,
      status: 'fail',
      targetDir,
      checks: [{
        id: 'target',
        status: 'fail',
        message: `Target directory not found: ${targetDir}`,
        remediation: 'Pass a valid repository directory via --target <dir>.',
      }],
    };
    finish(1, report);
    return;
  }

  const realTargetRoot = fs.realpathSync.native(targetDir);
  const isSelfRepo = realTargetRoot === fs.realpathSync.native(packageRoot);

  // 1. Manifest integrity
  const manifestPath = path.join(realTargetRoot, '.agents', '.aac-manifest.json');
  if (!fs.existsSync(manifestPath)) {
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
  } else if (!isWithinRealRoot(realTargetRoot, manifestPath)) {
    checks.push({
      id: 'manifest',
      status: 'fail',
      message: '.agents/.aac-manifest.json escapes the target directory via symlink.',
      remediation: 'Replace the symlink with a regular manifest file inside .agents/.',
    });
  } else {
    try {
      const st = fs.lstatSync(manifestPath);
      if (!st.isFile() || st.size > 1024 * 1024) throw new Error('Manifest must be a regular file <= 1 MB');
      const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
      if (!manifest || typeof manifest !== 'object' || Array.isArray(manifest) || !manifest.files || typeof manifest.files !== 'object' || Array.isArray(manifest.files)) {
        throw new Error('Expected an object with a files map');
      }
      const badEntries = [];
      const mismatches = [];
      for (const [relPath, recordedHash] of Object.entries(manifest.files)) {
        const dstPath = resolveManagedPath(realTargetRoot, relPath);
        if (!dstPath) {
          badEntries.push(String(relPath));
          continue;
        }
        if (!fs.existsSync(dstPath)) {
          mismatches.push(`missing:${relPath}`);
          continue;
        }
        if (!isWithinRealRoot(realTargetRoot, dstPath)) {
          badEntries.push(`escape:${relPath}`);
          continue;
        }
        const fileStat = fs.lstatSync(dstPath);
        if (!fileStat.isFile()) {
          mismatches.push(`non-file:${relPath}`);
          continue;
        }
        if (sha256(fs.readFileSync(dstPath)) !== recordedHash) {
          mismatches.push(`hash:${relPath}`);
        }
      }
      if (badEntries.length > 0) {
        checks.push({
          id: 'manifest',
          status: 'fail',
          message: `Unsafe manifest entries: ${badEntries.slice(0, 5).join(', ')}.`,
          remediation: 'Restore a clean .agents/.aac-manifest.json or re-run npx @rafaelghif/aac-core init --force.',
        });
      } else if (mismatches.length > 0) {
        checks.push({
          id: 'manifest',
          status: 'fail',
          message: `Manifest integrity mismatch on ${mismatches.length} file(s): ${mismatches.slice(0, 5).join(', ')}${mismatches.length > 5 ? ` (+${mismatches.length - 5} more)` : ''}.`,
          remediation: 'Run npx @rafaelghif/aac-core upgrade --target <dir> (or --force to restore managed files).',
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
        message: `Malformed .agents/.aac-manifest.json (${err.message}).`,
        remediation: 'Restore or re-run npx @rafaelghif/aac-core init --force.',
      });
    }
  }

  // 2. CONTEXT.md presence / unindexed placeholder check
  const contextPath = path.join(realTargetRoot, 'CONTEXT.md');
  if (!fs.existsSync(contextPath)) {
    checks.push({
      id: 'context',
      status: 'warn',
      message: 'Missing CONTEXT.md.',
      remediation: 'Run /index-project to index this repository.',
    });
  } else if (!isWithinRealRoot(realTargetRoot, contextPath)) {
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
  if (fs.existsSync(codemapPath) && !isWithinRealRoot(realTargetRoot, codemapPath)) {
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
  if (fs.existsSync(harnessPath) && !isWithinRealRoot(realTargetRoot, harnessPath)) {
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
      if (fs.existsSync(harnessPath)) {
        checks.push({
          id: 'harness-config',
          status: 'pass',
          message: `.agents/harness.json v${harnessCfg.version} is valid.`,
        });
      } else {
        checks.push({
          id: 'harness-config',
          status: 'pass',
          message: 'No .agents/harness.json found (using v2 warn-first defaults).',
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
      message: `initCommand is configured (${initCmd.command.length} arg(s)); skipped (pass --run-init to execute).`,
      remediation: 'Run npx @rafaelghif/aac-core doctor --target <dir> --run-init to execute.',
    });
  } else {
    const execRes = spawnSync(initCmd.command[0], initCmd.command.slice(1), {
      cwd: realTargetRoot,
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

if (cmd === 'init' || cmd === 'upgrade') runInstallOrUpgrade();
else if (cmd === 'uninstall') runUninstall();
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
