import { readdirSync } from 'node:fs';
import path from 'node:path';
import { run } from 'node:test';
import { spec } from 'node:test/reporters';

function* discover(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory() && entry.name !== 'node_modules') yield* discover(file);
    if (entry.isFile() && entry.name.endsWith('.test.mjs')) yield file;
  }
}

const files = [...discover('tests')].sort();
let tests = 0;
let skipped = 0;
let failed = 0;

function count(event) {
  // Node reports a module that registered no tests as a passing file.
  if (event.details.type === 'suite' || (event.file && event.name.endsWith('.test.mjs') && path.resolve(event.name) === event.file)) return;
  tests++;
}

if (files.length) {
  const stream = run({ files });
  stream.on('test:pass', event => {
    count(event);
    if (event.skip !== undefined || event.todo !== undefined) skipped++;
  });
  stream.on('test:fail', event => {
    count(event);
    failed++;
  });
  for await (const chunk of stream.compose(spec)) process.stdout.write(chunk);
}

process.stdout.write(`Suite: tests ${tests}, skipped ${skipped}, failures ${failed}\n`);
if (!tests || skipped || failed) process.exitCode = 1;
