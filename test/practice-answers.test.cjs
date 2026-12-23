const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

// Load the same scripts as the workshop without a DOM, app build or test doubles.
const context = vm.createContext({});
for (const source of ['core/decimal.js', 'core/quadratic.js', 'lessons/practice-answers.js']) {
  const filename = path.join(__dirname, '..', 'src', source);
  vm.runInContext(fs.readFileSync(filename, 'utf8'), context, {filename});
}

const { assessAnswer, assessPoint, assessVertex, assessDiscriminant } = context;
// The coefficients use the real decimal helpers. The expected roots are fixed by the test.
const exercise = (coefficients, roots) => ({...context.decimalAnalysis(coefficients.map(String)), roots});
const two = exercise([1, -3, 2], [1, 2]);
const check = (answer, task = two, none = false) => assessAnswer(task.roots, answer, none);

test('Existing root notation, order, empty answer and partial credit', () => {
  for (const answer of ['1; 2', '2;1', '1.0; 2,0', '2,0;1']) assert.equal(check(answer).status, 'correct');
  assert.equal(check('1;1').status, 'incorrect');
  assert.equal(check('1;1').hint, 'Viena sakne ir pareiza. Pārbaudi otru.');
  assert.equal(check('').status, 'empty');
});

test('The no-real-roots choice depends on the exercise', () => {
  assert.equal(check('', exercise([2, 0, 1], []), true).status, 'correct');
  assert.equal(check('', two, true).status, 'incorrect');
  assert.equal(check('', two, true).hint, 'Pārbaudi diskriminanta zīmi. Kad vienādojumam nav reālu sakņu?');
});

test('Existing decimal notation in the point, vertex and discriminant fields', () => {
  // The product at (−2; 3) is −6 in each supported notation.
  for (const [answer, status] of [
    ['−6','correct'], ['-6','correct'], ['-12/2','correct'],
    ['6','incorrect'], ['','empty'], ['x','invalid'],
  ]) assert.equal(assessPoint([-2, 3], answer).status, status, answer);
  assert.equal(assessVertex(two, '1,5', '-0.25').message, 'Pareizi!');
  assert.equal(assessDiscriminant(two, '1,0', '2').message, 'Pareizi!');
});

test('Only show a numeric example when both values differ from every root', () => {
  for (const pair of ['1; 2','2; 1','1,0; 2,00','1; 5','2/2; 5','x₁; x₂']) {
    assert.equal(context.safeRootExample(two.roots,pair),'x₁; x₂');
  }
  assert.equal(context.safeRootExample(two.roots,'3; 5'),'3; 5');
  assert.equal(context.safeRootExample(exercise([1,-8,15], [3,5]).roots,'3; 5'),'x₁; x₂');
  for (const answer of ['1; 2','2; 1','1,0; 2,00']) assert.equal(check(answer).status,'correct');
});

test('A comma between two answers suggests a safe semicolon list', () => {
  for (const task of [two, exercise([1, -4, 3], [1,3])]) {
    for (const answer of ['1,2', '1, 2']) {
      const result = check(answer, task);
      assert.equal(result.status, 'invalid');
      assert.equal(result.hint, 'Šķiet, ka ievadīji divas saknes. Atdali tās ar semikolu, piemēram: x₁; x₂.');
    }
  }
  assert.match(check('−4, 7').hint, /−4; 7\.$/);
  assert.equal(check('1,2', exercise([1, -2.4, 1.44], [1.2])).status, 'correct');
  assert.equal(check('1,2', exercise([1, -2, 1], [1])).status, 'incorrect');
});

test('Optional variable names and empty semicolon fields', () => {
  for (const answer of ['x1=1; x2=2', 'x₁ = 2; x₂ = 1', 'X1=1;X2=2', 'x = 1; x = 2',
    'X_1 = 1; x_2=2', '1;2;', '1; 2; ', ';1;2', '1;;2']) {
    assert.equal(check(answer).status, 'correct', answer);
  }
  assert.equal(check('1;').status, 'incorrect');
  assert.equal(check(' ; ; ').status, 'empty');
  assert.equal(check('x1=;2').status, 'invalid');
});

test('Fractions compare exactly to decimal roots, including non-terminating answers', () => {
  const task = exercise([1, -0.8, -0.48], [-0.4,1.2]);
  for (const answer of ['6/5; -2/5', '12/10; −0,4', '6 / 5; −2/5']) {
    assert.equal(check(answer, task).status, 'correct', answer);
  }
  assert.equal(check('1/3; 2', task).status, 'incorrect');
  for (const answer of ['1/0', '1.5/2', '6/-5']) assert.equal(check(answer, task).status, 'invalid', answer);
  // One unit above an exact root would round to 1 in floating-point arithmetic.
  assert.equal(check('9007199254740993/9007199254740992; 2').status, 'incorrect');
  assert.equal(assessPoint([3, -2], '-12/2').status, 'correct');
  assert.equal(assessVertex(two, '3/2', '−1 / 4').message, 'Pareizi!');
  assert.equal(assessDiscriminant(two, '2/2', '2').message, 'Pareizi!');
});

test('A half-unit axis accepts decimal and exact fractional vertex coordinates', () => {
  const task = exercise([-1,3,0], [0,3]);
  for (const x of ['1,5','1.5','3/2']) {
    for (const y of ['2,25','9/4']) assert.equal(assessVertex(task, x, y).message, 'Pareizi!');
    assert.equal(assessVertex(task, x, '2,2').message, 'x koordināta ir pareiza. Ievieto šo x funkcijā, lai atrastu y.');
  }
});

test('Symmetry exercise grades the axis and each open interval independently', () => {
  const signs = ['+','−','+'];
  for (const axis of ['1,5','1.5']) assert.equal(context.assessSymmetry(two,axis,signs).status,'correct');
  const partial = context.assessSymmetry(two,'1,5',['+','+','+']);
  assert.equal(partial.status,'incorrect');
  assert.equal(partial.axisOK,true);
  assert.deepEqual(Array.from(partial.signsOK),[true,false,true]);
  assert.match(partial.hint,/starp saknēm grafiks ir virs vai zem x ass/);
  assert.equal(context.assessSymmetry(exercise([-1,3,-2], [1,2]),'1.5',['−','+','−']).status,'correct');
  assert.equal(context.assessSymmetry(two,'',['','','']).status,'empty');
});

test('Irrational root rounding agrees with independent solutions across both signs of a and b', () => {
  let checked = 0;
  for(let a=-5;a<=5;a++) for(let b=-8;b<=8;b++) for(let c=-5;c<=5;c++) {
    const D = b*b - 4*a*c;
    if (!a || D<=0 || Number.isInteger(Math.sqrt(D))) continue;
    const {coefficients} = context.decimalAnalysis([a,b,c].map(String));
    const roots = [(-b-Math.sqrt(D))/(2*a),(-b+Math.sqrt(D))/(2*a)].sort((x,y)=>x-y);
    for(const p of [2,3,4,5,6]) {
      const expected = roots.map(x=>x.toFixed(p).replace('.',',').replace('-','−')).join('; ');
      const practice = context.irrationalPractice(coefficients,p);
      assert.equal(practice.units.map(n=>context.rootDecimal(n,p)).join('; '),expected);
      assert.equal(context.assessIrrational(practice,expected,false).status,'correct');
      checked++;
    }
  }
  assert.ok(checked>3000,checked);
});
