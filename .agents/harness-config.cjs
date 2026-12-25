const fs = require('node:fs');
const path = require('node:path');
const readBounded = require('./bounded-file.cjs');

const HARNESS_CONFIG_REL = path.join('.agents', 'harness.json');
const MAX_CONFIG_BYTES = 64 * 1024;
const MAX_EXEMPT_FILES = 128;
const MAX_SYNTAX_RULES = 32;
const MAX_ARCH_COMMANDS = 8;
const MAX_ARGS = 16;
const ALLOWED_TOP_KEYS = new Set(['version', 'exemptFiles', 'syntax', 'gates', 'arch', 'stop']);
const ALLOWED_STOP_KEYS = new Set(['maxRetries', 'verifyMarkdown']);
const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const EXT_RE = /^\.[a-z0-9]{1,12}$/i;
const SHELL_META_RE = /[;&|`$<>%\r\n]/;

function defaultHarnessConfig() {
  return {
    version: 1,
    exemptFiles: [],
    syntax: {},
    gates: null,
    arch: [],
    stop: { maxRetries: null, verifyMarkdown: false },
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
  return arr.map((item) => {
    if (typeof item !== 'string' || !item.trim() || item.includes('\0')) {
      throw new Error(`Invalid harness.json: ${label} elements must be non-empty strings.`);
    }
    if (process.platform === 'win32' && SHELL_META_RE.test(item)) {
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
  if (raw.version !== 1) throw new Error('Invalid harness.json: version must be 1.');

  const out = defaultHarnessConfig();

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

  return out;
}

function loadHarnessConfig(rootDir) {
  if (!rootDir || typeof rootDir !== 'string' || !path.isAbsolute(rootDir)) {
    return defaultHarnessConfig();
  }
  const configPath = path.join(rootDir, HARNESS_CONFIG_REL);
  if (!fs.existsSync(configPath)) return defaultHarnessConfig();
  const rawText = readBounded(configPath, MAX_CONFIG_BYTES).toString('utf8');
  let parsed;
  try {
    parsed = JSON.parse(rawText);
  } catch (err) {
    throw new Error(`Invalid harness.json: malformed JSON (${err.message}).`);
  }
  return validateHarnessConfig(parsed);
}

function isExemptFromConfig(filePath, rootDir, config) {
  const cfg = config || loadHarnessConfig(rootDir);
  if (!cfg.exemptFiles.length || !filePath) return false;
  let rel = String(filePath).replace(/\\/g, '/').replace(/^\.\//, '');
  if (rootDir && path.isAbsolute(filePath)) {
    rel = path.relative(rootDir, filePath).replace(/\\/g, '/');
  }
  if (!rel || rel.startsWith('..') || path.isAbsolute(rel)) return false;
  return cfg.exemptFiles.includes(rel);
}

module.exports = {
  HARNESS_CONFIG_REL,
  defaultHarnessConfig,
  validateHarnessConfig,
  loadHarnessConfig,
  isExemptFromConfig,
  normalizeRelPath,
};
