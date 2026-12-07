const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

test('Standalone power-sum parser collects whole and reciprocal coefficients exactly', () => {
  const core = vm.createContext({});
  for (const file of ['decimal.js', 'polynomial-parser.js']) {
    const filename = path.join(__dirname, '..', 'src', 'core', file);
    vm.runInContext(fs.readFileSync(filename, 'utf8'), core, { filename });
  }

  // The constant exceeds Number's safe integer range; compare the exact decimal parts.
  const sum = core.readPowerSum('0.1x³ + 0.2x³ + 2x + 9007199254740993 + 0.1/x² + 0.2/x²');
  const parts = ({ n, e }) => [n, e];
  assert.deepEqual(Array.from(sum.coefficients, parts), [[3n, -1], [0n, 0], [2n, 0], [9007199254740993n, 0]]);
  assert.deepEqual(Array.from(sum.reciprocal, parts), [[3n, -1], [0n, 0], [0n, 0]]);
});
