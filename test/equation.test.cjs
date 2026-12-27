const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const core = vm.createContext({});
// Both grading paths use the full workshop sources in the same scope.
for (const file of [
  'core/decimal.js',
  'core/quadratic.js',
  'core/polynomial-parser.js',
  'lessons/equation.js',
  'lessons/practice-answers.js',
  'lessons/practice-exercise.js',
]) {
  const filename = path.join(__dirname, '..', 'src', file);
  vm.runInContext(fs.readFileSync(filename, 'utf8'), core, {filename});
}
const cases = [
  ['T01','x²=4',16,[-2,2]], ['T02','x²=2x+3',16,[-1,3]], ['T03','2x²−3x+1=0',1,[0.5,1]],
  ['T04','2x²−3x+1=x',8,[1-Math.SQRT1_2,1+Math.SQRT1_2]], ['T05','3x²+2x+5=0',-56,[]],
  ['T06','x²+2x+1=0',0,[-1]], ['T07','0,5x²=2',4,[-2,2]], ['T08','0.5x²=2',4,[-2,2]],
  ['T09','2x²+x=2x²+3',null,[3]], ['T10','x²=x²',null,[],true],
  ['T11','x²=x²+1',null,[],false], ['T12','0,1x²+0,2x²=0,3x²',null,[],true]
];
for (const [id,input,D,roots,all=false] of cases) test(id+' '+input,()=>{
  const model=core.readStudentEquation(input);
  assert.equal(model.original,input);
  assert.equal(model.all,all);
  if(D!==null) assert.equal(core.decimalNumber(model.analysis.D),D);
  else assert.equal(model.analysis.coefficients[0].n,0n);
  assert.equal(model.roots.length,roots.length);
  model.roots.forEach((root,i)=>assert.ok(Math.abs(root.value-roots[i]) < 1e-14));
  const answer=roots.slice().reverse().join('; ');
  const {status}=core.assessStudentEquation(model,all?'all':roots.length?'roots':'none',answer);
  assert.equal(status,'correct');
});
test('T13 separate diagnostics and per-term quadratic limit',()=>{
  const invalid=[
    ['x²=4=0',/vienu vienādības/],['x²=',/labās puses/],['=4',/kreisās puses/],
    ['x³=8',/pakāpes līdz 2/],['(x−1)(x−2)=0',/Iekavas/],['2/x=4',/Dalīšana/],
    ['x^y=4',/Pakāpei/],['x²+=4',/plusa/],['x²<4',/Nevienādības/],['2*x²=8',/Reizināšanas/],
    ['x³−x³+x=1',/pakāpes līdz 2/], ['x=x³−x³',/pakāpes līdz 2/],
  ];
  for (const [input,message] of invalid) assert.throws(()=>core.readStudentEquation(input),message,input);
});
test('Root entry preserves fractions, decimal commas, partial credit and the solution set',()=>{
  const equation=core.readStudentEquation('3x2 - 4x + 1=0');
  assert.equal(core.assessStudentEquation(equation,'roots','1;1/3').status,'correct');
  assert.equal(core.assessStudentEquation(equation,'roots','1;0,3333').status,'incorrect');
  const half=core.readStudentEquation('2x^2-3x+1=0');
  for(const answer of ['0,5; 1','1; 0.5'])assert.equal(core.assessStudentEquation(half,'roots',answer).status,'correct');
  assert.equal(core.assessStudentEquation(core.readStudentEquation('x²=x²'),'none','').status,'incorrect');
  const approx=core.readStudentEquation('2x²−3x+1=x');
  assert.equal(core.assessStudentEquation(approx,'roots','0,2929; 1,7071').status,'correct');
  assert.equal(core.assessStudentEquation(approx,'roots','0,2929; 0,2929').status,'incorrect');
  assert.throws(()=>core.readStudentEquation('2'.repeat(513)),/512/);
  assert.throws(()=>core.readStudentEquation('1'.repeat(161)+'x²=1'),/robež/);
});

