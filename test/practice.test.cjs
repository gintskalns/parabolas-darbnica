const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const context = vm.createContext({});
for (const name of ['EXACT_DECIMAL', 'PRACTICE_EXERCISE', 'PRACTICE_GENERATOR', 'PRACTICE_ANSWERS']) {
  const block = html.match(new RegExp('^// ' + name + '_BEGIN\\r?\\n([\\s\\S]*?)^// ' + name + '_END$', 'm'));
  assert.ok(block, 'Missing app code block: ' + name);
  vm.runInContext(block[1], context, {filename: name});
}

const { practiceExercise, assessAnswer, assessPoint, assessVertex, assessDiscriminant } = context;
const exercise = coefficients => practiceExercise(coefficients.map(String));
const two = exercise([1, -3, 2]);
const check = (answer, task = two, none = false) => assessAnswer(task.roots, answer, none);

test('Existing root notation, order, empty answer and partial credit', () => {
  for (const answer of ['1; 2', '2;1', '1.0; 2,0']) assert.equal(check(answer).status, 'correct');
  assert.equal(check('1;1').status, 'incorrect');
  assert.equal(check('1;1').hint, 'Viena sakne ir pareiza. Pārbaudi otru.');
  assert.equal(check('').status, 'empty');
});

test('The no-real-roots choice depends on the exercise', () => {
  assert.equal(check('', exercise([2, 0, 1]), true).status, 'correct');
  assert.equal(check('', two, true).status, 'incorrect');
  assert.equal(check('', two, true).hint, 'Pārbaudi diskriminanta zīmi. Kad vienādojumam nav reālu sakņu?');
});

test('Existing decimal notation in the point, vertex and discriminant fields', () => {
  assert.equal(assessPoint([3, -2], '−6').status, 'correct');
  assert.equal(assessVertex(two, '1,5', '-0.25').message, 'Pareizi!');
  assert.equal(assessDiscriminant(two, '1,0', '2').message, 'Pareizi!');
});
