const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { inspect } = require('node:util');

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

// A core value represents n × 10^e, divided by denominator for a rational root.
function asFraction({n, e, denominator = 1n}) {
  if (e < 0) return [n, denominator * 10n ** BigInt(-e)];
  return [n * 10n ** BigInt(e), denominator];
}

function check(input, actual, expected) {
  assert.deepEqual(actual, expected, `${input}: expected ${inspect(expected)}, got ${inspect(actual)}`);
}

// Each row describes (qx − p)(sx − r). Scaling by −1 preserves its roots.
const factorPairs = [
  {q:3n, p:-2n, s:2n, r:1n},   // 6x² + x − 2
  {q:3n, p:1n, s:3n, r:1n},    // (3x − 1)²
  {q:1n, p:0n, s:3n, r:1n},    // 0 and 1/3, as in PR #76
  {q:3n, p:10n, s:2n, r:-3n},  // 10/3 has a nonzero decimal exponent in the core
  {q:4n, p:-2n, s:6n, r:-3n},  // equal roots from differently scaled factors
  {q:1n, p:2n, s:1n, r:3n},
];
for (const {q, p, s, r} of factorPairs) {
  for (const scale of [1n, -1n]) {
    const [a, b, c] = [scale*q*s, -scale*(q*r + s*p), scale*p*r];
    const input = `a,b,c = [${a}, ${b}, ${c}]`;
    test('Exact roots from factors: ' + input, () => {
      const core = loadQuadraticCore();
      const analysis = core.decimalAnalysis([a, b, c].map(String));
      const radical = core.rationalRadical(analysis.D);
      assert.ok(radical, `${input}: expected a rational square root of D, got ${inspect(radical)}`);
      const actual = Array.from(core.rationalQuadraticRoots(analysis, radical), asFraction);
      const expected = p*s === r*q ? [[p, q]] : [[p, q], [r, s]];
      check(input + ' root count', actual.length, expected.length);
      for (const [num, den] of expected) {
        assert.ok(actual.some(([u, v]) => v !== 0n && u*den === num*v),
          `${input}: expected root ${num}/${den}, got ${inspect(actual)}`);
      }
      for (const [u, v] of actual) {
        check(`${input}, x = ${u}/${v}, a·u² + b·u·v + c·v²`, a*u*u + b*u*v + c*v*v, 0n);
      }
    });
  }
}

test('No real roots: x² + 1 = 0', () => {
  const core = loadQuadraticCore();
  const analysis = core.decimalAnalysis(['1', '0', '1']);
  check('x² + 1 = 0, real roots', Array.from(core.decimalRoots(analysis)), []);
});

// Small integers and halves make expansion of a(x − h)² + k exact in JavaScript.
const vertexCases = [
  {a:-2, h:1.5, k:3.5, d:0.5},
  {a:1, h:-1.5, k:-0.5, d:1},
  {a:0.5, h:0, k:2, d:0.5},
  {a:-1, h:-2, k:0, d:1.5},
];
for (const {a, h, k, d} of vertexCases) {
  const input = `a=${a}, h=${h}, k=${k}, d=${d}`;
  test('Vertex and symmetry: ' + input, () => {
    const core = loadQuadraticCore();
    const analysis = core.decimalAnalysis([a, -2*a*h, a*h*h + k].map(String));
    check(input + ' vertex', Array.from(core.decimalVertex(analysis)), [h, k]);
    // The chosen values are multiples of 1/8. Cross-multiply to check f(x) exactly.
    const sideValue = k + a*d*d;
    for (const [x, expected] of [[h, k], [h-d, sideValue], [h+d, sideValue]]) {
      const value = core.exactPolynomialValue(analysis.coefficients, core.parseDecimal(String(x)));
      const [u, v] = asFraction(value);
      assert.ok(v !== 0n && 8n*u === BigInt(8*expected)*v,
        `${input}, f(${x}): expected ${expected}, got ${u}/${v}`);
    }
  });
}

// D = 4(1 − c). Passing the original string keeps the digits on either side of 1.
for (const [c, sign, count] of [['0.9999999999999999', 1, 2], ['1', 0, 1], ['1.0000000000000001', -1, 0]]) {
  const input = `x² − 2x + ${c} = 0`;
  test('Discriminant boundary: ' + input, () => {
    const core = loadQuadraticCore();
    const analysis = core.decimalAnalysis(['1', '-2', c]);
    check(input + ' discriminant sign', analysis.sign, sign);
    const roots = Array.from(core.decimalRoots(analysis));
    assert.ok(roots.every(Number.isFinite), `${input}: expected finite real roots, got ${inspect(roots)}`);
    check(input + ' root count', roots.length, count);
    check(input + ' distinct root count', new Set(roots).size, count);
    if (sign === 0) check(input + ' repeated root', roots, [1]);
  });
}
