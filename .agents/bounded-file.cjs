const fs = require('node:fs');

module.exports = function readBounded(file, limit) {
  const before = fs.lstatSync(file);
  if (!before.isFile() || before.size > limit) throw new Error('Unsupported file or size');
  const fd = fs.openSync(file, fs.constants.O_RDONLY | (fs.constants.O_NOFOLLOW ?? 0) | (fs.constants.O_NONBLOCK ?? 0));
  try {
    const current = fs.fstatSync(fd);
    if (!current.isFile() || current.ino !== before.ino || current.dev !== before.dev || current.size !== before.size) {
      throw new Error('File changed while opening');
    }
    const bytes = Buffer.alloc(current.size + 1);
    let total = 0;
    while (total < bytes.length) {
      const n = fs.readSync(fd, bytes, total, bytes.length - total, null);
      if (n === 0) break;
      total += n;
    }
    if (total !== current.size) throw new Error('File changed during read');
    return bytes.subarray(0, current.size);
  } finally {
    fs.closeSync(fd);
  }
};
