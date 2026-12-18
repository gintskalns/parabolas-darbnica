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
