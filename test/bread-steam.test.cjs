const assert=require('node:assert/strict');
const test=require('node:test');
const fs=require('node:fs');
const src=fs.readFileSync(require('node:path').resolve(__dirname,'../src/games/bread-steam.js'),'utf8');
const model=Function(src+'\nreturn breadSteam')();
test('All eight steam orders have exactly one valid plan',()=>{
  const answers=[[0,12],[2,11],[1,11],[0,10],[1,13],[2,10],[0,14],[2,13]];
  for(const [i,pair] of answers.entries()){
    const s=model.create(i);
    const wins=[];
    for(let start=0;start<=16;start++)for(let end=start+4;end<=20;end++){
      Object.assign(s,{steam:start,vent:end,mode:'done',time:20});
      assert.deepEqual(model.bounds(s,'steam'),[0,end-4]);
      assert.deepEqual(model.bounds(s,'vent'),[start+4,20]);
      const r=model.evaluate(s);
      assert.equal(r.wet,end-start);assert.equal(r.dry,20-end);
      assert.equal(start+r.wet+r.dry,20);
      if(model.won(s))wins.push([start,end]);
    }
    assert.deepEqual(wins,[pair]);
  }
});
test('Fog, expansion, venting and finishing follow the plan',()=>{
  const s=model.create(1);
  Object.assign(s,{steam:2,vent:11,mode:'running'});
  assert.equal(model.stage(s),'warm');
  const first=model.sample(s);
  s.time=3;
  assert.equal(model.stage(s),'wet');
  assert.equal(model.sample(s).mist,1);
  assert.ok(model.sample(s).rise>first.rise);
  s.time=11;
  assert.equal(model.stage(s),'dry');
  s.time=12;
  assert.ok(model.sample(s).mist>0&&model.sample(s).mist<1);
  s.time=16;
  assert.equal(model.sample(s).mist,0);
  assert.equal(model.won(s),false);
  s.mode='done';s.time=20;
  assert.equal(model.won(s),true);
});
