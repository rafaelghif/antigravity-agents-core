const fs = require('node:fs');
const path = require('node:path');
const readBounded = require('./bounded-file.cjs');

const HARNESS_CONFIG_REL = path.join('.agents', 'harness.json');
const MAX_CONFIG_BYTES = 64 * 1024;
const MAX_EXEMPT_FILES = 128;
const MAX_SYNTAX_RULES = 32;
const MAX_ARCH_COMMANDS = 8;
const MAX_ARGS = 16;
const ALLOWED_TOP_KEYS = new Set([
  'version', 'exemptFiles', 'syntax', 'gates', 'arch', 'stop',
  'enforcement', 'codemap', 'sqlGuard', 'ticketScope', 'initCommand',
]);
const ALLOWED_STOP_KEYS = new Set(['maxRetries', 'verifyMarkdown']);
const ALLOWED_ENFORCEMENT_KEYS = new Set(['staleIndex', 'scopeDrift', 'sqlGuard', 'prodConsole', 'localhostUrl']);
const ALLOWED_ENFORCEMENT_MODES = new Set(['warn', 'strict', 'off']);
const ALLOWED_CODEMAP_KEYS = new Set(['maxBytes', 'legacyPaths', 'excludeGlobs']);
const ALLOWED_SQL_GUARD_KEYS = new Set(['allowDestructive']);
const ALLOWED_TICKET_SCOPE_KEYS = new Set(['maxTouchpoints']);
const ALLOWED_INIT_COMMAND_KEYS = new Set(['command', 'timeoutMs']);
const ALLOWED_GATE_ITEM_KEYS = new Set(['gate', 'command']);
const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const EXT_RE = /^\.[a-z0-9]{1,12}$/i;
const SHELL_META_RE = /[;&|`$<>%\r\n^]/;
const WIN_SHELL_EXTRA_RE = /["!()]/;
const isDirectWinBinary = (bin) => bin === process.execPath || (typeof bin === 'string' && path.isAbsolute(bin) && /\.(?:exe|com)$/i.test(bin));
const MAX_CODEMAP_LIST = 64;

function defaultHarnessConfig() {
  return {
    version: 1,
    exemptFiles: [],
    syntax: {},
    gates: null,
    arch: [],
    stop: { maxRetries: null, verifyMarkdown: false },
    enforcement: {
      staleIndex: 'warn',
      scopeDrift: 'warn',
      sqlGuard: 'warn',
      prodConsole: 'warn',
      localhostUrl: 'warn',
    },
    codemap: { maxBytes: 18000, legacyPaths: [], excludeGlobs: [] },
    sqlGuard: { allowDestructive: false },
    ticketScope: { maxTouchpoints: 8 },
    initCommand: null,
  };
}

function isPlainObject(val) {
  return Boolean(val) && typeof val === 'object' && !Array.isArray(val);
}

function assertNoForbiddenKeys(obj, label) {
  for (const key of Object.keys(obj)) {
    if (FORBIDDEN_KEYS.has(key)) throw new Error(`Invalid harness.json: forbidden key '${key}' in ${label}.`);
  }
}

function normalizeRelPath(raw) {
  if (typeof raw !== 'string' || !raw.trim() || raw.includes('\0')) {
    throw new Error('Invalid harness.json: exemptFiles entries must be non-empty relative paths.');
  }
  const normalized = raw.trim().replace(/\\/g, '/').replace(/^\.\//, '');
  if (path.isAbsolute(normalized) || /^[A-Za-z]:/.test(normalized)) {
    throw new Error(`Invalid harness.json: exemptFiles entry '${raw}' must be relative.`);
  }
  const segments = normalized.split('/');
  if (segments.some((s) => s === '..' || s === '.' || s === '')) {
    throw new Error(`Invalid harness.json: exemptFiles entry '${raw}' contains unsafe path segment.`);
  }
  return normalized;
}

function validateCommandArray(arr, label) {
  if (!Array.isArray(arr) || arr.length === 0 || arr.length > MAX_ARGS) {
    throw new Error(`Invalid harness.json: ${label} must be a non-empty array of 1..${MAX_ARGS} strings.`);
  }
  const needsShellCheck = process.platform === 'win32' && !isDirectWinBinary(arr[0]);
  return arr.map((item) => {
    if (typeof item !== 'string' || !item.trim() || item.includes('\0')) {
      throw new Error(`Invalid harness.json: ${label} elements must be non-empty strings.`);
    }
    if (process.platform === 'win32' && (SHELL_META_RE.test(item) || (needsShellCheck && WIN_SHELL_EXTRA_RE.test(item)))) {
      throw new Error(`Invalid harness.json: ${label} element contains unsafe Windows shell metacharacter.`);
    }
    return item;
  });
}

function validateHarnessConfig(raw) {
  if (!isPlainObject(raw)) throw new Error('Invalid harness.json: root must be a JSON object.');
  assertNoForbiddenKeys(raw, 'root');
  for (const key of Object.keys(raw)) {
    if (!ALLOWED_TOP_KEYS.has(key)) throw new Error(`Invalid harness.json: unknown key '${key}'.`);
  }
  if (raw.version !== 1 && raw.version !== 2) {
    throw new Error('Invalid harness.json: version must be 1 or 2. Set "version": 2 for new configs (v1 remains supported).');
  }

  const out = defaultHarnessConfig();
  out.version = raw.version;

  if (raw.exemptFiles !== undefined) {
    if (!Array.isArray(raw.exemptFiles) || raw.exemptFiles.length > MAX_EXEMPT_FILES) {
      throw new Error(`Invalid harness.json: exemptFiles must be an array of at most ${MAX_EXEMPT_FILES} paths.`);
    }
    out.exemptFiles = raw.exemptFiles.map(normalizeRelPath);
  }

  if (raw.syntax !== undefined) {
    if (!isPlainObject(raw.syntax)) throw new Error('Invalid harness.json: syntax must be an object.');
    assertNoForbiddenKeys(raw.syntax, 'syntax');
    const entries = Object.entries(raw.syntax);
    if (entries.length > MAX_SYNTAX_RULES) {
      throw new Error(`Invalid harness.json: syntax supports at most ${MAX_SYNTAX_RULES} extensions.`);
    }
    for (const [ext, cmd] of entries) {
      if (!EXT_RE.test(ext)) throw new Error(`Invalid harness.json: invalid syntax extension '${ext}'.`);
      out.syntax[ext.toLowerCase()] = validateCommandArray(cmd, `syntax.${ext}`);
    }
  }

  if (raw.gates !== undefined) {
    if (!isPlainObject(raw.gates)) throw new Error('Invalid harness.json: gates must be an object.');
    assertNoForbiddenKeys(raw.gates, 'gates');
    out.gates = {};
    for (const [manifest, list] of Object.entries(raw.gates)) {
      if (!manifest.trim() || manifest.includes('/') || manifest.includes('\\') || manifest.includes('\0')) {
        throw new Error(`Invalid harness.json: invalid gates key '${manifest}'.`);
      }
      if (!Array.isArray(list) || list.length > 16) {
        throw new Error(`Invalid harness.json: gates.${manifest} must be an array of at most 16 checks.`);
      }
      out.gates[manifest] = list.map((item, idx) => {
        if (!isPlainObject(item)) throw new Error(`Invalid harness.json: gates.${manifest}[${idx}] must be an object.`);
        assertNoForbiddenKeys(item, `gates.${manifest}[${idx}]`);
        for (const key of Object.keys(item)) {
          if (!ALLOWED_GATE_ITEM_KEYS.has(key)) {
            throw new Error(`Invalid harness.json: unknown key 'gates.${manifest}[${idx}].${key}'.`);
          }
        }
        if (typeof item.gate !== 'string' || !/^[a-z0-9_-]{1,32}$/i.test(item.gate)) {
          throw new Error(`Invalid harness.json: gates.${manifest}[${idx}].gate must be a short alphanumeric id.`);
        }
        return {
          gate: item.gate,
          command: validateCommandArray(item.command, `gates.${manifest}[${idx}].command`),
        };
      });
    }
  }

  if (raw.arch !== undefined) {
    if (!Array.isArray(raw.arch) || raw.arch.length > MAX_ARCH_COMMANDS) {
      throw new Error(`Invalid harness.json: arch must be an array of at most ${MAX_ARCH_COMMANDS} commands.`);
    }
    out.arch = raw.arch.map((cmd, idx) => validateCommandArray(cmd, `arch[${idx}]`));
  }

  if (raw.stop !== undefined) {
    if (!isPlainObject(raw.stop)) throw new Error('Invalid harness.json: stop must be an object.');
    assertNoForbiddenKeys(raw.stop, 'stop');
    for (const key of Object.keys(raw.stop)) {
      if (!ALLOWED_STOP_KEYS.has(key)) throw new Error(`Invalid harness.json: unknown key 'stop.${key}'.`);
    }
    if (raw.stop.maxRetries !== undefined) {
      if (!Number.isInteger(raw.stop.maxRetries) || raw.stop.maxRetries < 1 || raw.stop.maxRetries > 10) {
        throw new Error('Invalid harness.json: stop.maxRetries must be an integer between 1 and 10.');
      }
      out.stop.maxRetries = raw.stop.maxRetries;
    }
    if (raw.stop.verifyMarkdown !== undefined) {
      if (typeof raw.stop.verifyMarkdown !== 'boolean') {
        throw new Error('Invalid harness.json: stop.verifyMarkdown must be a boolean.');
      }
      out.stop.verifyMarkdown = raw.stop.verifyMarkdown;
    }
  }

  if (raw.enforcement !== undefined) {
    if (!isPlainObject(raw.enforcement)) {
      throw new Error('Invalid harness.json: enforcement must be an object mapping sensor names to "warn" | "strict" | "off".');
    }
    assertNoForbiddenKeys(raw.enforcement, 'enforcement');
    for (const [key, mode] of Object.entries(raw.enforcement)) {
      if (!ALLOWED_ENFORCEMENT_KEYS.has(key)) {
        throw new Error(`Invalid harness.json: unknown key 'enforcement.${key}'. Allowed: ${[...ALLOWED_ENFORCEMENT_KEYS].join(', ')}.`);
      }
      if (!ALLOWED_ENFORCEMENT_MODES.has(mode)) {
        throw new Error(`Invalid harness.json: enforcement.${key} must be "warn", "strict", or "off".`);
      }
      out.enforcement[key] = mode;
    }
  }

  if (raw.codemap !== undefined) {
    if (!isPlainObject(raw.codemap)) {
      throw new Error('Invalid harness.json: codemap must be an object ({ maxBytes, legacyPaths, excludeGlobs }).');
    }
    assertNoForbiddenKeys(raw.codemap, 'codemap');
    for (const key of Object.keys(raw.codemap)) {
      if (!ALLOWED_CODEMAP_KEYS.has(key)) {
        throw new Error(`Invalid harness.json: unknown key 'codemap.${key}'. Allowed: ${[...ALLOWED_CODEMAP_KEYS].join(', ')}.`);
      }
    }
    if (raw.codemap.maxBytes !== undefined) {
      if (!Number.isInteger(raw.codemap.maxBytes) || raw.codemap.maxBytes < 4096 || raw.codemap.maxBytes > 65536) {
        throw new Error('Invalid harness.json: codemap.maxBytes must be an integer between 4096 and 65536.');
      }
      out.codemap.maxBytes = raw.codemap.maxBytes;
    }
    if (raw.codemap.legacyPaths !== undefined) {
      if (!Array.isArray(raw.codemap.legacyPaths) || raw.codemap.legacyPaths.length > MAX_CODEMAP_LIST) {
        throw new Error(`Invalid harness.json: codemap.legacyPaths must be an array of at most ${MAX_CODEMAP_LIST} relative paths.`);
      }
      out.codemap.legacyPaths = raw.codemap.legacyPaths.map((entry) => {
        if (typeof entry !== 'string') {
          throw new Error('Invalid harness.json: codemap.legacyPaths entries must be non-empty relative paths.');
        }
        return normalizeRelPath(entry.trim().replace(/[\\/]+$/, ''));
      });
    }
    if (raw.codemap.excludeGlobs !== undefined) {
      if (!Array.isArray(raw.codemap.excludeGlobs) || raw.codemap.excludeGlobs.length > MAX_CODEMAP_LIST) {
        throw new Error(`Invalid harness.json: codemap.excludeGlobs must be an array of at most ${MAX_CODEMAP_LIST} strings.`);
      }
      out.codemap.excludeGlobs = raw.codemap.excludeGlobs.map((item) => {
        if (typeof item !== 'string' || !item.trim() || item.includes('\0')) {
          throw new Error('Invalid harness.json: codemap.excludeGlobs entries must be non-empty strings.');
        }
        return item.trim();
      });
    }
  }

  if (raw.sqlGuard !== undefined) {
    if (!isPlainObject(raw.sqlGuard)) {
      throw new Error('Invalid harness.json: sqlGuard must be an object ({ allowDestructive }).');
    }
    assertNoForbiddenKeys(raw.sqlGuard, 'sqlGuard');
    for (const key of Object.keys(raw.sqlGuard)) {
      if (!ALLOWED_SQL_GUARD_KEYS.has(key)) {
        throw new Error(`Invalid harness.json: unknown key 'sqlGuard.${key}'. Allowed: allowDestructive.`);
      }
    }
    if (raw.sqlGuard.allowDestructive !== undefined) {
      if (typeof raw.sqlGuard.allowDestructive !== 'boolean') {
        throw new Error('Invalid harness.json: sqlGuard.allowDestructive must be a boolean.');
      }
      out.sqlGuard.allowDestructive = raw.sqlGuard.allowDestructive;
    }
  }

  if (raw.ticketScope !== undefined) {
    if (!isPlainObject(raw.ticketScope)) {
      throw new Error('Invalid harness.json: ticketScope must be an object ({ maxTouchpoints }).');
    }
    assertNoForbiddenKeys(raw.ticketScope, 'ticketScope');
    for (const key of Object.keys(raw.ticketScope)) {
      if (!ALLOWED_TICKET_SCOPE_KEYS.has(key)) {
        throw new Error(`Invalid harness.json: unknown key 'ticketScope.${key}'. Allowed: maxTouchpoints.`);
      }
    }
    if (raw.ticketScope.maxTouchpoints !== undefined) {
      if (!Number.isInteger(raw.ticketScope.maxTouchpoints) || raw.ticketScope.maxTouchpoints < 1 || raw.ticketScope.maxTouchpoints > 32) {
        throw new Error('Invalid harness.json: ticketScope.maxTouchpoints must be an integer between 1 and 32.');
      }
      out.ticketScope.maxTouchpoints = raw.ticketScope.maxTouchpoints;
    }
  }

  if (raw.initCommand !== undefined && raw.initCommand !== null) {
    if (!isPlainObject(raw.initCommand)) {
      throw new Error('Invalid harness.json: initCommand must be an object { command: string[], timeoutMs?: number } (never a shell string).');
    }
    assertNoForbiddenKeys(raw.initCommand, 'initCommand');
    for (const key of Object.keys(raw.initCommand)) {
      if (!ALLOWED_INIT_COMMAND_KEYS.has(key)) {
        throw new Error(`Invalid harness.json: unknown key 'initCommand.${key}'. Allowed: command, timeoutMs.`);
      }
    }
    const command = validateCommandArray(raw.initCommand.command, 'initCommand.command');
    let timeoutMs = 15000;
    if (raw.initCommand.timeoutMs !== undefined) {
      if (!Number.isInteger(raw.initCommand.timeoutMs) || raw.initCommand.timeoutMs < 1000 || raw.initCommand.timeoutMs > 60000) {
        throw new Error('Invalid harness.json: initCommand.timeoutMs must be an integer between 1000 and 60000.');
      }
      timeoutMs = raw.initCommand.timeoutMs;
    }
    out.initCommand = { command, timeoutMs };
  }

  return out;
}

function parseHarnessConfig(bytes) {
  if (bytes.length > MAX_CONFIG_BYTES) throw new Error('Invalid harness.json: config exceeds 64 KiB.');
  let parsed;
  try {
    parsed = JSON.parse(bytes.toString('utf8'));
  } catch (err) {
    throw new Error(`Invalid harness.json: malformed JSON (${err.message}).`);
  }
  return validateHarnessConfig(parsed);
}

function loadHarnessConfig(rootDir) {
  if (!rootDir || typeof rootDir !== 'string' || !path.isAbsolute(rootDir)) return defaultHarnessConfig();
  const configPath = path.join(rootDir, HARNESS_CONFIG_REL);
  if (!fs.existsSync(configPath)) return defaultHarnessConfig();
  return parseHarnessConfig(readBounded(configPath, MAX_CONFIG_BYTES));
}

function isExemptFromConfig(filePath, rootDir, config) {
  const cfg = config || loadHarnessConfig(rootDir);
  if (!cfg.exemptFiles.length || !filePath) return false;
  const fold = (p) => (process.platform === 'win32' || process.platform === 'darwin' ? p.toLowerCase() : p);
  let rel = String(filePath).replace(/\\/g, '/').replace(/^\.\//, '');
  if (rootDir && path.isAbsolute(filePath)) {
    try {
      const realRoot = fs.realpathSync.native(rootDir);
      const absTarget = fs.existsSync(filePath) ? fs.realpathSync.native(filePath) : path.resolve(filePath);
      rel = path.relative(realRoot, absTarget).replace(/\\/g, '/');
    } catch {
      rel = path.relative(rootDir, filePath).replace(/\\/g, '/');
    }
  } else if (rootDir) {
    const joined = path.resolve(rootDir, rel);
    if (fs.existsSync(joined)) {
      try {
        const realRoot = fs.realpathSync.native(rootDir);
        const realTarget = fs.realpathSync.native(joined);
        rel = path.relative(realRoot, realTarget).replace(/\\/g, '/');
      } catch {
        // Keep lexical rel fallback.
      }
    }
  }
  if (!rel || rel === '..' || rel.startsWith('../') || path.isAbsolute(rel)) return false;
  const targetNorm = fold(rel);
  return cfg.exemptFiles.some((e) => fold(e) === targetNorm);
}

module.exports = {
  HARNESS_CONFIG_REL,
  defaultHarnessConfig,
  validateHarnessConfig,
  parseHarnessConfig,
  loadHarnessConfig,
  isExemptFromConfig,
  normalizeRelPath,
};
