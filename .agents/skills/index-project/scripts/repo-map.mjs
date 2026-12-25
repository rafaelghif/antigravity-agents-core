#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import readBounded from '../../../bounded-file.cjs';

const args = process.argv.slice(2);
if (args.includes('--help') || args.includes('-h')) {
  console.log(`repo-map.mjs - Zero-dependency, budget-capped polyglot symbol outline.

Usage:
  node .agents/skills/index-project/scripts/repo-map.mjs [--root <dir>] [--scope <rel>] [--budget-chars <n>] [--json]

Options:
  --root <dir>           Repository root directory (defaults to cwd)
  --scope <rel>          Optional relative subdirectory inside --root
  --budget-chars <n>     Maximum stdout length (500..50000, default 6000)
  --json                 Emit structured JSON instead of compact text outline
  --help, -h             Show this help message`);
  process.exit(0);
}

function getFlagValue(flag) {
  const idx = args.indexOf(flag);
  if (idx === -1) return undefined;
  return args[idx + 1];
}

const rawRoot = getFlagValue('--root');
const rootDir = rawRoot ? path.resolve(rawRoot) : process.cwd();
const scopeArg = getFlagValue('--scope');
const asJson = args.includes('--json');
const rawBudget = getFlagValue('--budget-chars');
const budgetChars = rawBudget === undefined ? 6000 : Number(rawBudget);

if (!Number.isInteger(budgetChars) || budgetChars < 500 || budgetChars > 50000) {
  console.error('FAIL: --budget-chars must be an integer between 500 and 50000.');
  process.exit(1);
}

if (!fs.existsSync(rootDir) || !fs.statSync(rootDir).isDirectory()) {
  console.error(`FAIL: Root directory not found: ${rootDir}`);
  process.exit(1);
}

const realRoot = fs.realpathSync.native(rootDir);
let scanRoot = realRoot;
if (scopeArg !== undefined) {
  if (!scopeArg.trim() || scopeArg.includes('\0') || path.isAbsolute(scopeArg)) {
    console.error(`FAIL: Invalid --scope path: ${scopeArg}`);
    process.exit(1);
  }
  const candidate = path.resolve(realRoot, scopeArg);
  const rel = path.relative(realRoot, candidate);
  if (rel === '..' || rel.startsWith(`..${path.sep}`) || path.isAbsolute(rel) || !fs.existsSync(candidate)) {
    console.error(`FAIL: --scope must resolve to an existing directory inside --root: ${scopeArg}`);
    process.exit(1);
  }
  const realScope = fs.realpathSync.native(candidate);
  const realRel = path.relative(realRoot, realScope);
  if (realRel === '..' || realRel.startsWith(`..${path.sep}`) || path.isAbsolute(realRel) || !fs.statSync(realScope).isDirectory()) {
    console.error(`FAIL: --scope escapes --root or is not a directory: ${scopeArg}`);
    process.exit(1);
  }
  scanRoot = realScope;
}

const MAX_DEPTH = 5;
const MAX_FILES = 2000;
const MAX_FILE_BYTES = 256 * 1024;
const MAX_SYMBOLS_PER_FILE = 40;
const IGNORE_DIRS = new Set([
  '.git', '.agents', 'node_modules', '.dart_tool', 'build', 'dist', '.next', '.nuxt',
  'target', 'vendor', '__pycache__', '.venv', 'venv', '.idea', '.scratch', 'coverage',
]);

const EXTRACTORS = {
  js: [
    /^\s*(?:export\s+(?:default\s+)?)?(?:async\s+)?function\s+([A-Za-z_$][\w$]*)\s*\(([^)]{0,80})/,
    /^\s*(?:export\s+(?:default\s+)?)?(?:abstract\s+)?class\s+([A-Za-z_$][\w$]*)/,
    /^\s*export\s+(?:interface|type|enum)\s+([A-Za-z_$][\w$]*)/,
    /^\s*export\s+(?:const|let)\s+([A-Za-z_$][\w$]*)\s*=/,
  ],
  py: [
    /^(?:async\s+)?def\s+([A-Za-z_]\w*)\s*\(([^)]{0,80})/,
    /^class\s+([A-Za-z_]\w*)/,
  ],
  go: [
    /^func\s+(?:\([^)]+\)\s+)?([A-Za-z_]\w*)\s*\(([^)]{0,80})/,
    /^type\s+([A-Za-z_]\w*)\s+(?:struct|interface)\b/,
  ],
  rs: [
    /^\s*pub(?:\([^)]*\))?\s+(?:async\s+)?fn\s+([A-Za-z_]\w*)\s*(?:<[^>]*>)?\(([^)]{0,80})/,
    /^\s*pub(?:\([^)]*\))?\s+(?:struct|enum|trait|type)\s+([A-Za-z_]\w*)/,
    /^\s*impl(?:<[^>]*>)?\s+([A-Za-z_]\w*)/,
  ],
  dart: [
    /^\s*(?:abstract\s+|sealed\s+|base\s+|final\s+|interface\s+)?(?:class|mixin|enum|extension|typedef)\s+([A-Za-z_]\w*)/,
    /^(?:Future<[^>]+>|[A-Za-z_]\w*\??)\s+([a-zA-Z_]\w*)\s*\(([^)]{0,80})/,
  ],
  jvm: [
    /^\s*(?:public\s+|internal\s+|private\s+|protected\s+)?(?:abstract\s+|final\s+|sealed\s+|data\s+)?(?:class|interface|record|enum|object)\s+([A-Za-z_]\w*)/,
    /^\s*(?:public\s+|internal\s+)?(?:suspend\s+)?fun\s+([A-Za-z_]\w*)\s*\(([^)]{0,80})/,
  ],
  swift: [
    /^\s*(?:public\s+|open\s+|internal\s+)?(?:final\s+)?(?:class|struct|enum|protocol|actor)\s+([A-Za-z_]\w*)/,
    /^\s*(?:public\s+|open\s+|internal\s+)?func\s+([A-Za-z_]\w*)\s*\(([^)]{0,80})/,
  ],
  php: [
    /^\s*(?:abstract\s+|final\s+)?(?:class|interface|trait|enum)\s+([A-Za-z_]\w*)/,
    /^\s*(?:public\s+)?(?:static\s+)?function\s+([A-Za-z_]\w*)\s*\(([^)]{0,80})/,
  ],
  rb: [
    /^\s*(?:module|class)\s+([A-Z]\w*(?:::[A-Z]\w*)*)/,
    /^\s*def\s+(?:self\.)?([a-zA-Z_]\w*[!?=]?)/,
  ],
  cs: [
    /^\s*(?:public\s+|internal\s+)?(?:sealed\s+|abstract\s+|static\s+|partial\s+)?(?:class|interface|struct|record|enum)\s+([A-Za-z_]\w*)/,
  ],
  ex: [
    /^\s*defmodule\s+([A-Za-z0-9_.]+)/,
    /^\s*def\s+([a-z_]\w*[!?]?)/,
  ],
};

