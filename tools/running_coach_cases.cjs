'use strict';
// Exercise the shipped functions, including the two shared source pools and V1 evidence rule.
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
function loadSources(...files) {
  const context = vm.createContext({});
  for (const file of files) {
    const filename = join(__dirname, '..', 'src', 'lessons', file);
    vm.runInContext(readFileSync(filename, 'utf8'), context, { filename });
  }
  return context;
}

const data = loadSources('training-week.js', 'rational-practice.js', 'hill-height.js');
const { weeks, hills, hillResults, hillHeight } = vm.runInContext(
  '({ weeks: trainingWeeks, hills: storyPools.hill, hillResults, hillHeight })', data
);
const adaptive = loadSources('adaptive-practice.js');
const coach = loadSources('running-coach-model.js');
const dependencies = {
  hillResults, hillHeight,
  newAdaptiveSession: adaptive.newAdaptiveSession,
  adaptiveRank: adaptive.adaptiveRank,
  observeAdaptiveStep: adaptive.observeAdaptiveStep
};

// Neither the model nor hill ranking can reach the shared rules through globals.
assert.ok(Object.keys(dependencies).every(name => !(name in coach)));
assert.ok(!('hillResults' in adaptive));
const model = coach.createRunningCoachModel(weeks, hills, dependencies);
const initial = [
  [12, 360, [1, 2]],
  [360, 5.5, 10.91],
  [[0, 3, 6], 0, 1, [11, 25]],
  [24, 132, 330, 120, 300],
  [38304, 63504, 2],
  [2, 380, 80, 80, 0, 4]
];
// Reference height in metres at an integer tenth of a kilometre.
function hillHeightAtTick([q, c], tick) {
  return (30000 + 20 * q * c * tick - c * tick * tick) / 100;
}

function independent(k, r, rendered) {
  if (k === 0) {
    const { table, formula, prompt } = rendered;
    const [km, gain, len, A, other, B] = (prompt + ' ' + formula).match(/\d+/g).map(Number);
    assert.equal(len, other);
    assert.deepEqual(table, r[1]);
    const d = km - table.reduce((u, v) => u + v[0], 0),
      h = gain - table.reduce((u, v) => u + v[1], 0),
      solutions = [];
    for (let a = 0; a <= d / len; a++)
      for (let b = 0; b <= d / len; b++) if ((a + b) * len === d && a * A + b * B === h) solutions.push([a, b]);
    assert.equal(solutions.length, 1);
    return [d, h, solutions[0]];
  }
  if (k === 1) {
    const [v, s] = r;
    const dist = 100,
      seconds = dist * s;
    return [
      60 / (v / 60),
      Math.floor(s / 60) + (s % 60) / 60,
      Math.floor(((dist * 3600) / seconds) * 100 + 0.5) / 100
    ];
  }
  if (k === 2) {
    const [p, r0, z, d] = r;
    const R = (x) => ((x ** 3 - (6 + r0) * x ** 2 + 6 * r0 * x) * z) / d;
    const zeros = Array.from({ length: 7 }, (_, i) => i).filter((x) => R(x) === 0);
    assert.equal(zeros.length, 3);
    assert.equal(R(1) * R(5) < 0, true);
    for (const x of [0, (6 + r0) / 3, 6])
      assert.ok(p - (z * (3 * x * x - 2 * (6 + r0) * x + 6 * r0)) / d > 0, 'Elapsed time has to increase');
    const times = [zeros[1] === 2 ? 1 : 2, zeros[1] === 4 ? 5 : 4].map((x) => (60 * p * x - 60 * R(x)) / 60);
    return [zeros, Number(R(1) < 0), Number(R(1) > 0), times];
  }
  if (k === 3) {
    const [x, t, s] = r,
      km = 30 - x,
      n = 10800 - 60 * t * x;
    const find = (v) => {
      let options = Array.from({ length: 650 }, (_, i) => i).filter(
        (i) => i * km + 60 * x * t + v * 60 === 10800
      );
      assert.equal(options.length, 1);
      return options[0];
    };
    return [km, n / 60, find(0), n / 60 - s, find(s)];
  }
  if (k === 4) {
    const [p, st] = r;
    let sec = 0;
    for (let j = 0; j < 798; j++) sec += p / 10;
    const at = 7 * 3600 + sec + st,
      limit = 16 * 3600 + 30 * 60;
    assert.ok(Number.isInteger(at) && at < 86400);
    return [sec, at, at === limit ? 1 : at < limit ? 0 : 2];
  }
  let peak = -Infinity,
    x = 0;
  const f = (u) => hillHeightAtTick(r, u);
  for (let j = 0; j <= 40; j++)
    if (f(j) > peak) {
      peak = f(j);
      x = j / 10;
    }
  return [x, peak, peak - f(0), peak - f(40), f(40) - f(0), (100 * (peak - f(0))) / (1000 * x)];
}

const plain = (v) => JSON.parse(JSON.stringify(v));
const solutions = model.pools.map((pool, k) => pool.map((row, i) => independent(k, row, model.lessonFor(k, i))));
module.exports = { model, initial, plain, solutions: plain(solutions), hillHeight, hillResults, hillHeightAtTick };
