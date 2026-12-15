// Run all browser checks, or pass Node test options and explicit files, e.g.
// node tools/run_chromium.cjs --test-name-pattern="Applied graphs" tools/check_lesson_variants.cjs
const {spawnSync} = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {createInterface} = require('node:readline');

async function main() {
  const args = process.argv.slice(2);
  if (!args.length) {
    // check_practice_feedback exports a helper used by check_labels.
    for (const file of fs.readdirSync(__dirname).sort()) {
      if (/^check_.*\.cjs$/.test(file) && file !== 'check_practice_feedback.cjs')
        args.push(path.join(__dirname, file));
    }
  }

  // Give both streams the same file before any filtering. Even a failed
  // child or a truncated terminal cannot lose the multiline Playwright log.
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mathlab-chromium-'));
  const log = path.join(dir, 'chromium.log');
  console.log('Full Chromium log:', log);
  const fd = fs.openSync(log, 'wx', 0o600);
  let result;
  try {
    result = spawnSync(process.execPath, ['--test', '--test-reporter=spec', '--test-concurrency=3', ...args], {
      stdio: ['ignore', fd, fd], windowsHide: true,
      env: {...process.env, DEBUG: 'pw:browser,pw:api', DEBUG_COLORS: '0', GRAPH_LOG_DIR: dir}
    });
  } finally {
    fs.closeSync(fd);
  }
  if (result.error) throw result.error;
  process.exitCode = result.status ?? 1;

  // Only shorten the console copy. Keep the entire failure block, including
  // call logs, indented stack frames and messages without the word "Error".
  let launches = 0;
  const lines = createInterface({input: fs.createReadStream(log), crlfDelay: Infinity});
  for await (const line of lines) {
    if (line.includes('pw:browser') && line.includes('<launched>')) launches++;
    if (result.status !== 0 ? !/^\S+ pw:(api|browser) /.test(line) : /^ℹ (tests|pass|fail|skipped|duration_ms) /.test(line))
      console.log(line);
  }
  console.log('Chromium launches', launches);
  if (result.signal) console.error('Test process stopped by', result.signal);
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
