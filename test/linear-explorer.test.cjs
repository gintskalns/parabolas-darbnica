const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const context=vm.createContext({});
for(const file of ['core/decimal.js','core/polynomial-parser.js','lessons/line-math.js']) {
  const filename=path.join(__dirname,'..','src',file);
  vm.runInContext(fs.readFileSync(filename,'utf8'),context,{filename});
}
const {parse,meet,formula,ratio}=vm.runInContext('lineMath',context);

test('Linear graphs | decimal comma, constants, cancellation and syntax errors',()=>{
  assert.equal(parse('y = −0,5 · x + 3').k,-.5);
  assert.equal(parse('-x').k,-1);
  assert.equal(parse('0').K,0);
  assert.equal(parse('3 + .2x + 0,1x').K,300);
  for (const s of ['y=', '2x²', 'x^9','2/x','alert(1)','x+', '1 2x','1001x','x+0,0001']) assert.throws(()=>parse(s),s);
  for (const k of [-1000,-.001,0,1,1.25,99.999]) for (const b of [-1000,-1,0,1000]) {
    const line=parse(formula(k,b));
    assert.deepEqual([line.k,line.b],[k,b]);
  }
});
test('Linear graphs | parallel, identical and near-parallel slopes use exact coefficients',()=>{
  const calc=(a,b)=>meet(parse(a),parse(b));
  assert.equal(calc('0,1x + 0,2x','0.3x+1').kind,'parallel');
  assert.equal(calc('x − 1','−1 + x').kind,'coincident');
  assert.equal(calc('2','2').kind,'coincident');
  assert.equal(calc('0','1').kind,'parallel');
  assert.equal(calc('999,999x − 1000','1000x + 1000').x,-2000000);
  assert.equal(calc('3x','1').label,'(1/3; 1)');
  assert.equal(ratio(-1,-1000).label,'0,001');
  const [a,b,c]=['0,2x','0,1x + 0,2','−0,1x + 1,8'].map(parse);
  for (const [first,second,x,y,label] of [
    [a,b,2,0.4,'(2; 0,4)'],
    [a,c,6,1.2,'(6; 1,2)'],
    [b,c,8,1,'(8; 1)'],
  ]) {
    for (const point of [meet(first,second),meet(second,first)]) {
      assert.deepEqual([point.kind,point.x,point.y,point.label],['point',x,y,label]);
    }
  }
});
test('Linear graphs | each intersection satisfies both equations in 10000 generated pairs',()=>{
  let seed=217;
  function coeff() {seed=(seed*1664525+1013904223)>>>0;return ((seed%2000001)-1000000)/1000;}
  for(let n=0;n<10000;n++) {
    const a=parse(formula(coeff(),coeff())), b=parse(formula(coeff(),coeff()));
    const p=meet(a,b);
    if(a.k===b.k) {assert.equal(p.kind,a.b===b.b?'coincident':'parallel');continue;}
    assert.equal(p.kind,'point');
    for (const line of [a,b]) assert.ok(Math.abs(line.k*p.x+line.b-p.y) < 1e-10*Math.max(1,Math.abs(p.y)));
  }
});
