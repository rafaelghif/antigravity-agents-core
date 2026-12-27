import { execFileSync, spawnSync } from 'node:child_process';

const files = execFileSync('git', ['ls-files', '-z', '--', '*.cjs', '*.mjs'], { encoding: 'utf8' });
for (const file of files.split('\0').filter(Boolean)) {
  const result = spawnSync(process.execPath, ['--check', '--', file], { encoding: 'utf8' });
  if (result.status !== 0) {
    process.stderr.write('Syntax check failed: ' + file + '\n' + (result.stderr || result.error?.message || ''));
    process.exitCode = 1;
  }
}
