import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const required = ['package.json', 'README.md', 'bin/cli.mjs', '.agents/hooks.json', '.agents/policy-rules.cjs',
  '.agents/git-guard.cjs', '.agents/stop-quality.cjs', '.agents/bounded-file.cjs',
  '.agents/session-start.cjs', '.agents/harness-config.cjs'];

export function checkInventory(files) {
  const paths = new Set(files);
  for (const file of required) {
    if (!paths.has(file)) throw new Error('Missing path: ' + file);
  }
  for (const file of paths) {
    if (/^(?:[\\/]|[A-Za-z]:)|(?:^|\/)\.\.(?:\/|$)|\\/.test(file)
      || /(?:^|\/)(?:\.agents\/memory|\.scratch|\.git)(?:\/|$)/i.test(file)
      || /(?:^|\/)(?:harness\.json|mcp_config\.json|mcp\.env|\.npmrc|\.env(?:\..+)?|credentials\.json|id_rsa|[^/]+\.(?:key|pem|p12))$/i.test(file)) {
      throw new Error('Forbidden path: ' + file);
    }
  }
}

function verifyPackage() {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'aac-pack-'));
  try {
    const pack = (...flags) => {
      const inventory = JSON.parse(execFileSync(process.execPath, [process.env.npm_execpath,
        'pack', '--offline', '--ignore-scripts', '--json', '--pack-destination', tmp, ...flags],
      { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }));
      const [result] = Object.values(inventory);
      const files = result.files.map(entry => entry.path);
      checkInventory(files);
      return { files, archive: path.join(tmp, path.basename(result.filename)) };
    };
    const expected = pack('--dry-run').files;
    const { files, archive } = pack();
    const listed = execFileSync('tar', ['-tzf', archive], { encoding: 'utf8' })
      .trimEnd().split(/\r?\n/).map(entry => {
        if (!entry.startsWith('package/')) throw new Error('Unexpected path: ' + entry);
        return entry.slice(8);
      });
    checkInventory(listed);
    const actual = new Set(listed);
    const planned = new Set(expected);
    const packed = new Set(files);
    for (const file of new Set([...listed, ...files, ...expected])) {
      if (!actual.has(file) || !planned.has(file) || !packed.has(file)) throw new Error('Inventory mismatch: ' + file);
    }
    execFileSync('tar', ['-xzf', archive, '-C', tmp]);
    const readme = fs.readFileSync(path.join(tmp, 'package/README.md'));
    if (!readme.toString('utf8').trim() || !readme.equals(fs.readFileSync('README.md'))) {
      throw new Error('Packed README does not match the source README');
    }
    const cwd = path.join(tmp, 'empty');
    fs.mkdirSync(cwd);
    const help = execFileSync(process.execPath, [path.join(tmp, 'package/bin/cli.mjs'), '--help'],
      { cwd, encoding: 'utf8', timeout: 10000, env: { PATH: process.env.PATH, SystemRoot: process.env.SystemRoot, npm_config_offline: 'true' } });
    if (!help.includes('Usage:') || fs.readdirSync(cwd).length) throw new Error('Packed CLI help failed');
    process.stdout.write('Verified ' + actual.size + ' package paths and offline CLI help.\n');
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try { verifyPackage(); }
  catch (error) {
    process.stderr.write((/^(Missing path|Forbidden path|Unexpected path|Inventory mismatch):|^Packed README does not match/.test(error.message)
      ? error.message : 'Package verification failed') + '\n');
    process.exitCode = 1;
  }
}
