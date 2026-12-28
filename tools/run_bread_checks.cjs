// Run from the repository root with Playwright available on NODE_PATH.
const {spawnSync} = require('node:child_process');
const {readdirSync} = require('node:fs');
const {join} = require('node:path');
const {performance} = require('node:perf_hooks');

const files = readdirSync(__dirname, {withFileTypes: true})
  .filter(entry => entry.isFile() && /^check_bread_.*\.cjs$/.test(entry.name))
  .map(entry => entry.name)
  .sort();

if (!files.length) {
  console.error('No tools/check_bread_*.cjs files found (total 0).');
  process.exitCode = 1;
}

let failed = 0;
for (const file of files) {
  // The other scripts treat positional arguments as scenario filters.
  const test = file === 'check_bread_game.cjs';
  const args = [...(test ? ['--test'] : []), join(__dirname, file)];
  console.log('Starting ' + file);
  const start = performance.now();
  const result = spawnSync(process.execPath, args, {
    cwd: join(__dirname, '..'),
    stdio: 'inherit',
    timeout: (test ? 3 : 5) * 60_000,
    killSignal: 'SIGKILL',
  });
  const seconds = ((performance.now() - start) / 1000).toFixed(2);
  const ok = !result.error && result.status === 0;
  if (!ok) {
    failed++;
    // A timeout or spawn error has no usable exit status.
    console.error(result.error || result.signal || 'Exit code ' + result.status);
  }
  console.log([ok ? 'PASS' : 'FAIL', file, seconds + 's'].join(' '));
}

console.log('Bread checks: ' + files.length + ' total, ' + failed + ' failed.');
if (failed) process.exitCode = 1;