test('Equation and personal practice check decimal approximations consistently',()=>{
  const model = core.readStudentEquation('1,4x²−6,8x+3,2=0');
  const exercise = core.exerciseForWork({own:true, coefficients:['1.4','-6.8','3.2']});
  const answers = [
    ['0,5280;4,3292', 'correct'],
    ['4.3292;0.5280', 'correct'],
    ['4.3291;0.5280', 'incorrect'],
    ['0.528;0.528', 'incorrect'],
    ['0,5280', 'incorrect', true],
    ['0,5280, 4,3292', 'invalid'],
    ['', 'empty'],
  ];
  const graders = [
    ['Equation', answer => core.assessStudentEquation(model,'roots',answer)],
    ['Personal practice', answer => core.assessPracticeRoots(exercise,answer,false)],
  ];

  for (const [mode, assess] of graders) {
    for (const [answer, status, partial] of answers) {
      const result = assess(answer);
      const label = mode + ' input ' + JSON.stringify(answer);
      assert.equal(result.status,status,label);
      if (partial) assert.ok(result.partial,label + ' should identify one correct root');
    }
  }
});

const numbers = row => [row.x,row.f,row.g,row.h,row.distance].map(v=>
  core.equationProbeNumber(v,v===row.x?row.x.denominator:row.denominator));
const probe = (equation,x) => core.equationProbe(core.readStudentEquation(equation),core.parsePracticeNumber(x));

test('A single exact probe supplies f, g, signed h and nonnegative distance',()=>{
  const model=core.readStudentEquation('x² = 2x + 3');
  assert.deepEqual(Array.from(core.equationRows(model),numbers),[
    [-1,1,1,0,0],[0,0,3,-3,3],[1,1,5,-4,4],[2,4,7,-3,3],[3,9,9,0,0]
  ]);
  assert.deepEqual(numbers(probe(model.original,'4')),[4,16,11,5,5]);
  assert.deepEqual(numbers(probe('x²=2x+4','2')),[2,4,8,-4,4]);
  assert.deepEqual(numbers(probe('x²=2x−1','1')),[1,1,1,0,0]);
  assert.deepEqual(numbers(probe('2x²+x=2x²+3','3')),[3,21,21,0,0]);
  assert.deepEqual(numbers(probe('3x²=x','1/3')),[1/3,1/3,1/3,0,0]);
});

test('Neither rounded coordinates nor sliders decide equality',()=>{
  for (const equation of ['x²=x²','0,1x²+0,2x²=0,3x²']) assert.equal(probe(equation,'1,237').h.n,0n);
  assert.equal(probe('x²=x²+1','1,237').h.n,-1n);
  assert.ok(probe('x²=2','1.4142').h.n<0n);
  assert.equal(probe('x²=0','0').h.n,0n);
  const close=probe('x²=2x+3','3.000000000000000000001');
  assert.equal(core.decimalNumber(close.f),core.decimalNumber(close.g));
  assert.ok(close.h.n>0n);
  for (const [equation,text] of [['x²=0.00000000000001','-0.0000001;0.0000001'],['x²=10000000000000000','-100000000;100000000']]) {
    const model=core.readStudentEquation(equation);
    assert.equal(model.roots.length,2);
    assert.equal(core.assessStudentEquation(model,'roots',text).status,'correct');
  }
});

test('Incorrect probes follow the existing assessor, including partial and rounded answers',()=>{
  const model=core.readStudentEquation('x²=2x+3');
  for (const [text,status,count] of [['−1;3','correct',0],['−1;2','incorrect',1],['−1','incorrect',0],['bad','invalid',0],['','empty',0]]) {
    const result=core.assessStudentEquation(model,'roots',text);
    assert.equal(result.status,status);
    const wrong=core.equationAttemptPoints(model,'roots',text,result);
    assert.equal(wrong.length,count);
    if (count) {
      assert.ok(result.partial);
      assert.deepEqual(numbers(wrong[0]),[2,4,7,-3,3]);
    }
  }
  const irr=core.readStudentEquation('x²=2'),answer='−1,4142;2';
  const wrong=core.equationAttemptPoints(irr,'roots',answer,core.assessStudentEquation(irr,'roots',answer));
  assert.equal(wrong.length,1);
  assert.equal(core.decimalNumber(wrong[0].x),2);
});
