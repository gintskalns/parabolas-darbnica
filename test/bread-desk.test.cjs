const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const source=['calculator/calculator.js','games/bread-desk.js'].map(f=>fs.readFileSync(require('node:path').resolve(__dirname,'../src',f),'utf8')).join('\n');
const {calculate}=vm.runInNewContext(source+'\nbreadDesk',{});
test('Notebook calculator uses the four known temperatures and the correct order of operations',()=>{
  for(const [expression,expected] of [
    ['224 + 216 + 218 + 220','878'],['5 × 220 − (224 + 216 + 218 + 220)','222'],
    ['1308 ÷ 6','218'],['8 × (1 − 0,25)','6'],['220 - (-4)','224'],['-4 + 2','−2'],
    ['1.5 * (2 + 3)','7,5'],['20/2/5','2'],['2+3*4','14'],['(.5+0,25)*2','1,5']
  ]){
    const r=calculate(expression);
    assert.equal(r.value,expected);assert.equal(r.approx,false);
  }
});
test('Scratch arithmetic rounds only at the end and flags approximations',()=>{
  assert.equal(calculate('1 ÷ 3 × 3').value,'1');
  assert.equal(calculate('0,1 + 0,2').value,'0,3');
  assert.equal(calculate('1/3').approx,true);
  assert.equal(calculate('−2/3').value,'−0,66666666667');
  assert.equal(calculate('4/(-2)').value,'−2');
  assert.equal(calculate('-0,0').value,'0');
});
test('Only bounded arithmetic is accepted and invalid work has no result',()=>{
  for(const invalid of ['','2(3)','1+','--','()','1=2','3 5','4,2,1','0xff','1e3','1/0','7÷(3−3)','2**4',
    'document.title','alert(1)','2+3)','(1+2','1'.repeat(101),'1/1000000000','999999999999+1']){
    assert.throws(()=>calculate(invalid),undefined,invalid);
  }
});
