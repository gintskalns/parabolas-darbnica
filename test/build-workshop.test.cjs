const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const project = path.resolve(__dirname, '..');
const workshop = 'src/workshop.html.in';
const running = 'src/lessons/running.js';

function setup(t) {
  const temp = fs.realpathSync(os.tmpdir());
  const root = fs.mkdtempSync(path.join(temp, 'workshop-build-'));
  assert.equal(path.dirname(root), temp);
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));

  fs.cpSync(path.join(project, 'src'), path.join(root, 'src'), { recursive: true });
  fs.mkdirSync(path.join(root, 'tools'));
  for (const file of ['index.html', 'tools/build_workshop.cjs', 'tools/check_workshop_script.cjs']) {
    fs.copyFileSync(path.join(project, file), path.join(root, file));
  }
  return root;
}

function build(root, ...args) {
  const result = spawnSync(process.execPath, ['tools/build_workshop.cjs', ...args], { cwd: root, encoding: 'utf8' });
  assert.ifError(result.error);
  return result;
}

const output = root => fs.readFileSync(path.join(root, 'index.html'));
const add = (root, file, text) => fs.appendFileSync(path.join(root, file), text);

function rejectedWithoutWriting(root, expected, ...args) {
  const before = output(root);
  const result = build(root, ...args);
  assert.equal(result.status, 1, result.stderr);
  assert.match(result.stderr, expected);
  assert.deepEqual(output(root), before);
  return result.stderr;
}

test('Workshop builder keeps the original generated HTML bytes', t => {
  const root = setup(t);
  const original = output(root);
  const result = build(root);
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(output(root), original);
  const checked = build(root, '--check');
  assert.equal(checked.status, 0, checked.stderr);
});

test('Workshop builder rejects duplicate hillHeight before writing or comparing bytes', t => {
  const root = setup(t);
  const declaration = 'function hillHeight(){return 0}\n';
  const original = output(root).toString('utf8');
  const runningSource = fs.readFileSync(path.join(root, running), 'utf8');
  // running.js is included verbatim once. This reproduces the previous builder's bad output.
  const parts = original.split(runningSource);
  assert.equal(parts.length, 2);
  const prefix = parts[0] + runningSource;
  const line = prefix.split('\n').length;
  const diagnostic = new RegExp('Duplicate declaration "hillHeight" in index\\.html#workshop-script:' + line + '\\b');

  add(root, running, declaration);
  rejectedWithoutWriting(root, diagnostic);
  rejectedWithoutWriting(root, diagnostic, '--check');

  fs.writeFileSync(path.join(root, 'index.html'), prefix + declaration + parts[1]);
  rejectedWithoutWriting(root, diagnostic, '--check');
});

test('Workshop builder identifies an arbitrary conflicting outer function name', t => {
  const root = setup(t);
  const declaration = 'function buildNameFixture(){return 42}\n';
  add(root, 'src/lessons/hill-height.js', declaration);
  add(root, running, declaration);
  const diagnostic = /Duplicate declaration "buildNameFixture" in index\.html#workshop-script:\d+/;
  rejectedWithoutWriting(root, diagnostic);
  rejectedWithoutWriting(root, diagnostic, '--check');
});

test('Workshop builder allows separate scopes, script elements and text that resembles code', t => {
  const root = setup(t);
  add(root, running, [
    'function uniqueWorkshopFixture() { function localFixture() {} }',
    'function anotherWorkshopFixture() { function localFixture() {} }',
    '// function hillHeight() {}',
    'const textFixture = "function hillHeight() {}";',
    'var repeatedVarFixture; var repeatedVarFixture;',
    '',
  ].join('\n'));
  add(root, workshop, '\n<script id="independent-fixture">function hillHeight(){}</script>\n');
  const result = build(root);
  assert.equal(result.status, 0, result.stderr);
  const checked = build(root, '--check');
  assert.equal(checked.status, 0, checked.stderr);
});

test('Workshop builder distinguishes stale output and syntax errors from duplicate declarations', t => {
  const root = setup(t);
  add(root, 'index.html', '\n<!-- stale fixture -->\n');
  const stale = rejectedWithoutWriting(root, /index\.html is out of date/, '--check');
  assert.doesNotMatch(stale, /Duplicate declaration|syntax error/);

  // with is accepted in a classic script but rejected by the strict analysis copy.
  add(root, running, 'with ({}) {}\n');
  const stricter = rejectedWithoutWriting(root, /Strict-block syntax check failed in index\.html#workshop-script:\d+/, '--check');
  assert.doesNotMatch(stricter, /Duplicate declaration|index\.html is out of date/);

  add(root, running, 'function invalidFixture(;\n');
  for (const args of [[], ['--check']]) {
    const syntax = rejectedWithoutWriting(root, /JavaScript syntax error in index\.html#workshop-script:\d+/, ...args);
    assert.doesNotMatch(syntax, /Duplicate declaration|index\.html is out of date/);
  }
});

test('Workshop builder rejects ambiguous or missing workshop script boundaries', t => {
  const root = setup(t);
  const filename = path.join(root, workshop);
  const original = fs.readFileSync(filename, 'utf8');
  const opening = '<script id="workshop-script">';
  add(root, workshop, '\n<script id=\'workshop-script\'>function otherFixture(){}</script>\n');
  rejectedWithoutWriting(root, /Expected exactly one script with id="workshop-script".*found 2/, '--check');

  fs.writeFileSync(filename, original.replace(opening, '<script id="different-fixture">'));
  rejectedWithoutWriting(root, /Expected exactly one script with id="workshop-script".*found 0/);

  const start = original.indexOf(opening);
  const end = original.indexOf('</script>', start);
  assert.ok(start >= 0 && end > start);
  fs.writeFileSync(filename, original.slice(0, end) + original.slice(end + '</script>'.length));
  rejectedWithoutWriting(root, /Expected a classic <script id="workshop-script"> with a closing <\/script>/);
});
