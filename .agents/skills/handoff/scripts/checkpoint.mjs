#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const usage = 'Usage: node .agents/skills/handoff/scripts/checkpoint.mjs [snapshot-id]';
const [expected, ...extra] = process.argv.slice(2);
const maxBytes = 8 * 1024 * 1024;
const maxUntrackedFiles = 512;
const exclusions = [
  '.scratch/handoff.md',
  '.scratch/last-gate.log',
  '.scratch/last-cmd.log',
  '.scratch/hook-audit.jsonl',
  '.scratch/hook-state.json',
  '.agents/memory/sprint/HANDOFF.md',
].map((file) => `:(top,exclude,literal)${file}`);

function fingerprint() {
  const cwd = fs.realpathSync(process.cwd());
  const git = (base, ...args) => execFileSync('git', args, {
    cwd: base,
    env: { ...process.env, GIT_OPTIONAL_LOCKS: '0' },
    stdio: ['ignore', 'pipe', 'ignore'],
    maxBuffer: maxBytes,
    timeout: 5000,
  });
  const top = git(cwd, 'rev-parse', '--show-toplevel').toString().replace(/\r?\n$/, '');
  const root = fs.realpathSync.native(top);
  const runGit = (...args) => git(root, ...args);

  const hash = createHash('sha256');
  const add = (value) => hash.update(`${Buffer.byteLength(value)}:`).update(value);
  add('aac-checkpoint-v2');
  add(process.version);
  add(runGit('rev-parse', '--verify', 'HEAD'));
  if (runGit('ls-files', '--unmerged', '-z').length > 0) throw new Error('Unmerged index');
  const tracked = runGit('ls-files', '-v', '-z', '--', ...exclusions).toString();
  if (/(?:^|\0)[a-zS] /.test(tracked)) throw new Error('Index suppresses worktree changes');

  const diff = ['--no-ext-diff', '--no-textconv', '--no-renames', '--no-color', '--full-index',
    '--ignore-submodules=none', '--submodule=short', 'HEAD', '--', ...exclusions];
  add(runGit('diff', '--cached', ...diff));
  const worktree = runGit('diff', ...diff);
  if (/^\+Subproject commit [a-f0-9]+-dirty$/m.test(worktree.toString())) throw new Error('Dirty submodule');
  add(worktree);

  const listing = runGit('ls-files', '--others', '--exclude-standard', '-z', '--', ...exclusions);
  const names = listing.toString('utf8');
  if (!listing.equals(Buffer.from(names))) throw new Error('Non-UTF-8 path');
  const files = names.split('\0').slice(0, -1).sort();
  if (files.length > maxUntrackedFiles) throw new Error('Untracked file limit');

  let remaining = maxBytes;
  for (const name of files) {
    const file = path.join(root, name);
    const parent = path.relative(root, fs.realpathSync(path.dirname(file)));
    if (path.isAbsolute(parent) || parent === '..' || parent.startsWith(`..${path.sep}`)) {
      throw new Error('Untracked path outside repository');
    }
    const info = fs.lstatSync(file);
    add(name);
    if (info.isSymbolicLink()) {
      add('link');
      add(fs.readlinkSync(file, { encoding: 'buffer' }));
      continue;
    }
    if (!info.isFile() || info.size > remaining) throw new Error('Unsupported untracked input');
    const fd = fs.openSync(file, fs.constants.O_RDONLY | (fs.constants.O_NOFOLLOW ?? 0));
    try {
      const content = Buffer.alloc(info.size + 1);
      let total = 0;
      while (total < content.length) {
        const n = fs.readSync(fd, content, total, content.length - total, null);
        if (n === 0) break;
        total += n;
      }
      if (total !== info.size) throw new Error('Untracked file changed');
      remaining -= info.size;
      add(`file:${info.mode & 0o111}`);
      add(content.subarray(0, info.size));
    } finally {
      fs.closeSync(fd);
    }
  }
  return `v1:${hash.digest('hex')}`;
}

if ((expected === '--help' || expected === '-h') && !extra.length) {
  console.log(usage);
} else if (extra.length || (expected !== undefined && !/^v1:[a-f0-9]{64}$/.test(expected))) {
  console.error(usage);
  process.exitCode = 2;
} else {
  try {
    const actual = fingerprint();
    if (expected === undefined) console.log(actual);
    else if (expected === actual) console.log('CURRENT');
    else {
      console.log('STALE');
      process.exitCode = 1;
    }
  } catch {
    // File names, contents and Git stderr may contain sensitive data.
    console.error('UNAVAILABLE: cannot fingerprint this repository state. Revalidate affected checks.');
    process.exitCode = 2;
  }
}
