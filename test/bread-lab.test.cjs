// Standalone checks of the observable lab model. No browser storage required.
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const source=['bread-batches','bread-lab'].map(s=>fs.readFileSync('src/games/'+s+'.js','utf8')).join('\n');
const [model,lab]=vm.runInNewContext(source+'\n;[breadBatches,breadLab]');
test('Every legal plan appears on all four graphs with independently computed values',()=>{
  let count=0;
  for(const order of model.recipes){
    const avg=order.temps.reduce((a,b)=>a+b)/order.temps.length;
    for(let shift=-4;shift<=4;shift++)for(let speed=0;speed<=3;speed++)
      for(let B=order.timed?16:20;B<=(order.timed?24:20);B++)
      for(let steam=0;steam<=B-4;steam++)for(let vent=steam+4;vent<=B;vent++){
        const p={shift,speed,steam,vent,...(order.timed?{B}:{})};
        for(let topic=0;topic<4;topic++){
          const {points,key,lo,hi}=lab.samples(order,p,topic);
          assert.equal(points.length,hi-lo+1);
          const pt=points[p[key]-lo];
          assert.equal(pt.x,p[key]);
          const wanted=topic<2?order.temps.map(t=>t+shift+speed*(avg-t)/4):
            [topic===2?vent-steam:(B-vent)*(4+speed)/4];
          assert.equal(pt.ys.length,wanted.length);
          wanted.forEach((v,j)=>assert.equal(pt.ys[j],v));
        }
        count++;
      }
  }
  assert.equal(count,22032+2*50652);
});
test('Forecast input is bounded and changing any setting voids a match',()=>{
  const plan=model.initial(),g={kind:0,answer:3,plan};
  for(const invalid of [null,{},[],{...g,kind:-1},{...g,answer:6},{...g,answer:'3'},{...g,plan:{...plan,vent:3}}]){
    assert.equal(lab.readGuess(invalid),null);
  }
  const saved=lab.readGuess(g);
  assert.notEqual(saved.plan,plan);
  const order=model.recipes[0],r=model.evaluate(order,plan);
  for(const [kind,want] of [3,0,0].entries())assert.equal(lab.actual({kind},order,r),want);
  assert.match(lab.feedback(saved,order,plan,r),/precīzi/);
  for(const key of Object.keys(plan)){
    const changed={...plan,[key]:plan[key]+1};
    assert.doesNotMatch(lab.feedback(saved,order,changed,model.evaluate(order,changed)),/precīzi/);
  }
});
test('Ties in the three-bake comparison accept all equally narrow spreads',()=>{
  const bakes=[0,3,3].map((speed,i)=>({...model.initial(),speed,shift:i}));
  assert.doesNotMatch(lab.reflect(model.recipes[0],bakes,0),/Pareizi/);
  for(const i of [1,2])assert.match(lab.reflect(model.recipes[0],bakes,i),/Pareizi/);
});
