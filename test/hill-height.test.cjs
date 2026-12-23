'use strict';
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const vm = require('node:vm');

// Read only the pure height script, without the app or a training session.
const filename = join(__dirname, '..', 'src', 'lessons', 'hill-height.js');
const context = vm.createContext({});
vm.runInContext(readFileSync(filename, 'utf8'), context, { filename });
const { hillHeight } = context;

test('Source hill heights match the start, summit, finish and one-kilometre readings', () => {
  for (const [row, expected] of [
    [[1.5, 4], [300, 309, 284, 308]],
    [[2, 20], [300, 380, 300, 360]],
    [[3, 10], [300, 390, 380, 350]]
  ]) {
    assert.deepEqual([0, row[0], 4, 1].map(x => hillHeight(row, x)), expected);
  }
});
