#!/usr/bin/env node
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
if (args.includes('--help') || args.includes('-h')) {
  console.log(`scan-repo.mjs - Multi-language & monorepo reconnaissance and zero-LLM CODEMAP generator.

Usage:
  node .agents/skills/index-project/scripts/scan-repo.mjs [--root <dir>] [--json] [--codemap] [--write-codemap] [--check-stale]

Options:
  --root <dir>     Target workspace directory (defaults to current working directory)
  --json           Emit structured JSON instead of Markdown summary
  --codemap        Print bounded zero-LLM CODEMAP.md content to stdout
  --write-codemap  Atomically write bounded .agents/memory/CODEMAP.md
  --check-stale    Exit 0 if CODEMAP.md is fresh, 2 if missing or drifted, 1 on error
  --help, -h       Show this help message`);
  process.exit(0);
}

let rootDir = process.cwd();
let asJson = false;
let emitCodemap = false;
let writeCodemap = false;
let checkStale = false;
for (let i = 0; i < args.length; i++) {
  const a = args[i];
  if (a === '--json') asJson = true;
  else if (a === '--codemap') emitCodemap = true;
  else if (a === '--write-codemap') writeCodemap = true;
  else if (a === '--check-stale') checkStale = true;
  else if (a === '--root') {
    const val = args[i + 1];
    if (!val || val.startsWith('-')) {
      console.error('FAIL: --root requires a directory path.');
      process.exit(1);
    }
    rootDir = path.resolve(val);
    i++;
  } else if (a.startsWith('--root=')) {
    const val = a.slice('--root='.length);
    if (!val) {
      console.error('FAIL: --root requires a non-empty directory path.');
      process.exit(1);
    }
    rootDir = path.resolve(val);
  } else {
    console.error(`FAIL: Unknown flag: ${a}`);
    process.exit(1);
  }
}

if (!fs.existsSync(rootDir) || !fs.statSync(rootDir).isDirectory()) {
  if (checkStale && asJson) {
    console.log(JSON.stringify({ fresh: false, error: `Root directory not found: ${rootDir}` }));
  } else {
    console.error(`FAIL: Root directory not found: ${rootDir}`);
  }
  process.exit(1);
}
const realRootDir = fs.realpathSync.native(rootDir);

function isOutsideRoot(parentPath) {
  const rel = path.relative(realRootDir, parentPath);
  if (path.isAbsolute(rel)) return true;
  const checkRel = process.platform === 'win32' ? rel.toLowerCase() : rel;
  return checkRel === '..' || checkRel.startsWith(`..${path.sep}`);
}

const MAX_DEPTH = 5;
const MAX_WORKSPACES = 100;
const MAX_DIRS_VISITED = 5000;
const MAX_MANIFEST_BYTES = 1048576;
const MAX_HASH_BYTES = 16 * 1024 * 1024;
const MAX_SOURCE_BYTES = 262144;
const MAX_SOURCE_FILES_SCANNED = 300;
const MAX_SCHEMA_FILES = 128;
const DEFAULT_CODEMAP_MAX_BYTES = 18000;
const CODEMAP_REL = '.agents/memory/CODEMAP.md';
const IGNORE_DIRS = new Set([
  '.git', '.agents', 'node_modules', '.dart_tool', 'build', 'dist', '.next', '.nuxt',
  'target', 'vendor', '__pycache__', '.venv', 'venv', '.idea', '.scratch', 'coverage',
  '.turbo', '.gradle', '.pytest_cache', '.mypy_cache', '.ruff_cache', '.tox',
]);
const SOURCE_EXT_RE = /\.(?:[cm]?[jt]sx?|dart|go|py|rs)$/i;
const SCHEMA_FILE_RE = /(?:\.(?:sql|prisma|graphql|gql|proto)$|(?:^|\/)(?:openapi|swagger)\.(?:ya?ml|json)$|(?:^|\/)schema\.(?:ts|js|py|prisma|sql|graphql)$)/i;

function posixCmp(a, b) {
  return a < b ? -1 : a > b ? 1 : 0;
}

