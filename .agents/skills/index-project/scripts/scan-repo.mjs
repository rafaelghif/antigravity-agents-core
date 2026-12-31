#!/usr/bin/env node
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import readBounded from '../../../bounded-file.cjs';
import harnessConfig from '../../../harness-config.cjs';
import hashCodemapFiles from '../../../codemap-hash.cjs';

const writeJson = (value) => process.stdout.write(JSON.stringify(value) + '\n');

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
const MAX_INDEX_ENTRIES = 100_000;
const MAX_INDEX_PATH_BYTES = 16 * 1024 * 1024;
const MAX_SOURCE_BYTES = 262144;
const MAX_SOURCE_FILES_SCANNED = 300;
const MAX_SCHEMA_FILES = 128;
const CODEMAP_REL = '.agents/memory/CODEMAP.md';
const IGNORE_DIRS = new Set([
  '.git', '.agents', 'node_modules', '.dart_tool', 'build', 'dist', '.next', '.nuxt',
  'target', 'vendor', '__pycache__', '.venv', 'venv', '.idea', '.scratch', 'coverage',
  '.turbo', '.gradle', '.pytest_cache', '.mypy_cache', '.ruff_cache', '.tox',
]);
const SOURCE_EXT_RE = /\.(?:[cm]?[jt]sx?|dart|go|py|rs)$/i;
const DOTNET_LEGACY_MANIFEST_RE = /\.(?:csproj|sln)$/i;
const SLNX_RE = /\.slnx$/i;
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
    return readBounded(filePath, maxBytes).toString('utf8');
  } catch {
    return null;
  }
}

