const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const readBounded = require('./bounded-file.cjs');

const MAX_HASH_FILE_BYTES = 16 * 1024 * 1024;
const MAX_HASH_BYTES = 32 * 1024 * 1024;

function hashCodemapFiles(root, paths, budget = MAX_HASH_BYTES) {
  const hash = crypto.createHash('sha256');
  const realRoot = fs.realpathSync.native(root);
  for (const rel of [...new Set(paths)].sort()) {
    if (typeof rel !== 'string' || !rel || path.isAbsolute(rel) || rel.includes('\0')
        || rel.split(/[\\/]/).some((part) => !part || part === '.' || part === '..')) {
      throw new Error('Unsafe CODEMAP input path.');
    }
    const file = path.resolve(realRoot, rel);
    const info = fs.lstatSync(file, { throwIfNoEntry: false });
    if (!info?.isFile()) {
      hash.update(`${rel}:MISSING\0`);
      continue;
    }
    const parent = fs.realpathSync.native(path.dirname(file));
    const relative = path.relative(realRoot, parent);
    if (path.isAbsolute(relative) || relative === '..' || relative.startsWith(`..${path.sep}`)) {
      throw new Error('CODEMAP input escapes the workspace.');
    }
    if (info.size > MAX_HASH_FILE_BYTES || info.size > budget) throw new Error('CODEMAP input exceeds the hash budget.');
    const bytes = readBounded(file, Math.min(MAX_HASH_FILE_BYTES, budget));
    budget -= bytes.length;
    hash.update(`${rel}:`);
    hash.update(bytes.includes(0) ? bytes : bytes.toString('utf8').replace(/\r\n/g, '\n'));
    hash.update('\0');
  }
  return hash.digest('hex').slice(0, 16);
}

module.exports = hashCodemapFiles;