function compileGlob(pattern) {
  const norm = String(pattern || '').replace(/\\/g, '/').replace(/^\.\//, '');
  let re = '^';
  for (let i = 0; i < norm.length; i++) {
    const ch = norm[i];
    if (ch === '*') {
      if (norm[i + 1] === '*') {
        if (norm[i + 2] === '/') {
          re += '(?:.*/)?';
          i += 2;
        } else {
          re += '.*';
          i += 1;
        }
      } else {
        re += '[^/]*';
      }
    } else if (ch === '?') {
      re += '[^/]';
    } else if (/[.+^${}()|[\]\\]/.test(ch)) {
      re += `\\${ch}`;
    } else {
      re += ch;
    }
  }
  re += '$';
  return new RegExp(re);
}

const MANIFEST_CANDIDATES = [
  'package.json', 'tsconfig.json', 'pubspec.yaml', 'analysis_options.yaml',
  'go.mod', 'go.work', 'Cargo.toml', 'pyproject.toml', 'pytest.ini', 'uv.lock',
  'poetry.lock', 'requirements.txt', 'build.gradle', 'build.gradle.kts',
  'pom.xml', 'Package.swift', 'mix.exs', 'composer.json', 'Gemfile',
];

function isContainedRegularFile(filePath, maxBytes = MAX_SOURCE_BYTES) {
  try {
    const st = fs.lstatSync(filePath);
    if (!st.isFile() || st.size > maxBytes) return false;
    const realParent = fs.realpathSync.native(path.dirname(filePath));
    return !isOutsideRoot(realParent);
  } catch {
    return false;
  }
}

function readSafe(filePath, maxBytes = MAX_MANIFEST_BYTES) {
  try {
    if (!isContainedRegularFile(filePath, maxBytes)) return null;
    return fs.readFileSync(filePath, 'utf8');
  } catch {
    return null;
  }
}

function walkTree(dir, depth = 0, state = { dirs: [], files: [], fileCount: 0, truncated: false }) {
  if (depth > MAX_DEPTH || state.dirs.length >= MAX_DIRS_VISITED) {
    state.truncated = true;
    return state;
  }
  let entries = [];
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => posixCmp(a.name, b.name));
  } catch {
    return state;
  }
  for (const entry of entries) {
    if (entry.isSymbolicLink()) continue;
    if (entry.isDirectory()) {
      if (IGNORE_DIRS.has(entry.name)) continue;
      if (state.dirs.length >= MAX_DIRS_VISITED) {
        state.truncated = true;
        break;
      }
      const full = path.join(dir, entry.name);
      const rel = path.relative(rootDir, full).replace(/\\/g, '/');
      state.dirs.push(rel);
      walkTree(full, depth + 1, state);
    } else if (entry.isFile()) {
      state.fileCount += 1;
      const full = path.join(dir, entry.name);
      const rel = path.relative(rootDir, full).replace(/\\/g, '/');
      state.files.push(rel);
    }
  }
  return state;
}

function detectManifests(dirPath) {
  const found = MANIFEST_CANDIDATES.filter((f) => fs.existsSync(path.join(dirPath, f)));
  try {
    const dotnet = fs.readdirSync(dirPath).find((name) => /\.(?:csproj|sln)$/i.test(name));
    if (dotnet) found.push(dotnet);
  } catch {
    // Ignore unreadable directories.
  }
  return found;
}

function detectNodePackageManager(dirPath) {
  for (const dir of [dirPath, rootDir]) {
    if (fs.existsSync(path.join(dir, 'pnpm-lock.yaml'))) return 'pnpm';
    if (fs.existsSync(path.join(dir, 'yarn.lock'))) return 'yarn';
    if (fs.existsSync(path.join(dir, 'bun.lockb')) || fs.existsSync(path.join(dir, 'bun.lock'))) return 'bun';
  }
  return 'npm';
}

