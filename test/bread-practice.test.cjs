const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync(require('node:path').resolve(__dirname,'../src/games/bread-practice.js'),'utf8');
const {goals,problem}=vm.runInNewContext(source+'\nbreadPractice',{});
test('Operation prompts never contain a numerical answer',()=>{
  const keys={pack:'×÷',first:'+×−',undo:'−+×−',pair:'−−÷',mirror:'−−',marks:'+−',heat:'−×÷×',oven:'−−××',means:'+÷−',divide:'÷+−',sum:'+÷−'};
  for(const [mode,ops] of Object.entries(keys)){
    const steps=goals(mode);
    assert.equal(steps.map(row=>row[1]).join(''),ops);
    for(const [question,op,right,retry] of steps){
      assert.ok(question&&op&&right&&retry);
      assert.doesNotMatch(right+retry,/\d/);
    }
  }
});
test('Head arithmetic matches every displayed question at low, middle and high inputs',()=>{
  for(const n of [0,.45,.99999])for(let i=0;i<5;i++){
    const {text,answer}=problem(i,()=>n);
    const [a,b]=text.match(/\d+/g).map(Number);
    assert.equal(answer,[b-a,a+b,(a+b)/2,b/a,a*b][i]);
    assert.ok(Number.isInteger(answer)&&answer>0);
  }
});
