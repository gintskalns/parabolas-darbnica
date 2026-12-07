const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { inspect } = require('node:util');
const { seededIntegers } = require('../tools/seeded-integers.cjs');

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

function checkFactorRoots(core, input, [a, b, c], expected) {
  const analysis = core.decimalAnalysis([a, b, c].map(String));
  // The factors give both endpoints, including coincident roots. Round only their final ratio.
  const [p, q] = expected[0], [r, s] = expected.at(-1);
  const midpoint = Number(p*s + r*q) / Number(2n*q*s);
  check(input + ' vertex x at root midpoint', core.decimalVertex(analysis)[0], midpoint);
  const radical = core.rationalRadical(analysis.D);
  assert.ok(radical, `${input}: expected a rational square root of D, got ${inspect(radical)}`);
  const actual = Array.from(core.rationalQuadraticRoots(analysis, radical), asFraction);
  check(input + ' root count', actual.length, expected.length);
  for (const [num, den] of expected) {
    assert.ok(actual.some(([u, v]) => v !== 0n && u*den === num*v),
      `${input}: expected root ${num}/${den}, got ${inspect(actual)}`);
  }
  for (const [u, v] of actual) {
    check(`${input}, x = ${u}/${v}, a·u² + b·u·v + c·v²`, a*u*u + b*u*v + c*v*v, 0n);
  }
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
      const expected = p*s === r*q ? [[p, q]] : [[p, q], [r, s]];
      checkFactorRoots(core, input, [a, b, c], expected);
    });
  }
}

test('No real roots: x² + 1 = 0', () => {
  const core = loadQuadraticCore();
  const analysis = core.decimalAnalysis(['1', '0', '1']);
  check('x² + 1 = 0, real roots', Array.from(core.decimalRoots(analysis)), []);
});

function checkVertex(core, input, {a, h, k, d}) {
  const analysis = core.decimalAnalysis([a, -2*a*h, a*h*h + k].map(String));
  check(input + ' vertex', Array.from(core.decimalVertex(analysis)), [h, k]);
  // The constructed values are multiples of 1/8. Cross-multiply to check f(x) exactly.
  const sideValue = k + a*d*d;
  for (const [x, expected] of [[h, k], [h-d, sideValue], [h+d, sideValue]]) {
    const value = core.exactPolynomialValue(analysis.coefficients, core.parseDecimal(String(x)));
    const [u, v] = asFraction(value);
    assert.ok(v !== 0n && 8n*u === BigInt(8*expected)*v,
      `${input}, f(${x}): expected ${expected}, got ${u}/${v}`);
  }
}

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
    checkVertex(core, input, {a, h, k, d});
  });
}

function checkRealRoots(core, input, analysis, sign, count) {
  check(input + ' discriminant sign', analysis.sign, sign);
  const roots = Array.from(core.decimalRoots(analysis));
  assert.ok(roots.every(Number.isFinite), `${input}: expected finite real roots, got ${inspect(roots)}`);
  check(input + ' root count', roots.length, count);
  check(input + ' distinct root count', new Set(roots).size, count);
  return roots;
}

// D = 4(1 − c). Passing the original string keeps the digits on either side of 1.
for (const [c, sign, count] of [['0.9999999999999999', 1, 2], ['1', 0, 1], ['1.0000000000000001', -1, 0]]) {
  const input = `x² − 2x + ${c} = 0`;
  test('Discriminant boundary: ' + input, () => {
    const core = loadQuadraticCore();
    const analysis = core.decimalAnalysis(['1', '-2', c]);
    const roots = checkRealRoots(core, input, analysis, sign, count);
    if (sign === 0) check(input + ' repeated root', roots, [1]);
  });
}

// Each group starts its own copy of the same generator, so it can be replayed alone.
const propertySeed = 20261208;

function generatedCase(number, input, expected, verify) {
  const label = `seed=${propertySeed}, case=${number}, ${inspect(input, {breakLength:Infinity})}`;
  // Include reproduction details even if the core throws before returning a value.
  assert.doesNotThrow(() => verify(label), label + ': expected ' + inspect(expected));
}

test('Seeded properties: 1000 factored equations have exact roots and their vertex at the midpoint', () => {
  const core = loadQuadraticCore(), integer = seededIntegers(propertySeed);
  for (let i=1; i<=1000; i++) {
    const q = BigInt(integer(1,12));
    let p = BigInt(integer(-18,18)), s = BigInt(integer(1,12)), r = BigInt(integer(-18,18));
    // Reserve cases for zero, negative and repeated roots, including unreduced factors.
    switch (i % 5) {
      case 0: p = 0n; break;
      case 1: p = -BigInt(integer(1,18)); break;
      case 2: {
        const multiple = BigInt(integer(1,4));
        r = p*multiple;
        s = q*multiple;
        break;
      }
    }
    const coefficients = [q*s, -(q*r + s*p), p*r];
    const expected = p*s === r*q ? [[p,q]] : [[p,q],[r,s]];
    generatedCase(i, {p,q,r,s,coefficients}, expected, label => {
      checkFactorRoots(core, label, coefficients, expected);
    });
  }
});

test('Seeded properties: 1000 vertices and symmetric pairs match vertex form', () => {
  const core = loadQuadraticCore(), integer = seededIntegers(propertySeed);
  for (let i=1; i<=1000; i++) {
    const a = (i%2 === 0 ? 1 : -1) * integer(1,10)/2;
    const h = integer(-16,16)/2, k = integer(-20,20)/2, d = integer(1,12)/2;
    const input = {a,h,k,d};
    generatedCase(i, input, {vertex:[h,k], sideValue:k+a*d*d}, label => {
      checkVertex(core, label, input);
    });
  }
});

test('Seeded properties: 334 complete discriminant triplets (1002 equations)', () => {
  const core = loadQuadraticCore(), integer = seededIntegers(propertySeed);
  let number = 0;
  for (let triple=0; triple<334; triple++) {
    const u = BigInt(integer(1,12)) * (triple%2 === 0 ? 1n : -1n);
    const v = BigInt(integer(-16,16));
    const places = integer(1,18), scale = 10n**BigInt(places);
    const epsilonUnits = BigInt(integer(1,9));
    for (const [direction, sign, count] of [[-1n,1,2], [0n,0,1], [1n,-1,0]]) {
      // Form c = v² + t in integer units of 10^(-places), and keep that precision in the input.
      const tUnits = direction*epsilonUnits;
      const coefficients = [String(u*u), String(2n*u*v), `${v*v*scale+tUnits}e-${places}`];
      const expectedDUnits = -4n*u*u*tUnits;
      generatedCase(++number, {u,v,tUnits,places,coefficients}, {sign,count,expectedDUnits}, label => {
        const analysis = core.decimalAnalysis(coefficients);
        const [n,den] = asFraction(analysis.D);
        check(label + ' discriminant in scaled units', n*scale, expectedDUnits*den);
        checkRealRoots(core, label, analysis, sign, count);
      });
    }
  }
});