const EXT_LANG = new Map([
  ['.js', 'js'], ['.jsx', 'js'], ['.mjs', 'js'], ['.cjs', 'js'], ['.ts', 'js'], ['.tsx', 'js'], ['.mts', 'js'], ['.cts', 'js'],
  ['.py', 'py'],
  ['.go', 'go'],
  ['.rs', 'rs'],
  ['.dart', 'dart'],
  ['.java', 'jvm'], ['.kt', 'jvm'], ['.kts', 'jvm'],
  ['.swift', 'swift'],
  ['.php', 'php'],
  ['.rb', 'rb'],
  ['.cs', 'cs'],
  ['.ex', 'ex'], ['.exs', 'ex'],
]);

function walkFiles(dir, depth = 0, out = [], state = { truncated: false }) {
  if (depth > MAX_DEPTH || out.length >= MAX_FILES) {
    state.truncated = true;
    return { files: out, truncated: state.truncated };
  }
  let entries;
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return { files: out, truncated: state.truncated };
  }
  entries.sort((a, b) => a.name.localeCompare(b.name));
  for (const entry of entries) {
    if (out.length >= MAX_FILES) {
      state.truncated = true;
      break;
    }
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (IGNORE_DIRS.has(entry.name)) continue;
      walkFiles(full, depth + 1, out, state);
    } else if (entry.isFile()) {
      const ext = path.extname(entry.name).toLowerCase();
      if (EXT_LANG.has(ext)) out.push(full);
    }
  }
  return { files: out, truncated: state.truncated };
}

function extractSymbols(filePath, lang) {
  const patterns = EXTRACTORS[lang];
  if (!patterns) return [];
  let text;
  try {
    text = readBounded(filePath, MAX_FILE_BYTES).toString('utf8');
  } catch {
    return [];
  }
  const seen = new Set();
  const symbols = [];
  for (const line of text.split(/\r?\n/)) {
    for (const re of patterns) {
      const match = re.exec(line);
      if (!match) continue;
      const name = match[1];
      if (!name || name === 'if' || name === 'for' || name === 'while' || name === 'switch' || name === 'return' || seen.has(name)) continue;
      seen.add(name);
      symbols.push(name);
      break;
    }
    if (symbols.length >= MAX_SYMBOLS_PER_FILE) break;
  }
  return symbols;
}

const { files, truncated: walkTruncated } = walkFiles(scanRoot);
const entries = [];
for (const file of files) {
  const rel = path.relative(realRoot, file).replace(/\\/g, '/');
  const lang = EXT_LANG.get(path.extname(file).toLowerCase());
  const symbols = extractSymbols(file, lang);
  if (symbols.length) entries.push({ file: rel, lang, symbols });
}
entries.sort((a, b) => a.file.localeCompare(b.file));

if (asJson) {
  const packed = [];
  let truncated = walkTruncated;
  for (const item of entries) {
    packed.push(item);
    const candidate = JSON.stringify({ root: path.basename(realRoot), truncated, files: packed });
    if (candidate.length > budgetChars) {
      packed.pop();
      truncated = true;
      break;
    }
  }
  const payload = JSON.stringify({ root: path.basename(realRoot), truncated, files: packed });
  console.log(payload.length <= budgetChars ? payload : JSON.stringify({ root: path.basename(realRoot), truncated: true, files: [] }));
  process.exit(0);
}

const lines = [`# Repo Map (${path.basename(realRoot)})`];
let used = lines[0].length;
let truncated = walkTruncated;
const footer = '\n... (truncated to --budget-chars)';
for (const item of entries) {
  const line = `${item.file}: ${item.symbols.join(', ')}`;
  if (used + 1 + line.length + footer.length > budgetChars) {
    truncated = true;
    break;
  }
  lines.push(line);
  used += 1 + line.length;
}
if (truncated && (used + footer.length <= budgetChars)) {
  lines.push('... (truncated to --budget-chars)');
}
console.log(lines.join('\n').slice(0, budgetChars));
