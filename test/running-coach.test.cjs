'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const {
  model, solutions, initial, plain, hillHeight, hillResults, hillHeightAtTick
} = require('../tools/running_coach_cases.cjs');

test('All 160 Matīss variants match independently calculated answers for all 674 steps', () => {
  assert.deepEqual(
    solutions.map((rows) => rows.length),
    [23, 24, 24, 25, 24, 40]
  );
  let steps = 0;
  for (const [k, rows] of solutions.entries()) {
    assert.deepEqual(rows[0], initial[k]);
    assert.equal(new Set(model.pools[k].map((a) => JSON.stringify(a))).size, rows.length);
    for (const [i, targets] of rows.entries()) {
      const lesson = model.lessonFor(k, i);
      assert.deepEqual(
        plain(lesson.steps.map((s) => s.goal)),
        targets,
        'Task ' + (k + 21) + ' variant ' + (i + 1)
      );
      assert.ok(lesson.focus >= 0 && lesson.focus < targets.length);
      steps += targets.length;
    }
  }
  assert.equal(steps, 674);
  assert.ok(solutions[0].some((a) => a[2][0] === 0) && solutions[0].some((a) => a[2][1] === 0));
  assert.deepEqual([...new Set(solutions[4].map((a) => a[2]))].sort(), [0, 1, 2]);
});

test('All 40 hill graphs agree with independent elevations at 1,640 slider positions', t => {
  const rows = model.pools[5];
  const changeCounts = [0, 0, 0];
  const label = n => String(n).replace('.', ',');
  let maxDeviation = 0;

  assert.equal(rows.length, 40);
  for (const [i, row] of rows.entries()) {
    const [q] = row;
    const graph = model.graphModel(5, i);
    const answers = solutions[5][i];
    assert.deepEqual(plain(hillResults(row)), answers);
    assert.deepEqual(
      [0, q, 4].map(x => hillHeight(row, x)),
      [300, answers[1], 300 + answers[4]]
    );
    changeCounts[1 + Math.sign(answers[4])]++;

    for (let tick = 0; tick <= 40; tick++) {
      const x = tick / 10;
      const expected = hillHeightAtTick(row, tick);
      const actual = hillHeight(row, x);
      const training = graph.y(x);
      assert.ok(Number.isFinite(actual) && Number.isFinite(training));
      assert.equal(training, actual, 'Shared height for ' + row + ' at ' + x + ' km');
      const deviation = Math.abs(actual - expected);
      assert.ok(deviation <= 1e-10, 'Height for ' + row + ' at ' + x + ' km');
      maxDeviation = Math.max(maxDeviation, deviation);
      assert.equal(graph.show(x), label(x) + ' km no starta · augstums ' + label(expected) + ' m');
    }
  }
  assert.deepEqual(changeCounts, [8, 8, 24]);
  t.diagnostic('Maximum height deviation from the independent reference: ' + maxDeviation + ' m');
});

test('Matīss | 1,000 cycles per skill, including skips, hints, corrections and cycle transitions', () => {
  let seed = 20261217,
    draws = 0;
  const rnd = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  for (let k = 0; k < 6; k++) {
    const n = solutions[k].length,
      state = model.session(k),
      recent = [];
    for (let c = 0; c < 1000; c++) {
      const seen = new Set();
      for (let j = 0; j < n; j++) {
        const i = c === 0 && j === 0 ? 0 : model.draw(state, rnd);
        assert.ok(Number.isInteger(i) && i >= 0 && i < n);
        assert.ok(!seen.has(i) && !recent.includes(i), 'repeat ' + k + '/' + c + '/' + j);
        seen.add(i);
        recent.push(i);
        if (recent.length > 10) recent.shift();
        const e = { first: null, helped: rnd() < 0.15 };
        if (rnd() < 0.8) {
          model.observe(state, e, rnd() < 0.7);
          if (!e.first && rnd() < 0.7) model.observe(state, e, true);
        }
        draws++;
      }
    }
  }
  assert.equal(draws, 160000);
});

test('Matīss | first unaided evidence, optional offer once per skill and targeted follow-ups', () => {
  for (let k = 0; k < 6; k++) {
    const state = model.session(k),
      other = model.session((k + 1) % 6);
    if (k === 5) {
      assert.deepEqual(plain(model.pools[k][state.tail[0]]), [2, 20]);
      assert.equal(model.lessonFor(k, state.tail[0]).steps[4].goal, 0);
    }
    for (let j = 0; j < 7; j++) {
      const e = { first: null, helped: false, offer: false };
      model.observe(state, e, j === 1);
      assert.equal(e.offer, j === 3);
      const firstHistory = plain(state.adaptive.history);
      if (j !== 1) {
        model.observe(state, e, false);
        model.observe(state, e, true);
        assert.equal(e.first, false);
      }
      assert.equal(state.stats[0], j + 1);
      assert.deepEqual(plain(state.adaptive.history), firstHistory);
      if (j === 3) {
        assert.deepEqual(plain(state.stats), [4, 4, 1]);
        assert.deepEqual(plain(other.stats), [0, 0, 0]);
      }
      const id = model.draw(state, () => 0);
      if (k === 5 && j < 2) {
        assert.deepEqual(plain(model.pools[k][id]), j === 0 ? [1.5, 4] : [3, 10]);
        assert.equal(model.lessonFor(k, id).steps[4].goal, j === 0 ? -16 : 80);
      }
    }
    assert.deepEqual(plain(state.stats), [7, 7, 1]);
    assert.deepEqual(plain(other.stats), [0, 0, 0]);
    const aided = model.session(k);
    model.observe(aided, { first: null, helped: true }, true);
    assert.deepEqual(plain(aided.stats), [1, 1, 0]);
    assert.equal(aided.adaptive.history.length, 0);
    assert.equal(aided.adaptive.latest, null);
  }
  for (let k = 0; k < 5; k++)
    for (const ok of [true, false]) {
      const state = model.session(k);
      model.observe(state, { first: null, helped: false }, ok);
      const i = model.draw(state, () => 0.5),
        a = model.lessonFor(k, 0),
        b = model.lessonFor(k, i);
      assert.notEqual(b.goalKey, a.goalKey);
      assert.equal(b.group !== a.group, ok);
    }
});

test('Matīss | incomplete pairs, signs, timestamps and decimal minutes use different input rules', () => {
  const grade = (k, j, ...raw) => model.parse(model.lessonFor(k, 0).steps[j], { raw, picks: [] });
  assert.equal(grade(0, 2, '1', ''), null);
  assert.equal(grade(0, 2, '1', '2.1'), null);
  assert.equal(grade(0, 2, '-1', '2'), null);
  assert.deepEqual(plain(grade(0, 2, '0', '3')), [0, 3]);
  assert.equal(grade(1, 1, '5:30'), null);
  assert.equal(grade(1, 1, '5,30'), 5.3);
  for (const text of ['5:30', '5.50', '5,5']) assert.equal(grade(3, 2, text), 330);
  assert.equal(grade(3, 2, '5,30'), 318);
  assert.equal(grade(3, 2, '5:60'), null);
  assert.equal(grade(4, 1, '16:30:00'), 59400);
  for (const v of ['24:00:00', '16:75:00', '10:38:60', '11:08']) assert.equal(grade(4, 1, v), null);
  assert.equal(grade(5, 4, ''), null);
  assert.equal(grade(5, 4, 'x'), null);
  assert.equal(grade(5, 4, '−16'), -16);
});
