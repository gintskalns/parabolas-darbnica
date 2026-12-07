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

for (const { name, inputs, d, roots, vertex } of cases) {
  test('Standalone decimal core: ' + name, () => {
    // Load only the two source files, in the same order as the workshop.
    const core = vm.createContext({});
    for (const file of ['decimal.js', 'quadratic.js']) {
      const filename = path.join(__dirname, '..', 'src', 'core', file);
      vm.runInContext(fs.readFileSync(filename, 'utf8'), core, { filename });
    }

    const analysis = core.decimalAnalysis(inputs);
    assert.equal(core.decimalNumber(analysis.D), d);
    assert.equal(analysis.sign, Math.sign(d));
    assert.deepEqual(Array.from(core.decimalRoots(analysis)), roots);
    // A linear equation has no quadratic vertex.
    if (vertex) assert.deepEqual(Array.from(core.decimalVertex(analysis)), vertex);
  });
}
