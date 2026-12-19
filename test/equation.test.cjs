const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const app = fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
const core = vm.createContext({});
for (const name of ['EXACT_DECIMAL','PRACTICE_EXERCISE','PRACTICE_ANSWERS']) {
  vm.runInContext(app.split('// '+name+'_BEGIN')[1].split('// '+name+'_END')[0],core);
}
vm.runInContext(fs.readFileSync(path.join(__dirname,'..','src','core','polynomial-parser.js'),'utf8'),core);
vm.runInContext(fs.readFileSync(path.join(__dirname,'..','src','lessons','equation.js'),'utf8'),core);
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
  const model=core.readStudentEquation('1,4x²−6,8x+3,2=0');
  assert.equal(core.assessStudentEquation(model,'roots','0,5280;4,3292').status,'correct');
  assert.equal(core.assessStudentEquation(model,'roots','4.3291;0.5280').status,'incorrect');
  assert.equal(core.assessStudentEquation(model,'roots','0.528;0.528').status,'incorrect');
});