function walkTree() {
  const directories = [];
  const files = [];
  const manifests = new Map();
  let entriesSeen = 0;
  let pathBytes = 0;
  let truncated = false;
  let budgetExceeded = false;

  function visit(relative, depth) {
    if (depth > MAX_DEPTH) {
      truncated = true;
      return;
    }
    const dir = fs.opendirSync(path.join(realRootDir, relative), { bufferSize: 256 });
    const entries = [];
    try {
      for (let entry; (entry = dir.readSync());) {
        if (++entriesSeen > MAX_INDEX_ENTRIES) {
          budgetExceeded = truncated = true;
          break;
        }
        if (entry.isSymbolicLink() || (entry.isDirectory() && IGNORE_DIRS.has(entry.name))) continue;
        if (!entry.isFile() && !entry.isDirectory()) continue;
        pathBytes += Buffer.byteLength(relative) + Buffer.byteLength(entry.name) + 1;
        if (pathBytes > MAX_INDEX_PATH_BYTES) {
          budgetExceeded = truncated = true;
          break;
        }
        entries.push(entry);
      }
    } finally {
      dir.closeSync();
    }
    if (budgetExceeded) return;
    entries.sort((a, b) => posixCmp(a.name, b.name));
    const regularFiles = entries.filter((entry) => entry.isFile()).map((entry) => entry.name);
    const names = new Set(regularFiles);
    const found = MANIFEST_CANDIDATES.filter((name) => names.has(name));
    const legacyDotnet = regularFiles.find((name) => DOTNET_LEGACY_MANIFEST_RE.test(name));
    if (legacyDotnet) found.push(legacyDotnet);
    found.push(...regularFiles.filter((name) => SLNX_RE.test(name)));
    if (found.length) manifests.set(relative, found);
    for (const entry of entries) {
      if (budgetExceeded) break;
      const child = relative ? relative + '/' + entry.name : entry.name;
      if (entry.isFile()) {
        files.push(child);
        continue;
      }
      if (directories.length >= MAX_DIRS_VISITED) {
        budgetExceeded = truncated = true;
        break;
      }
      directories.push(child);
      visit(child, depth + 1);
    }
  }
  visit('', 0);
  return { dirs: directories, files, manifests, truncated, budgetExceeded };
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
  if (manifests.some((name) => DOTNET_LEGACY_MANIFEST_RE.test(name) || SLNX_RE.test(name))) {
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

function extractSymbolsAndContracts(filteredFiles, schemaFiles, codemapOpts) {
  const exportsList = [];
  const routes = [];
  const models = [];
  const envKeys = new Set();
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
  };
}

function codemapInputs(files, manifests, options) {
  const exclude = options.excludeGlobs.map(compileGlob);
  const filteredFiles = exclude.length ? files.filter((file) => !exclude.some((glob) => glob.test(file))) : files;
  const schemaFiles = filteredFiles.filter((file) => SCHEMA_FILE_RE.test(file) && !isExcludedTestOrFixture(file)).sort(posixCmp);
  if (schemaFiles.length > 4096) throw new Error('CODEMAP schema file limit exceeded.');
  const manifestPaths = [...manifests].flatMap(([dir, names]) => names.map((name) => dir ? dir + '/' + name : name)).sort(posixCmp);
  return {
    filteredFiles, schemaFiles, manifestPaths,
    fileCount: filteredFiles.length,
    manifestHash: hashCodemapFiles(realRootDir, manifestPaths),
    schemaHash: hashCodemapFiles(realRootDir, schemaFiles),
    configHash: crypto.createHash('sha256').update(JSON.stringify(options)).digest('hex').slice(0, 16),
  };
}

function buildCodemap(allWorkspaces, inputs, options) {
  const { filteredFiles, schemaFiles, manifestPaths, manifestHash, schemaHash, configHash, fileCount } = inputs;
  const extracted = extractSymbolsAndContracts(filteredFiles, schemaFiles.slice(0, MAX_SCHEMA_FILES), options);
  const indexedAtCommit = getIndexedAtCommit();
  const manifestList = `<!-- aac-manifests: ${JSON.stringify(manifestPaths)} -->`;
  const inlineManifestList = manifestPaths.length <= 128 && Buffer.byteLength(manifestList) <= options.maxBytes / 2;
  const headerLines = [
    `<!-- aac-codemap: indexedAtCommit=${indexedAtCommit} manifestHash=${manifestHash} schemaHash=${schemaHash} configHash=${configHash} fileCount=${fileCount} -->`,
    inlineManifestList ? manifestList : '<!-- aac-manifests omitted: run --check-stale for full coverage -->',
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

  const lines = [...headerLines, ...bodyLines];
  const full = lines.join('\n');
  if (Buffer.byteLength(full) <= options.maxBytes) return { markdown: full, indexedAtCommit };
  const marker = '<!-- truncated -->\n';
  let used = Buffer.byteLength(marker);
  const kept = [];
  for (const line of lines) {
    const bytes = Buffer.byteLength(line) + 1;
    if (used + bytes > options.maxBytes) break;
    kept.push(line);
    used += bytes;
  }
  return { markdown: kept.join('\n') + '\n' + marker, indexedAtCommit };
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
    if (st && !st.isDirectory()) {
      throw new Error(`Unsafe symlink or non-directory in CODEMAP path: ${cur}`);
    }
  }
  const fileSt = fs.lstatSync(codemapAbs, { throwIfNoEntry: false });
  if (fileSt && !fileSt.isFile()) {
    throw new Error('Unsafe symlink or non-regular file at .agents/memory/CODEMAP.md');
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
let tree;
try {
  tree = walkTree();
} catch {
  if (asJson) writeJson({ fresh: false, error: 'Unable to read workspace inventory.' });
  else console.error('FAIL: Unable to read workspace inventory.');
  process.exit(1);
}
tree.dirs.sort(posixCmp);
const rootManifests = tree.manifests.get('') || [];
const rootInfo = checkStale ? null : extractCommandsAndStacks(rootManifests, rootDir);
const foundWorkspaces = [...tree.manifests.entries()].sort(([a], [b]) => posixCmp(a, b));
if (foundWorkspaces.length > MAX_WORKSPACES) tree.truncated = true;
const workspaces = checkStale ? [] : foundWorkspaces.slice(0, MAX_WORKSPACES).map(([dir, manifests]) => {
  const info = dir ? extractCommandsAndStacks(manifests, path.join(rootDir, dir)) : rootInfo;
  return { path: dir || '.', manifests, stacks: info.stacks, commands: info.commands };
});

if (emitCodemap || writeCodemap || checkStale) {
  let options;
  let codemap;
  try {
    if (tree.budgetExceeded) throw new Error('CODEMAP inventory budget exceeded. Index a smaller workspace.');
    options = harnessConfig.loadHarnessConfig(realRootDir).codemap;
    codemap = codemapInputs(tree.files, tree.manifests, options);
  } catch (err) {
    if (asJson) writeJson({ fresh: false, error: err.message });
    else console.error(`FAIL: ${err.message}`);
    process.exit(1);
  }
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
    const existing = readSafe(codemapAbs, 131072);
    if (existing === null) {
      if (asJson) writeJson({ fresh: false, error: 'Unable to read CODEMAP.md.' });
      else console.error('FAIL: Unable to read CODEMAP.md.');
      process.exit(1);
    }
    const existingHeader = existing.slice(0, 8192);
    const meta = /<!--\s*aac-codemap:([^>]*)-->/.exec(existingHeader)?.[1] || '';
    const prevManifest = /\bmanifestHash=([a-f0-9]{16})\b/.exec(meta)?.[1] || '';
    const prevSchema = /\bschemaHash=([a-f0-9]{16})\b/.exec(meta)?.[1] || '';
    const prevConfig = /\bconfigHash=([a-f0-9]{16})\b/.exec(meta)?.[1];
    const defaultConfig = JSON.stringify(options) === JSON.stringify(harnessConfig.defaultHarnessConfig().codemap);
    const configMatches = prevConfig ? prevConfig === codemap.configHash : defaultConfig;
    if (!meta || prevManifest !== codemap.manifestHash || prevSchema !== codemap.schemaHash || !configMatches
        || Buffer.byteLength(existing) > options.maxBytes) {
      if (asJson) {
        console.log(JSON.stringify({ fresh: false, reason: 'drift', prevManifest: prevManifest || null, manifestHash: codemap.manifestHash, prevSchema: prevSchema || null, schemaHash: codemap.schemaHash, remediation }));
      } else {
        console.error(`STALE: ${CODEMAP_REL} drift detected (manifest ${prevManifest || 'none'} -> ${codemap.manifestHash}, schema ${prevSchema || 'none'} -> ${codemap.schemaHash}). Run: ${remediation}`);
      }
      process.exit(2);
    }
    if (asJson) {
      writeJson({ fresh: true, manifestHash: codemap.manifestHash, schemaHash: codemap.schemaHash, indexedAtCommit: /\bindexedAtCommit=([a-f0-9]+|none)\b/.exec(meta)?.[1] || 'none' });
    } else {
      console.log(`FRESH: ${CODEMAP_REL} (manifest=${codemap.manifestHash}, schema=${codemap.schemaHash})`);
    }
    process.exit(0);
  }
  const { markdown, indexedAtCommit } = buildCodemap(workspaces, codemap, options);
  if (writeCodemap) {
    try {
      writeCodemapAtomic(markdown);
      if (asJson) {
        writeJson({ written: CODEMAP_REL, bytes: Buffer.byteLength(markdown, 'utf8'), manifestHash: codemap.manifestHash, schemaHash: codemap.schemaHash, indexedAtCommit, fileCount: codemap.fileCount });
      } else {
        process.stdout.write(`WROTE: ${CODEMAP_REL} (${Buffer.byteLength(markdown, 'utf8')} bytes, manifest=${codemap.manifestHash}, schema=${codemap.schemaHash})\n`);
      }
      process.exit(0);
    } catch (err) {
      console.error(`FAIL: ${err.message}`);
      process.exit(1);
    }
  }
  if (emitCodemap) {
    process.stdout.write(markdown);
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
const layoutMode = workspaces.length > 1 || tree.files.length > 100 ? 'hub-and-spoke' : 'single-context';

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
