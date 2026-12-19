const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const context = vm.createContext({});
for (const name of ['EXACT_DECIMAL', 'PRACTICE_EXERCISE', 'PRACTICE_GENERATOR', 'PRACTICE_ANSWERS', 'PRACTICE_RECORDS']) {
  const block = html.match(new RegExp('^// ' + name + '_BEGIN\\r?\\n([\\s\\S]*?)^// ' + name + '_END$', 'm'));
  assert.ok(block, 'Missing app code block: ' + name);
  vm.runInContext(block[1], context, {filename: name});
}

const { practiceExercise, assessAnswer, assessPoint, assessVertex, assessDiscriminant } = context;
const exercise = coefficients => practiceExercise(coefficients.map(String));
const two = exercise([1, -3, 2]);
const check = (answer, task = two, none = false) => assessAnswer(task.roots, answer, none);

test('Hyperbola and line intersections are ordered from left to right', () => {
  const filename = path.join(__dirname, '..', 'src', 'lessons', 'line-intersections.js');
  vm.runInContext(fs.readFileSync(filename, 'utf8'), context, {filename});
  for (const [b, discriminant, expected] of [
    [3, -7, []],
    [4, 0, [[2, 2]]],
    [5, 9, [[1, 4], [4, 1]]],
  ]) {
    const {d, points} = context.lineIntersections(b);
    assert.equal(d, discriminant, 'Discriminant at b = ' + b);
    assert.deepEqual(Array.from(points, ({x, y}) => [x, y]), expected, 'Points at b = ' + b);
  }
});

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

test('Only show a numeric example when both values differ from every root', () => {
  for (const pair of ['1; 2','2; 1','1,0; 2,00','1; 5','2/2; 5','x₁; x₂']) {
    assert.equal(context.safeRootExample(two.roots,pair),'x₁; x₂');
  }
  assert.equal(context.safeRootExample(two.roots,'3; 5'),'3; 5');
  assert.equal(context.safeRootExample(exercise([1,-8,15]).roots,'3; 5'),'x₁; x₂');
  for (const answer of ['1; 2','2; 1','1,0; 2,00']) assert.equal(check(answer).status,'correct');
});

test('Worked roots, discriminant and vertex differ across both pools and generated level 3 sets', () => {
  const cases = vm.runInContext('[...simplerPools[1],...simplerPools[2]].map(item=>item.equation)',context);
  for (let seed=0;seed<100;seed++) cases.push(...context.rootSetFromSeed(3,seed));
  for (const coefficients of cases) {
    const [a,b,c] = coefficients;
    const ref = context.rootReferenceExample(exercise(coefficients));
    const {left,right,x,y,d} = ref;
    for (const root of [left,right]) {
      assert.ok(Math.abs(a*root*root+b*root+c)>1e-8);
      assert.equal(2*root*root-ref.b*root+ref.c,0);
    }
    assert.ok(Math.abs(b*b-4*a*c-d)>1e-8);
    assert.ok(Math.abs(2*a*x+b)>1e-8 || Math.abs(a*x*x+b*x+c-y)>1e-8);
    assert.equal(d,ref.b**2-8*ref.c);
    assert.equal(x,ref.b/4);
    assert.equal(y,2*x*x-ref.b*x+ref.c);
  }
});

