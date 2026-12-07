const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const cases = [
  { name: 'two roots in solver order', inputs: ['1', '-2', '-3'], d: 16, roots: [3, -1], vertex: [1, -4] },
  { name: 'repeated root', inputs: ['1', '2', '1'], d: 0, roots: [-1], vertex: [-1, 0] },
  { name: 'no real roots', inputs: ['3', '2', '5'], d: -56, roots: [], vertex: [-1 / 3, 14 / 3] },
  { name: 'linear equation', inputs: ['0', '2', '-6'], d: 4, roots: [3] },
];

function loadQuadraticCore() {
  // Load only the two source files, in the same order as the workshop.
  const core = vm.createContext({});
  for (const file of ['decimal.js', 'quadratic.js']) {
    const filename = path.join(__dirname, '..', 'src', 'core', file);
    vm.runInContext(fs.readFileSync(filename, 'utf8'), core, { filename });
  }
  return core;
}

for (const { name, inputs, d, roots, vertex } of cases) {
  test('Standalone decimal core: ' + name, () => {
    const core = loadQuadraticCore();
    const analysis = core.decimalAnalysis(inputs);
    assert.equal(core.decimalNumber(analysis.D), d);
    assert.equal(analysis.sign, Math.sign(d));
    assert.deepEqual(Array.from(core.decimalRoots(analysis)), roots);
    // A linear equation has no quadratic vertex.
    if (vertex) assert.deepEqual(Array.from(core.decimalVertex(analysis)), vertex);
  });
}

test('Standalone quadratic value: 0.1x² + 0.2x at x = 0.1 is exactly 0.021', () => {
  const core = loadQuadraticCore();
  const coefficients = ['0.1', '0.2', '0'].map(core.parseDecimal);
  const value = core.exactPolynomialValue(coefficients, core.parseDecimal('0.1'));
  // Compare exact decimal parts without converting the result to Number.
  assert.deepEqual(value, core.parseDecimal('0.021'));
});

test('Standalone rational roots preserve the plus/minus branch order and exact thirds', () => {
  const core = loadQuadraticCore();
  const analysis = core.decimalAnalysis(['3', '-1', '0']);
  const roots = core.rationalQuadraticRoots(analysis, core.rationalRadical(analysis.D));

  // Compare exact numerators, decimal exponents and denominators before any display sorting.
  assert.deepEqual(Array.from(roots, ({n, e, denominator}) => [n, e, denominator]), [
    [1n, 0, 3n],
    [0n, 0, 1n],
  ]);
});
