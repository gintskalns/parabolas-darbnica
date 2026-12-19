const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const core = vm.createContext({});
for (const file of ['decimal.js','quadratic.js','coefficient-scale.js']) {
  vm.runInContext(fs.readFileSync(path.resolve(__dirname,'../src/core',file),'utf8'),core);
}
function row(values,index) {
  return Array.from(core.coefficientKinds(core.decimalAnalysis(values).coefficients,index));
}
test('The three personal scales each classify 201 tenths, including a = 0',()=>{
  const values = ['1.4','-6.8','3.2'];
  const expected = [[16,120,64,1],[8,108,85,0],[8,175,18,0]];
  for (const [index,counts] of expected.entries()) {
    const kinds = row(values,index);
    assert.equal(kinds.length,201);
    assert.deepEqual(['rational','irrational','none','other'].map(k=>kinds.filter(t=>t===k).length),counts);
    const changed = [...values];
    changed[index] = '1.234567890123456789';
    assert.deepEqual(row(changed,index),kinds);
  }
  assert.deepEqual(row(values,2).flatMap((t,i)=>t==='rational'?[(i-100)/10]:[]),[-9.6,-8.2,-1,0,4.8,5.4,7.8,8]);
});
test('Every slot agrees with the exact quadratic solver, including fine decimals, tangencies and linear cases',()=>{
  const examples = [['1','-2','1'],['-2','1.25','-0.125'],['0','0','0'],['0','3','1'],
    ['1.0000000000000000001','-2','1'],['-0.03','0.04','-0.01'],['1e-120','-1.3e-80','2e-90'],['2e100','1e60','-3']];
  for (const values of examples) for (let index=0;index<3;index++) {
    row(values,index).forEach((actual,i)=>{
      const sample=[...values]; sample[index]=String((i-100)/10);
      const model=core.decimalAnalysis(sample);
      const expected=!model.coefficients[0].n?'other':model.sign<0?'none':model.sign===0?'double':
        core.rationalRadical(model.D)?'rational':'irrational';
      assert.equal(actual,expected,sample.join(', '));
    });
  }
});
test('Automatic stops follow both travel directions, including skipped and reflected frames',()=>{
  const kinds = row(['1.4','-6.8','3.2'],2);
  const stop = (x,dir,end,after=dir)=>core.firstRationalStop(kinds,x,dir,{x:end,direction:after});
  assert.equal(stop(4.7,1,4.9),48);
  assert.equal(stop(4.9,-1,4.7),48);
  assert.equal(stop(4.8,1,4.92),undefined);
  assert.equal(stop(4.8,-1,4.6),undefined);
  assert.equal(stop(-0.1,1,0.1),0);
  kinds.fill('none');
  kinds[100]='other';
  assert.equal(stop(-0.1,1,0.1),undefined);
  kinds[199]='double';
  assert.equal(stop(10,-1,9.81),99);
  assert.equal(stop(9.98,1,9.9,-1),99);
  kinds[200]='rational';
  assert.equal(stop(9.9,1,9.9,-1),100);
  kinds[0]='double';
  assert.equal(stop(-9.9,-1,-9.9,1),-100);
});

function targets(values,index=2) {
  return core.doubleRootTargets(core.decimalAnalysis(values).coefficients,index);
}
test('Both phone examples reach exact off-grid tangencies and the nearest green mark',()=>{
  for (const [values,expected,root] of [
    [['0.1','-1.1','-2.9'],'3.025',5.5],[['0.5','-0.5','-1'],'0.125',0.5]
  ]) {
    const {values:doubles} = targets(values);
    const kinds = row(values,2);
    const mark = core.nearestScaleMark(kinds,doubles,Math.round(Number(expected)*10)/10,0.25,true);
    assert.equal(mark.kind,'double');
    assert.equal(core.decimalNumber(mark.value),Number(expected));
    const exact = core.decimalAnalysis([...values.slice(0,2),expected]);
    assert.equal(exact.sign,0);
    assert.deepEqual(Array.from(core.decimalRoots(exact)),[root]);
    assert.equal(core.nearestScaleMark(kinds,doubles,-9,0.25,false),undefined);
  }
  const values = ['0.1','-1.1','-2.9'];
  const kinds = row(values,2);
  assert.equal(core.adjacentRationalTick(kinds,core.parseDecimal('-2.9'),1),-26);
  assert.equal(core.decimalNumber(core.nearestScaleMark(kinds,[],-2.5,0.3,true).value),-2.6);
});
test('Directional navigation excludes double roots and respects exact boundaries',()=>{
  const kinds = row(['1','-2','1'],2);
  const next = (value,dir)=>core.adjacentRationalTick(kinds,core.parseDecimal(value),dir);
  assert.equal(next('0.00000000000000000001',-1),0);
  assert.equal(next('1',-1),0);
  assert.equal(next('0',1),undefined);
  assert.equal(next('-10',-1),undefined);
  assert.equal(next('10',1),undefined);
  assert.equal(next('-3.00000000000000000001',1),-30);
});
test('D = 0 for each coefficient, exclusions, non-decimal values and scale limits',()=>{
  const checks=[
    [['1','1','-2'],0,[-0.125]],[['-1','1','-2.25'],1,[-3,3]],
    [['0','2','1'],0,[1]],[['2','0','0'],1,[0]],[['-1','-3','0'],2,[-2.25]],
    [['0.01','4','1'],2,[400]],[['10','-2','0'],2,[0.1]]
  ];
  for (const [values,index,expected] of checks) {
    const result = targets(values,index);
    assert.deepEqual(Array.from(result.values,core.decimalNumber),expected);
    for (const target of result.values) {
      const updated = [...values];
      updated[index]=String(target.n)+'e'+target.e;
      const model = core.decimalAnalysis(updated);
      assert.ok(model.coefficients[0].n);
      assert.equal(model.sign,0);
    }
  }
  for (const [values,index,reason] of [
    [['0','1','1'],2,'linear'],[['1','1','0'],0,'impossible'],[['1','0','0'],0,'any'],
    [['1','0','1'],0,'impossible'],[['1','0','-1'],1,'negative'],
    [['1','0','2'],1,'radical'],[['3','1','2'],2,'fraction']
  ]) assert.equal(targets(values,index).reason,reason);
  for (const x of ['10.000000000000000001','-10.0000001','400']) assert.ok(!core.withinRootScale(core.parseDecimal(x)));
});