test('A comma between two answers suggests a safe semicolon list', () => {
  for (const task of [two, exercise([1, -4, 3])]) {
    for (const answer of ['1,2', '1, 2']) {
      const result = check(answer, task);
      assert.equal(result.status, 'invalid');
      assert.equal(result.hint, 'Šķiet, ka ievadīji divas saknes. Atdali tās ar semikolu, piemēram: x₁; x₂.');
    }
  }
  assert.match(check('−4, 7').hint, /−4; 7\.$/);
  assert.equal(check('1,2', exercise([1, -2.4, 1.44])).status, 'correct');
  assert.equal(check('1,2', exercise([1, -2, 1])).status, 'incorrect');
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
  const task = exercise([1, -0.8, -0.48]);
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

test('Every real root in 500 generated sets accepts five forms and rejects a one-tick error', () => {
  // Seed the VM only, so a failed generated case can be reproduced.
  vm.runInContext(`
    let seed = 42017;
    Math.random = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 2 ** 32;
    };
  `, context);
  const nextSet = vm.runInContext('() => (rootsSeries.set = nextRootSet(3, rootsSeries.set).set)', context);
  for (let set = 0; set < 500; set++) {
    for (const coeffs of nextSet()) {
      // Solve independently on the 0.2 grid using integer coefficients and ticks.
      const [a, b, c] = coeffs.map(n => Math.round(n * 100));
      const ticks = [];
      for (let t = -20; t <= 20; t++) {
        if (a * t * t + 5 * b * t + 25 * c === 0) ticks.push(t);
      }
      const task = exercise(coeffs);
      assert.equal(task.roots.length, ticks.length, String(coeffs));
      if (!ticks.length) continue;
      const roots = ticks.map(t => String(t / 5));
      const forms = [roots, [...roots].reverse(), roots.map(r => r.replace('.', ',')),
        roots.map((r, i) => (i ? 'x₂ = ' : 'x₁ = ') + r), ticks.map(t => t + '/5')];
      for (const form of forms) {
        const answer = form.join('; ');
        assert.equal(check(answer, task).status, 'correct', coeffs + ' with ' + answer);
      }
      ticks.forEach((_, i) => {
        const changed = [...roots];
        changed[i] = String((ticks[i] + 1) / 5);
        assert.equal(check(changed.join('; '), task).status, 'incorrect', String(coeffs));
      });
    }
  }
});

test('Legacy verdicts survive changes to the grader and unchecked work stays unchecked', () => {
  const saved = {kind:'saved', coefficients:[1, -3, 2], noRoots:false, notes:'Pirmais solis', time:1000};
  for (const [answer, stored, expected] of [
    ['x1=1; x2=2', 'invalid', 'correct'],
    ['3; 4', 'correct', 'incorrect'],
    ['1,2', 'incorrect', 'invalid'],
    ['1;2', 'idle', 'idle'],
  ]) {
    const record = context.readRecord(JSON.stringify({...saved, answer, status:stored}));
    assert.ok(record);
    assert.equal(record.status, stored);
    if (stored!=='idle') assert.equal(assessAnswer([1,2],answer,false).status,expected);
    assert.equal(record.answer, answer);
    assert.equal(record.notes, saved.notes);
  }
  assert.equal(context.readRecord(JSON.stringify({...saved, answer:42, status:'correct'})), null);
});

for (const level of [1, 2, 3]) {
  test('Level ' + level + ': 1000 sets meet the number, root, graph and storage rules', () => {
    const next = vm.runInContext('(level) => (rootsSeries.set = nextRootSet(level, rootsSeries.set).set)', context);
    let previous = [];
    for (let i = 0; i < 1000; i++) {
      const set = next(level);
      assert.equal(set.length, 4);
      const axes = new Set(), cases = new Set(), widths = new Set(), directions = new Set();
      for (const equation of set) {
        const [a,b,c] = equation;
        const task = exercise(equation);
        assert.ok(context.validEquation(equation), 'reload must accept ' + equation);
        assert.ok(!previous.includes(String(equation)), 'equation repeated in successive sets');
        if (level === 1) {
          assert.ok(equation.every(Number.isInteger) && [-2,-1,1,2].includes(a));
          assert.ok(Math.abs(b) <= 20 && Math.abs(c) <= 20);
          assert.ok(task.roots.every(Number.isInteger));
        }
        if (level === 2) assert.ok(equation.every(n => Number.isInteger(n * 10)));
        const [h,k] = context.decimalVertex(task);
        assert.ok(-4 <= h && h <= 4 && -1 <= k && k <= 4, 'vertex outside graph: ' + equation);
        axes.add(h);
        directions.add(Math.sign(a));
        widths.add(Math.abs(a));
        cases.add(task.roots.length);
        for (const x of task.roots) {
          assert.ok(-4 <= x && x <= 4 && Number.isInteger(x * 5));
          const value = context.exactPolynomialValue(task.coefficients, context.parseDecimal(String(x)));
          assert.equal(value.n, 0n, equation + ' at ' + x);
        }
      }
      assert.equal(axes.size, 4);
      assert.deepEqual([...cases].sort(), [0,1,2]);
      assert.equal(directions.size, 2);
      assert.ok(widths.size >= 2);
      previous = Array.from(set, String);
    }
  });
}

test('A level 1 link with seed 4821 always opens these four equations in order', () => {
  const set = context.rootSetFromSeed(1, 4821);
  assert.deepEqual(Array.from(set, context.equationKey), ['2,12,18','-1,3,0','-1,-4,-3','1,2,2']);
});

test('Storage accepts only the three levels and classifies the original integer starter', () => {
  for (const bad of [null, undefined, '7', '<img>', [], {}, true, '02']) {
    assert.equal(context.readLevel(bad), 1);
  }
  for (const n of [1,2,3]) {
    assert.equal(context.readLevel(n), n);
    assert.equal(context.readLevel(String(n)), n);
  }
  assert.ok(vm.runInContext('firstIntegerSet.every(c => fitsLevel(c, 1) && validEquation(c))', context));
});

test('Own quadratics use exact rational roots for every supported answer form', () => {
  const cases = [
    [['2','-3','1'], '0,5; 1', false, 'correct'],
    [['2','-3','1'], '1; 1/2', false, 'correct'],
    [['2','-3','1'], '0,5; 2', false, 'incorrect'],
    [['3','-4','1'], '1/3; 1', false, 'correct'],
    [['3','-4','1'], '0.3333333333333333; 1', false, 'incorrect'],
    [['1','-2','1'], '1', false, 'correct'],
    [['9','6','1'], '−1/3', false, 'correct'],
    [['1','0','1'], '', true, 'correct'],
    [['-0.03','0.04','-0.01'], '1; 1/3', false, 'correct'],
  ];
  for (const [coefficients,answer,noRoots,status] of cases) {
    const work = {own:true, coefficients, answer, noRoots, status, kind:'saved', notes:'', time:1};
    const task = context.exerciseForWork(work);
    const verdict = assessAnswer(task.exactRoots, answer, noRoots);
    assert.equal(verdict.status, status);
    if (answer === '0,5; 2') assert.equal(verdict.hint, 'Viena sakne ir pareiza. Pārbaudi otru.');
    const restored = context.readRecord(JSON.stringify(work));
    assert.equal(restored.own, true);
    assert.equal(restored.status, status);
    assert.equal(restored.answer, answer);
  }
  assert.equal(context.exerciseForWork({own:true, coefficients:['1','-2','-2']}).irrational.places,4);
  assert.throws(() => context.exerciseForWork({own:true, coefficients:['0','1','2']}), /a ≠ 0/);
});

for (const n of [2,3,5]) {
  test('Grade both signs of √' + n + ' and reload the original personal answer', () => {
    const saved = {own:true, coefficients:['1','0',String(-n)], kind:'saved', notes:'', noRoots:false, time:1};
    const task = context.exerciseForWork(saved);
    const root = '√' + n;
    for (const answer of [`−${root}; ${root}`, `${root}; −${root}`, `-sqrt(${n}); +${root}`]) {
      assert.equal(assessAnswer(task.exactRoots, answer, false).status, 'correct');
      // The independent grade above does not change a historical attempt.
      const restored = context.readRecord(JSON.stringify({...saved, answer, status:'incorrect'}));
      assert.equal(restored.answer, answer);
      assert.equal(restored.status, 'incorrect');
      assert.equal(restored.own, true);
    }
    for (const answer of [root, `${root}; ${root}`, `−√7; ${root}`]) {
      const verdict = assessAnswer(task.exactRoots, answer, false);
      assert.equal(verdict.status, 'incorrect');
      assert.equal(verdict.hint, 'Viena sakne ir pareiza. Pārbaudi otru.');
    }
    assert.equal(assessAnswer(task.exactRoots, `-${Math.sqrt(n)}; ${Math.sqrt(n)}`, false).status, 'incorrect');
    assert.equal(assessAnswer(task.exactRoots, `√; ${root}`, false).status, 'invalid');
    assert.equal(assessAnswer(task.exactRoots, '', true).status, 'incorrect');
    const scaled = context.exerciseForWork({...saved, coefficients:['-0.5','0',String(n/2)]});
    assert.equal(scaled.exactRoots[0].negative, true);
    assert.equal(assessAnswer(scaled.exactRoots, `−${root}; ${root}`, false).status, 'correct');
  });
}

test('Level 1 contains exactly the admissible integer quadratics with two distinct roots', () => {
  // Start with coefficients rather than constructing equations from pairs of roots.
  const expected = new Set();
  for (const a of [-2, -1, 1, 2]) {
    for (let b = -20; b <= 20; b++) {
      for (let c = -20; c <= 20; c++) {
        const roots = [];
        for (let x = -4; x <= 4; x++) {
          if (a*x*x + b*x + c === 0) roots.push(x);
        }
        if (roots.length !== 2) continue;
        const fourTimesVertexY = -a * (roots[1] - roots[0]) ** 2;
        if (fourTimesVertexY >= -4 && fourTimesVertexY <= 16) expected.add([a,b,c].join(','));
      }
    }
  }
  const pool = vm.runInContext('simplerPools[1].filter(item => item.rootCase === -1)', context);
  assert.equal(pool.length, 60);
  assert.deepEqual(new Set(Array.from(pool, item => item.equation.join(','))), expected);
  for (const {equation, center, gap} of pool) {
    const [a,b,c] = equation;
    assert.ok(center === -5*b/(2*a));
    assert.equal(gap, Math.sqrt(b*b - 4*a*c) / Math.abs(a));
    assert.ok(context.validEquation(equation) && context.fitsLevel(equation, 1));
  }
});

test('Level 1 distributes two-root slots across four gaps in 1000 reproducible sets', t => {
  const math = vm.runInContext('Math', context);
  const series = vm.runInContext('rootsSeries', context);
  const previousSet = series.set, previousRandom = math.random;
  const gaps = [0,0,0,0], coefficients = new Map([[-2,0],[-1,0],[1,0],[2,0]]);
  let seed = 20261204, halfAxisSets = 0;
  try {
    math.random = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 2 ** 32;
    };
    series.set = vm.runInContext('firstIntegerSet', context);
    for (let i = 0; i < 1000; i++) {
      series.set = context.nextRootSet(1, series.set).set;
      let hasHalfAxis = false;
      for (const [a,b,c] of series.set) {
        const d = b*b - 4*a*c;
        if (d <= 0) continue;
        const gap = Math.sqrt(d) / Math.abs(a);
        assert.ok([1,2,3,4].includes(gap));
        gaps[gap - 1]++;
        coefficients.set(a, coefficients.get(a) + 1);
        if (!Number.isInteger(-b / (2*a))) hasHalfAxis = true;
      }
      if (hasHalfAxis) halfAxisSets++;
    }
  } finally {
    math.random = previousRandom;
    series.set = previousSet;
  }
  const total = gaps.reduce((sum, count) => sum + count, 0);
  for (const count of gaps) assert.ok(count >= 0.15 * total && count <= 0.35 * total);
  for (const count of coefficients.values()) assert.ok(count > 0);
  assert.ok(halfAxisSets > 0);
  t.diagnostic(`Two-root slots: ${total}; gaps 1/2/3/4: ${gaps}; a = -2/-1/1/2: ${[...coefficients.values()]}; sets with a half-unit axis: ${halfAxisSets}`);
});

test('Level 1 reload accepts a full set with the half-axis equation −x² + 3x', () => {
  const set = [[-1,3,0], [2,-4,2], [2,0,2], [1,4,3]];
  assert.ok(context.validSet(set));
  assert.ok(set.every(equation => context.fitsLevel(equation, 1)));
});

test('Level 2 retains its 427 equations and the original split by root case', () => {
  const pool = vm.runInContext('simplerPools[2]', context);
  assert.equal(new Set(Array.from(pool, item => String(item.equation))).size, 427);
  assert.deepEqual([-1,0,1].map(type => pool.filter(item => item.rootCase === type).length), [196,35,196]);
});

test('A half-unit axis accepts decimal and exact fractional vertex coordinates', () => {
  const task = exercise([-1,3,0]);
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
  assert.equal(context.assessSymmetry(exercise([-1,3,-2]),'1.5',['−','+','−']).status,'correct');
  assert.equal(context.assessSymmetry(two,'',['','','']).status,'empty');
});

test('Generated symmetry sets have four distinct tasks, both openings and two visible roots', () => {
  const next = vm.runInContext('() => (symmetrySeries.set = newSymmetrySet())', context);
  let previous = new Set();
  for (let i=0; i<100; i++) {
    const set = next();
    const keys = new Set(Array.from(set,String));
    assert.equal(keys.size,4);
    assert.ok(set.some(([,a])=>a>0) && set.some(([,a])=>a<0));
    for (const task of set) {
      assert.ok(context.validSymmetry(task) && !previous.has(String(task)));
      const roots = context.exerciseForWork({symmetry:task}).roots;
      assert.equal(roots.length,2);
      assert.notEqual(roots[0],roots[1]);
      assert.ok(roots.every(x => Number.isInteger(x) && Math.abs(x)<4));
    }
    previous = keys;
  }
});

test('Errors filter recognizes stored checks and never grades untouched fields', () => {
  const saved = {kind:'saved',coefficients:[1,-3,2],notes:'',answer:'1; 3',noRoots:false,status:'incorrect',time:1};
  const restore = change => context.readRecord(JSON.stringify({...saved,...change}));
  assert.equal(context.hasCheckedError(restore({})),true);
  assert.equal(context.hasCheckedError(restore({status:'idle'})),false);
  assert.equal(context.hasCheckedError(restore({answer:'1; 2',status:'correct',vertexX:'1,5',vertexY:'0',vertexChecked:true})),true);
  assert.equal(context.hasCheckedError(restore({status:'idle',vertexX:'',vertexY:'',vertexChecked:true})),false);
  assert.equal(context.hasCheckedError(restore({status:'idle',discriminant:'1',rootCount:'',discriminantChecked:true})),false);
  assert.equal(context.hasCheckedError(restore({status:'idle',discriminant:'1',rootCount:'0',discriminantChecked:true})),true);
  assert.equal(context.hasCheckedError(restore({status:'idle',discriminant:'9',rootCount:'',discriminantChecked:true})),true);
  const symmetry = {kind:'saved',symmetry:['symmetry',1,-3,2],notes:'',answer:'1,5',signs:['+','+','+'],noRoots:false,status:'incorrect',time:1};
  assert.equal(context.hasCheckedError(context.readRecord(JSON.stringify(symmetry))),true);
  assert.equal(context.readRecord(JSON.stringify({...symmetry,signs:['+','?','+']})),null);
});

test('Personal quadratic with decimal coefficients has exact radicals and rounded answers', () => {
  const work = {own:true,coefficients:['1.4','-6.8','3.2'],kind:'saved',notes:'',time:1,
    answer:'0,53; 4,33',status:'correct',noRoots:false,rootPlaces:2};
  const task = context.exerciseForWork({...work, rootPlaces:4});
  const {form,places,units} = task.irrational;
  assert.equal(places,4);
  assert.equal(context.exactIrrationalText(form,0),'(17 − √177)/7');
  assert.equal(context.exactIrrationalText(form,1),'(17 + √177)/7');
  assert.equal(units.map(n=>context.rootDecimal(n,4)).join('; '),'0,5280; 4,3292');
  const grade = answer => context.assessPracticeRoots(task,answer,false);
  for (const answer of ['0,5280; 4,3292','4.3292;0.528','0.52798;4.32916','66/125; 4,3292']) {
    assert.equal(grade(answer).status,'correct',answer);
  }
  for (const answer of ['0,528; 0.5280','0.528;4.3291','0.5279;4.3292','0,53;4,33','0,528']) {
    assert.equal(grade(answer).status,'incorrect',answer);
  }
  assert.match(grade('0.528;0.528').hint,/divreiz/);
  assert.match(grade('0.528;4.3291').hint,/5\. ciparu/);
  assert.equal(grade('0,5280, 4,3292').status,'invalid');
  assert.equal(grade('1/0;4').status,'invalid');
  assert.equal(grade('').status,'empty');
  assert.equal(context.assessPracticeRoots(task,'',true).status,'incorrect');
  const saved = context.readRecord(JSON.stringify(work));
  assert.equal(saved.rootPlaces,2);
  assert.equal(context.assessPracticeRoots(context.exerciseForWork(saved),saved.answer,false).status,'correct');
  assert.equal(context.readRecord(JSON.stringify({...work,rootPlaces:999})).rootPlaces,undefined);
});

test('Sign changes, tiny gaps and nearly rational roots are graded without floating point ties', () => {
  const solve = coefficients=>context.exerciseForWork({own:true,coefficients});
  for (const coefficients of [['-1.4','6.8','-3.2'],['7','-34','16'],['0.014','-0.068','0.032']]) {
    const task = solve(coefficients);
    assert.equal(context.assessPracticeRoots(task,'4,3292;0,5280',false).status,'correct');
  }
  const close = solve(['1','0','-2e-14']);
  assert.equal(close.irrational.places,7);
  assert.equal(context.assessPracticeRoots(close,'-0,0000001;0,0000001',false).status,'correct');
  assert.equal(context.assessPracticeRoots(close,'0;0',false).status,'incorrect');
  const nearTie = solve(['1','0','-1.00010000249999999999999']);
  assert.equal(nearTie.irrational.units.join(','),'-10000,10000');
  assert.equal(context.assessPracticeRoots(nearTie,'-1.0001;1.0001',false).status,'incorrect');
  assert.equal(context.assessPracticeRoots(nearTie,'-1;1',false).status,'correct');
  for(const coefficients of [['1','0.5','0'],['1','-2','1'],['1','0','1']]) {
    assert.equal(solve(coefficients).irrational,undefined);
  }
  for (const n of [2,3,5]) {
    const task = solve(['-1','0',String(n)]);
    assert.equal(context.assessPracticeRoots(task,'√'+n+'; -sqrt('+n+')',false).status,'correct');
    assert.equal(context.assessPracticeRoots(task,'√'+n+'; '+(-Math.sqrt(n)).toFixed(4),false).status,'correct');
  }
});

test('Irrational root rounding agrees with independent solutions across both signs of a and b', () => {
  let checked = 0;
  for(let a=-5;a<=5;a++) for(let b=-8;b<=8;b++) for(let c=-5;c<=5;c++) {
    const D = b*b - 4*a*c;
    if (!a || D<=0 || Number.isInteger(Math.sqrt(D))) continue;
    const task = context.exerciseForWork({own:true,coefficients:[a,b,c].map(String)});
    const roots = [(-b-Math.sqrt(D))/(2*a),(-b+Math.sqrt(D))/(2*a)].sort((x,y)=>x-y);
    for(const p of [2,3,4,5,6]) {
      const expected = roots.map(x=>x.toFixed(p).replace('.',',').replace('-','−')).join('; ');
      const practice = context.irrationalPractice(task.coefficients,p);
      assert.equal(practice.units.map(n=>context.rootDecimal(n,p)).join('; '),expected);
      assert.equal(context.assessIrrational(practice,expected,false).status,'correct');
      checked++;
    }
  }
  assert.ok(checked>3000,checked);
});