function extractCommandsAndStacks(manifests, dirPath) {
  const stacks = [];
  const commands = { test: [], analyze: [], lint: [], build: [] };
  const dependencies = [];

  if (manifests.includes('package.json')) {
    const raw = readSafe(path.join(dirPath, 'package.json'));
    try {
      const pkg = JSON.parse(raw || '{}');
      const pm = detectNodePackageManager(dirPath);
      stacks.push(`Node/JS (${pm})`);
      const s = pkg.scripts || {};
      const runPrefix = pm === 'npm' ? 'npm run' : pm;
      if (s.test && !s.test.includes('no test specified')) commands.test.push(`${pm} test`);
      if (s.typecheck) commands.analyze.push(`${runPrefix} typecheck`);
      if (s.lint) commands.lint.push(`${runPrefix} lint`);
      if (s.build) commands.build.push(`${runPrefix} build`);
      const deps = { ...(pkg.dependencies || {}), ...(pkg.devDependencies || {}) };
      for (const [k, v] of Object.entries(deps)) dependencies.push(`${k}@${v}`);
    } catch { /* ignore invalid json */ }
  }

  if (manifests.includes('pubspec.yaml')) {
    const pub = readSafe(path.join(dirPath, 'pubspec.yaml')) || '';
    const isFlutter = /\bflutter:\s*$/m.test(pub) || /sdk:\s*flutter/i.test(pub);
    stacks.push(isFlutter ? 'Dart / Flutter' : 'Dart');
    commands.test.push(isFlutter ? 'flutter test' : 'dart test');
    commands.analyze.push(isFlutter ? 'flutter analyze' : 'dart analyze');
    if (isFlutter) commands.build.push('flutter build <target>');
    for (const m of pub.matchAll(/^\s{2}([a-zA-Z0-9_]+):\s*([^\n#]+)/gm)) {
      if (!['sdk', 'flutter', 'flutter_test'].includes(m[1])) {
        dependencies.push(`${m[1]}:${m[2].trim()}`);
      }
    }
  }

  if (manifests.includes('go.mod') || manifests.includes('go.work')) {
    stacks.push('Go');
    commands.test.push('go test ./...');
    commands.analyze.push('go vet ./...');
    commands.build.push('go build ./...');
  }
  if (manifests.includes('Cargo.toml')) {
    stacks.push('Rust');
    commands.test.push('cargo test');
    commands.lint.push('cargo clippy');
    commands.build.push('cargo build');
  }
  if (manifests.some((m) => ['pyproject.toml', 'pytest.ini', 'uv.lock', 'poetry.lock', 'requirements.txt'].includes(m))) {
    const pyRunner = manifests.includes('uv.lock') ? 'uv run ' : manifests.includes('poetry.lock') ? 'poetry run ' : '';
    const pyMeta = readSafe(path.join(dirPath, 'pyproject.toml')) || '';
    stacks.push(manifests.includes('uv.lock') ? 'Python (uv)' : manifests.includes('poetry.lock') ? 'Python (poetry)' : 'Python');
    commands.test.push(`${pyRunner}pytest`);
    if (fs.existsSync(path.join(dirPath, 'ruff.toml')) || /\[tool\.ruff\b/i.test(pyMeta)) commands.lint.push(`${pyRunner}ruff check .`);
    if (fs.existsSync(path.join(dirPath, 'mypy.ini')) || /\[tool\.mypy\b/i.test(pyMeta)) commands.analyze.push(`${pyRunner}mypy .`);
  }
  if (manifests.includes('Package.swift')) {
    stacks.push('Swift');
    commands.test.push('swift test');
    commands.build.push('swift build');
  }
  if (manifests.includes('build.gradle') || manifests.includes('build.gradle.kts')) {
    stacks.push('JVM / Gradle');
    commands.test.push(fs.existsSync(path.join(dirPath, 'gradlew')) ? './gradlew test' : 'gradle test');
  }
  if (manifests.includes('pom.xml')) {
    stacks.push('JVM / Maven');
    commands.test.push(fs.existsSync(path.join(dirPath, 'mvnw')) ? './mvnw test' : 'mvn test');
  }
  if (manifests.includes('composer.json')) {
    stacks.push('PHP / Composer');
    try {
      const comp = JSON.parse(readSafe(path.join(dirPath, 'composer.json')) || '{}');
      if (comp.scripts?.test) commands.test.push('composer test');
    } catch { /* ignore invalid json */ }
  }
  if (manifests.includes('Gemfile')) {
    stacks.push('Ruby / Bundler');
    commands.test.push(fs.existsSync(path.join(dirPath, 'spec')) ? 'bundle exec rspec' : 'bundle exec rake test');
  }
  if (manifests.some((m) => /\.(?:csproj|sln)$/i.test(m))) {
    stacks.push('.NET');
    commands.test.push('dotnet test');
    commands.build.push('dotnet build');
  }
  if (manifests.includes('mix.exs')) {
    stacks.push('Elixir');
    commands.test.push('mix test');
  }

  return { stacks, commands, dependencies: dependencies.slice(0, 40) };
}

function classifyDirs(dirs) {
  const buckets = { ui: [], shared: [], config: [], data: [], tests: [], features: [] };
  for (const d of dirs) {
    const lower = d.toLowerCase();
    if (/(?:^|\/)(?:components|widgets|ui|screens|pages|views|theme|styles|design[-_]system)(?:\/|$)/.test(lower)) buckets.ui.push(d);
    if (/(?:^|\/)(?:shared|common|core|lib|utils|helpers|hooks|providers|bloc|state)(?:\/|$)/.test(lower)) buckets.shared.push(d);
    if (/(?:^|\/)(?:config|env|settings|constants)(?:\/|$)/.test(lower)) buckets.config.push(d);
    if (/(?:^|\/)(?:api|services|repositories|models|schemas|dto|data|db|migrations|prisma|drizzle)(?:\/|$)/.test(lower)) buckets.data.push(d);
    if (/(?:^|\/)(?:test|tests|__tests__|integration_test|e2e|spec)(?:\/|$)/.test(lower)) buckets.tests.push(d);
    if (/(?:^|\/)(?:features|modules|domains|app)(?:\/|$)/.test(lower)) buckets.features.push(d);
  }
  return buckets;
}

function loadCodemapOptions() {
  const defaults = { maxBytes: DEFAULT_CODEMAP_MAX_BYTES, legacyPaths: [], excludeGlobs: [] };
  const cfgPath = path.join(rootDir, '.agents', 'harness.json');
  const st = fs.lstatSync(cfgPath, { throwIfNoEntry: false });
  if (!st) return defaults;
  const raw = readSafe(cfgPath, 65536);
  if (raw === null) {
    throw new Error('Unable to read .agents/harness.json (unsafe path or exceeds 64 KiB).');
  }
  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch (err) {
    throw new Error(`Invalid JSON in .agents/harness.json: ${err.message}`);
  }
  const cm = parsed?.codemap;
  if (cm === undefined) return defaults;
  if (!cm || typeof cm !== 'object' || Array.isArray(cm)) {
    throw new Error('.agents/harness.json codemap must be an object.');
  }
  const maxBytes = Number.isInteger(cm.maxBytes) && cm.maxBytes >= 4096 && cm.maxBytes <= 65536
    ? cm.maxBytes
    : DEFAULT_CODEMAP_MAX_BYTES;
  const legacyPaths = Array.isArray(cm.legacyPaths)
    ? cm.legacyPaths.filter((p) => typeof p === 'string' && p.trim() && !p.includes('..') && !p.includes('\0')).slice(0, 64)
    : [];
  const excludeGlobs = Array.isArray(cm.excludeGlobs)
    ? cm.excludeGlobs.filter((g) => typeof g === 'string' && g.trim() && !g.includes('\0')).slice(0, 64)
    : [];
  return { maxBytes, legacyPaths, excludeGlobs };
}

function hashFileList(relPaths) {
  const hash = crypto.createHash('sha256');
  const sorted = [...new Set(relPaths)].sort(posixCmp);
  for (const rel of sorted) {
    const abs = path.resolve(realRootDir, rel);
    if (!isContainedRegularFile(abs, MAX_HASH_BYTES)) {
      hash.update(`${rel}:MISSING\0`);
      continue;
    }
    hash.update(`${rel}:`);
    const buf = fs.readFileSync(abs);
    if (!buf.includes(0)) {
      hash.update(Buffer.from(buf.toString('utf8').replace(/\r\n/g, '\n'), 'utf8'));
    } else {
      hash.update(buf);
    }
    hash.update('\0');
  }
  return hash.digest('hex').slice(0, 16);
}

function getIndexedAtCommit() {
  try {
    const out = execFileSync('git', ['rev-parse', '--short=12', 'HEAD'], {
      cwd: rootDir,
      stdio: ['ignore', 'pipe', 'ignore'],
      timeout: 2000,
    }).toString('utf8').trim();
    return /^[a-f0-9]{7,40}$/i.test(out) ? out : 'none';
  } catch {
    return 'none';
  }
}

function isExcludedTestOrFixture(rel) {
  const lower = rel.toLowerCase();
  const segs = lower.split('/');
  return segs.some((s) => s === '.agents' || s === 'tests' || s === '__tests__' || s === 'test' || s === 'fixtures');
}

function extractSymbolsAndContracts(files, codemapOpts) {
  const exportsList = [];
  const routes = [];
  const models = [];
  const envKeys = new Set();
  const excludeMatchers = (codemapOpts.excludeGlobs || []).map(compileGlob);
  const filteredFiles = excludeMatchers.length
    ? files.filter((f) => !excludeMatchers.some((re) => re.test(f)))
    : files;
  const legacyHintDirs = new Set(codemapOpts.legacyPaths.map((p) => p.replace(/\\/g, '/').replace(/\/$/, '')));
  const legacyDetected = new Set(legacyHintDirs);

  const sourceFiles = filteredFiles
    .filter((f) => SOURCE_EXT_RE.test(f) && !isExcludedTestOrFixture(f) && !/\.d\.ts$/i.test(f))
    .sort(posixCmp)
    .slice(0, MAX_SOURCE_FILES_SCANNED);

  for (const rel of filteredFiles) {
    if (/(?:^|\/)(?:legacy|deprecated|old)(?:\/|$)/i.test(rel) && !isExcludedTestOrFixture(rel)) {
      const top = rel.split('/').slice(0, 2).join('/');
      legacyDetected.add(top);
    }
  }

  for (const rel of sourceFiles) {
    const content = readSafe(path.join(rootDir, rel), MAX_SOURCE_BYTES);
    if (!content) continue;
    const ext = path.extname(rel).toLowerCase();

    // Exported symbols (bounded per file)
    let fileExports = 0;
    const pushExport = (name) => {
      if (fileExports < 10 && exportsList.length < 120) {
        exportsList.push(`${rel}: \`${name}\``);
        fileExports += 1;
      }
    };
    if (/\.[cm]?[jt]sx?$/.test(ext)) {
      for (const m of content.matchAll(/^\s*export\s+(?:default\s+)?(?:async\s+)?(?:function|const|let|class|interface|type|enum)\s+([A-Za-z_$][\w$]*)/gm)) {
        pushExport(m[1]);
      }
      const cjsObj = content.match(/^\s*module\.exports\s*=\s*\{([^}]{1,1000})\}/m);
      if (cjsObj) {
        for (const k of cjsObj[1].matchAll(/(?:^|,)\s*([A-Za-z_$][\w$]*)\s*(?::|,|$)/g)) pushExport(k[1]);
      }
      for (const m of content.matchAll(/^\s*(?:module\.)?exports\.([A-Za-z_$][\w$]*)\s*=/gm)) {
        pushExport(m[1]);
      }
    } else if (ext === '.dart') {
      for (const m of content.matchAll(/^\s*(?:abstract\s+)?(?:class|enum|mixin|extension)\s+([A-Z][\w]*)/gm)) {
        pushExport(m[1]);
      }
    } else if (ext === '.go') {
      for (const m of content.matchAll(/^\s*(?:func\s+(?:\([^)]*\)\s*)?|type\s+)([A-Z][\w]*)/gm)) {
        pushExport(m[1]);
      }
    } else if (ext === '.py') {
      for (const m of content.matchAll(/^(?:async\s+)?(?:def|class)\s+([A-Za-z][A-Za-z0-9_]*)/gm)) {
        if (!m[1].startsWith('_')) pushExport(m[1]);
      }
    } else if (ext === '.rs') {
      for (const m of content.matchAll(/^\s*pub\s+(?:async\s+)?(?:fn|struct|enum|trait)\s+([A-Za-z_][\w]*)/gm)) {
        pushExport(m[1]);
      }
    }

    // Routes / endpoints
    if (routes.length < 80) {
      if (/(?:^|\/)app\/.*\/route\.[cm]?[jt]s$/i.test(rel)) {
        for (const m of content.matchAll(/\bexport\s+(?:async\s+)?function\s+(GET|POST|PUT|PATCH|DELETE)\b/g)) {
          routes.push(`${m[1]} \`${rel}\``);
        }
      }
      for (const m of content.matchAll(/\b(?:app|router|r|api)\.(get|post|put|patch|delete|GET|POST|PUT|PATCH|DELETE)\s*\(\s*['"`]([^'"`\n]{1,80})['"`]/g)) {
        if (routes.length < 80) routes.push(`${m[1].toUpperCase()} \`${m[2]}\` (${rel})`);
      }
      for (const m of content.matchAll(/@(?:app|router)\.(get|post|put|patch|delete)\s*\(\s*['"]([^'"\n]{1,80})['"]/g)) {
        if (routes.length < 80) routes.push(`${m[1].toUpperCase()} \`${m[2]}\` (${rel})`);
      }
      for (const m of content.matchAll(/@(Get|Post|Put|Patch|Delete|Controller)\s*\(\s*['"`]([^'"`\n]{0,80})['"`]/g)) {
        if (routes.length < 80) routes.push(`${m[1].toUpperCase()} \`${m[2] || '/'}\` (${rel})`);
      }
    }

    // DB models / tables
    if (models.length < 80) {
      for (const m of content.matchAll(/\b(?:pgTable|mysqlTable|sqliteTable)\s*\(\s*['"`]([^'"`\n]{1,64})['"`]/g)) {
        if (models.length < 80) models.push(`table \`${m[1]}\` (${rel})`);
      }
      for (const m of content.matchAll(/@Entity\s*\([^)]*\)\s*(?:export\s+)?class\s+([A-Za-z_]\w*)/g)) {
        if (models.length < 80) models.push(`entity \`${m[1]}\` (${rel})`);
      }
      for (const m of content.matchAll(/__tablename__\s*=\s*['"]([A-Za-z0-9_]+)['"]/g)) {
        if (models.length < 80) models.push(`table \`${m[1]}\` (${rel})`);
      }
    }

    // Env keys (names only, never values)
    for (const m of content.matchAll(/(?:process\.env|import\.meta\.env)\.([A-Z][A-Z0-9_]{2,63})\b/g)) envKeys.add(m[1]);
    for (const m of content.matchAll(/(?:os\.Getenv|os\.environ\.get|String\.fromEnvironment|env::var)\s*\(\s*['"]([A-Z][A-Z0-9_]{2,63})['"]/g)) envKeys.add(m[1]);
    for (const m of content.matchAll(/(?:os\.environ|Platform\.environment)\s*\[\s*['"]([A-Z][A-Z0-9_]{2,63})['"]/g)) envKeys.add(m[1]);
  }

  // Also scan SQL / Prisma schema files for tables/models (excluding tests/fixtures/.agents)
  const schemaFiles = filteredFiles
    .filter((f) => SCHEMA_FILE_RE.test(f) && !isExcludedTestOrFixture(f))
    .sort(posixCmp)
    .slice(0, MAX_SCHEMA_FILES);
  for (const rel of schemaFiles) {
    const content = readSafe(path.join(rootDir, rel), MAX_SOURCE_BYTES);
    if (!content) continue;
    if (/\.sql$/i.test(rel)) {
      for (const m of content.matchAll(/CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?(?:[\w"`]+\.)?["`]?([A-Za-z_][A-Za-z0-9_]*)["`]?/gi)) {
        if (models.length < 80) models.push(`table \`${m[1]}\` (${rel})`);
      }
    } else if (/\.prisma$/i.test(rel)) {
      for (const m of content.matchAll(/^\s*model\s+([A-Za-z_]\w*)/gm)) {
        if (models.length < 80) models.push(`model \`${m[1]}\` (${rel})`);
      }
    }
  }

  return {
    exportsList,
    routes,
    models: [...new Set(models)].slice(0, 80),
    envKeys: [...envKeys].sort().slice(0, 80),
    legacyPaths: [...legacyDetected].sort().slice(0, 40),
    schemaFiles,
  };
}

function buildCodemap(allWorkspaces, files, fileCount, codemapOpts) {
  const manifestPaths = [];
  for (const ws of allWorkspaces) {
    for (const m of ws.manifests) {
      manifestPaths.push(ws.path === '.' ? m : `${ws.path}/${m}`);
    }
  }
  const uniqueManifests = [...new Set(manifestPaths)].sort().slice(0, 128);
  const extracted = extractSymbolsAndContracts(files, codemapOpts);
  const manifestHash = hashFileList(uniqueManifests);
  const schemaHash = hashFileList(extracted.schemaFiles);
  const indexedAtCommit = getIndexedAtCommit();

  const headerLines = [
    `<!-- aac-codemap: indexedAtCommit=${indexedAtCommit} manifestHash=${manifestHash} schemaHash=${schemaHash} fileCount=${fileCount} -->`,
    `<!-- aac-manifests: ${JSON.stringify(uniqueManifests)} -->`,
    '',
    `# Codebase Map (${path.basename(rootDir)})`,
    '',
    '> Zero-LLM deterministic index (bounded summary). Verify dynamic re-exports or macro routes with `rg -n` / `read_file`.',
    '',
    `- **Indexed Commit**: \`${indexedAtCommit}\` | **Manifest Hash**: \`${manifestHash}\` | **Schema Hash**: \`${schemaHash}\` | **Files**: \`${fileCount}\``,
    `- **Workspaces (${allWorkspaces.length})**: ${allWorkspaces.map((w) => `\`${w.path}\``).join(', ') || 'None'}`,
    '',
  ];

  const section = (title, items) => [
    `## ${title}`,
    ...(items.length ? items.map((item) => `- ${item}`) : ['- None detected']),
    '',
  ];

  const bodyLines = [
    ...section('Legacy / Deprecated Paths (Do Not Copy)', extracted.legacyPaths.map((p) => `\`${p}\``)),
    ...section('Routes & Endpoints', extracted.routes),
    ...section('Database Models & Tables', extracted.models),
    ...section('Env Keys Referenced (Names Only)', extracted.envKeys.map((k) => `\`${k}\``)),
    ...section('Exported Symbols (Sample)', extracted.exportsList),
  ];

  const filteredFileCount = (codemapOpts.excludeGlobs || []).length
    ? files.filter((f) => !codemapOpts.excludeGlobs.map(compileGlob).some((re) => re.test(f))).length
    : fileCount;
  const fullText = [...headerLines, ...bodyLines].join('\n');
  let markdown = fullText;
  if (Buffer.byteLength(markdown, 'utf8') > codemapOpts.maxBytes) {
    const marker = '\n<!-- truncated -->\n';
    const budget = Math.max(0, codemapOpts.maxBytes - Buffer.byteLength(marker, 'utf8'));
    const mustKeep = headerLines.slice(0, 2).join('\n');
    let acc = mustKeep;
    const restLines = [...headerLines.slice(2), ...bodyLines];
    for (const line of restLines) {
      const candidate = `${acc}\n${line}`;
      if (Buffer.byteLength(candidate, 'utf8') > budget) break;
      acc = candidate;
    }
    markdown = `${acc}${marker}`;
  }

  return { markdown, indexedAtCommit, manifestHash, schemaHash, fileCount: filteredFileCount, manifestPaths: uniqueManifests, schemaFiles: extracted.schemaFiles };
}

function assertSafeCodemapTarget() {
  const codemapAbs = path.resolve(realRootDir, CODEMAP_REL);
  if (isOutsideRoot(path.dirname(codemapAbs))) {
    throw new Error('Unsafe CODEMAP.md target path (escapes rootDir).');
  }
  let cur = realRootDir;
  for (const seg of ['.agents', 'memory']) {
    cur = path.join(cur, seg);
    const st = fs.lstatSync(cur, { throwIfNoEntry: false });
    if (st && st.isSymbolicLink()) {
      throw new Error(`Unsafe symlink detected in CODEMAP path: ${cur}`);
    }
  }
  const fileSt = fs.lstatSync(codemapAbs, { throwIfNoEntry: false });
  if (fileSt && fileSt.isSymbolicLink()) {
    throw new Error('Unsafe symlink detected at .agents/memory/CODEMAP.md');
  }
  return codemapAbs;
}

function writeCodemapAtomic(markdown) {
  const codemapAbs = assertSafeCodemapTarget();
  fs.mkdirSync(path.dirname(codemapAbs), { recursive: true });
  // Re-verify real path containment after mkdirSync
  const realParent = fs.realpathSync.native(path.dirname(codemapAbs));
  if (isOutsideRoot(realParent)) {
    throw new Error('Unsafe CODEMAP.md parent directory (escapes rootDir).');
  }
  const tmp = `${codemapAbs}.${process.pid}.${crypto.randomBytes(6).toString('hex')}.tmp`;
  const fd = fs.openSync(tmp, 'wx', 0o600);
  try {
    try {
      fs.writeFileSync(fd, markdown, 'utf8');
    } finally {
      fs.closeSync(fd);
    }
    fs.renameSync(tmp, codemapAbs);
  } finally {
    fs.rmSync(tmp, { force: true });
  }
  return codemapAbs;
}

const uniq = (arr) => [...new Set(arr)];
const tree = walkTree(rootDir);
tree.dirs.sort(posixCmp);
tree.files.sort(posixCmp);
const rootManifests = detectManifests(rootDir);
const rootInfo = extractCommandsAndStacks(rootManifests, rootDir);

const workspaces = [];
if (rootManifests.length) {
  workspaces.push({ path: '.', manifests: rootManifests, stacks: rootInfo.stacks, commands: rootInfo.commands });
}
for (const relDir of tree.dirs) {
  if (workspaces.length >= MAX_WORKSPACES) {
    tree.truncated = true;
    break;
  }
  const absDir = path.join(rootDir, relDir);
  const subManifests = detectManifests(absDir);
  if (!subManifests.length) continue;
  const subInfo = extractCommandsAndStacks(subManifests, absDir);
  workspaces.push({ path: relDir, manifests: subManifests, stacks: subInfo.stacks, commands: subInfo.commands });
}

if (emitCodemap || writeCodemap || checkStale) {
  let codemapOpts;
  try {
    codemapOpts = loadCodemapOptions();
  } catch (err) {
    if (checkStale && asJson) {
      console.log(JSON.stringify({ fresh: false, error: err.message }));
    } else {
      console.error(`FAIL: ${err.message}`);
    }
    process.exit(1);
  }
  const codemap = buildCodemap(workspaces, tree.files, tree.fileCount, codemapOpts);
  if (checkStale) {
    const remediation = 'node .agents/skills/index-project/scripts/scan-repo.mjs --write-codemap';
    let codemapAbs;
    try {
      codemapAbs = assertSafeCodemapTarget();
    } catch (err) {
      if (asJson) {
        console.log(JSON.stringify({ fresh: false, error: err.message }));
      } else {
        console.error(`FAIL: ${err.message}`);
      }
      process.exit(1);
    }
    if (!fs.existsSync(codemapAbs)) {
      if (asJson) {
        console.log(JSON.stringify({ fresh: false, reason: 'missing', manifestHash: codemap.manifestHash, schemaHash: codemap.schemaHash, remediation }));
      } else {
        console.error(`STALE: Missing ${CODEMAP_REL}. Run: ${remediation}`);
      }
      process.exit(2);
    }
    const existingHeader = readSafe(codemapAbs, 131072)?.slice(0, 8192) || '';
    const meta = /<!--\s*aac-codemap:([^>]*)-->/.exec(existingHeader)?.[1] || '';
    const prevManifest = /\bmanifestHash=([a-f0-9]{16})\b/.exec(meta)?.[1] || '';
    const prevSchema = /\bschemaHash=([a-f0-9]{16})\b/.exec(meta)?.[1] || '';
    if (!meta || prevManifest !== codemap.manifestHash || prevSchema !== codemap.schemaHash) {
      if (asJson) {
        console.log(JSON.stringify({ fresh: false, reason: 'drift', prevManifest: prevManifest || null, manifestHash: codemap.manifestHash, prevSchema: prevSchema || null, schemaHash: codemap.schemaHash, remediation }));
      } else {
        console.error(`STALE: ${CODEMAP_REL} drift detected (manifest ${prevManifest || 'none'} -> ${codemap.manifestHash}, schema ${prevSchema || 'none'} -> ${codemap.schemaHash}). Run: ${remediation}`);
      }
      process.exit(2);
    }
    if (asJson) {
      console.log(JSON.stringify({ fresh: true, manifestHash: codemap.manifestHash, schemaHash: codemap.schemaHash, indexedAtCommit: codemap.indexedAtCommit }));
    } else {
      console.log(`FRESH: ${CODEMAP_REL} (manifest=${codemap.manifestHash}, schema=${codemap.schemaHash})`);
    }
    process.exit(0);
  }
  if (writeCodemap) {
    try {
      writeCodemapAtomic(codemap.markdown);
      if (asJson) {
        console.log(JSON.stringify({ written: CODEMAP_REL, bytes: Buffer.byteLength(codemap.markdown, 'utf8'), manifestHash: codemap.manifestHash, schemaHash: codemap.schemaHash, indexedAtCommit: codemap.indexedAtCommit, fileCount: codemap.fileCount }));
      } else {
        console.log(`WROTE: ${CODEMAP_REL} (${Buffer.byteLength(codemap.markdown, 'utf8')} bytes, manifest=${codemap.manifestHash}, schema=${codemap.schemaHash})`);
      }
      process.exit(0);
    } catch (err) {
      console.error(`FAIL: ${err.message}`);
      process.exit(1);
    }
  }
  if (emitCodemap) {
    process.stdout.write(codemap.markdown);
    process.exit(0);
  }
}

const allStacks = uniq([...rootInfo.stacks, ...workspaces.flatMap((w) => w.stacks)]);
const allCommands = {
  test: uniq([...rootInfo.commands.test, ...workspaces.flatMap((w) => w.commands.test)]),
  analyze: uniq([...rootInfo.commands.analyze, ...workspaces.flatMap((w) => w.commands.analyze)]),
  lint: uniq([...rootInfo.commands.lint, ...workspaces.flatMap((w) => w.commands.lint)]),
  build: uniq([...rootInfo.commands.build, ...workspaces.flatMap((w) => w.commands.build)]),
};
const buckets = classifyDirs(tree.dirs);
const layoutMode = workspaces.length > 1 || tree.fileCount > 100 ? 'hub-and-spoke' : 'single-context';

const report = {
  rootDir,
  manifests: rootManifests,
  workspaces,
  layoutMode,
  truncated: tree.truncated,
  stacks: allStacks,
  commands: allCommands,
  dependencies: rootInfo.dependencies,
  directoryBuckets: buckets,
  topLevelDirs: tree.dirs.filter((d) => !d.includes('/')),
};

if (asJson) {
  console.log(JSON.stringify(report, null, 2));
  process.exit(0);
}

console.log(`# Repo Scan Summary (${path.basename(rootDir)})`);
console.log(`- **Layout Mode**: ${layoutMode}`);
console.log(`- **Stacks**: ${allStacks.join(', ') || 'Unknown / inspect manually'}`);
console.log(`- **Root Manifests**: ${rootManifests.join(', ') || 'None detected at root'}`);
console.log(`- **Workspaces (${workspaces.length})**: ${workspaces.map((w) => w.path).join(', ') || 'None'}`);
console.log(`- **Test Commands**: ${allCommands.test.join(' | ') || 'None detected'}`);
console.log(`- **Analyze/Typecheck**: ${allCommands.analyze.join(' | ') || 'None detected'}`);
console.log(`- **Lint / Build**: ${[...allCommands.lint, ...allCommands.build].join(' | ') || 'None detected'}`);
console.log(`- **UI / Widget Dirs**: ${buckets.ui.join(', ') || 'None detected'}`);
console.log(`- **Shared / Utils / State Dirs**: ${buckets.shared.join(', ') || 'None detected'}`);
console.log(`- **Config / Data / API Dirs**: ${[...buckets.config, ...buckets.data].join(', ') || 'None detected'}`);
console.log(`- **Feature / Module Dirs**: ${buckets.features.join(', ') || 'None detected'}`);
console.log(`- **Test Dirs**: ${buckets.tests.join(', ') || 'None detected'}`);
if (rootInfo.dependencies.length) {
  console.log(`- **Key Dependencies (sample)**: ${rootInfo.dependencies.join(', ')}`);
}
