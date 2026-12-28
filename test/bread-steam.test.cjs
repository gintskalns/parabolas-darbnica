const assert=require('node:assert/strict');
const test=require('node:test');
const fs=require('node:fs');
const src=fs.readFileSync(require('node:path').resolve(__dirname,'../src/games/bread-steam.js'),'utf8');
const model=Function(src+'\nreturn breadSteam')();
test('Steam reload keeps the last plan, freezes unfinished time and recomputes results from the recipe',()=>{
  for(let i=0;i<8;i++){
    const order=model.create(i);
    const plan={steam:order.begin,vent:order.end};
    const done=model.restore(i,{...plan,mode:'done',time:4,name:'stale',end:99});
    assert.equal(done.name,order.name);assert.equal(done.time,20);assert.ok(model.won(done));
    assert.ok(!model.won(model.restore(i,{...plan,vent:20,mode:'done'})));
    for(const mode of ['paused','running']){
      const saved=model.restore(i,{...plan,mode,time:5.25,wipeAt:4.5});
      assert.equal(saved.mode,'paused');assert.equal(saved.time,5.25);assert.equal(saved.wipeAt,4.5);
      assert.equal(model.stage(saved),'wet');
      assert.deepEqual(model.bounds(saved,'steam'),[plan.steam,plan.steam]);
      assert.equal(model.bounds(saved,'vent')[0],Math.max(6,plan.steam+4));
      assert.ok(!model.won(saved));
    }
  }
  for(const [steam,vent] of [[-1,12],[0,21],[9,12],[7,4],[0,11.5],['0',12]]){
    assert.deepEqual(model.restore(0,{steam,vent,mode:'done'}),model.create(0));
  }
  for(const time of [-2,NaN,Infinity,'10',20,21]){
    assert.equal(model.restore(0,{steam:0,vent:12,time,mode:'running'}).mode,'ready');
  }
});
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

test('The last minutes clear the glass progressively, even with a late hatch',()=>{
  for(const vent of [12,16,17,18,19,20]){
    const s={...model.create(0),mode:'running',vent,time:vent-.01};
    let previous=model.sample(s).mist;
    assert.equal(previous,1);
    let transitions=0;
    for(let i=0;i<=(20-vent)*10;i++){
      s.time=vent+i/10;
      const mist=model.sample(s).mist;
      assert.ok(mist>=0&&mist<=previous);
      if(mist>0&&mist<1)transitions++;
      previous=mist;
    }
    if(vent<20)assert.ok(transitions>1);
    assert.equal(previous,0);
  }
});

test('The oven locks past events, leaves future minutes editable and unlocks for replay',()=>{
  const s={...model.create(0),mode:'running',time:4.5,vent:9};
  assert.deepEqual(model.bounds(s,'steam'),[0,0]);
  assert.deepEqual(model.bounds(s,'vent'),[5,20]);
  s.time=8.99;assert.deepEqual(model.bounds(s,'vent'),[9,20]);
  s.time=9;assert.deepEqual(model.bounds(s,'vent'),[9,9]);
  s.mode='paused';assert.deepEqual(model.bounds(s,'vent'),[9,9]);
  s.mode='done';assert.deepEqual(model.bounds(s,'vent'),[4,20]);
});
test('Editing future events preserves the current bake and the crust never stops browning',()=>{
  for(let i=0;i<8;i++){
    const s={...model.create(i),mode:'running',time:2};
    assert.deepEqual(model.sample({...s,steam:3}),model.sample({...s,steam:4}));
    for(let vent=4;vent<=20;vent++){
      s.vent=vent;s.time=vent-.01;
      assert.deepEqual(model.sample(s),model.sample({...s,vent:20}));
      let previous={rise:0,tint:0};
      for(let tick=1;tick<=160;tick++){
        s.time=tick/8;
        const now=model.sample(s);
        assert.ok(now.rise>=previous.rise&&now.rise<=1);
        assert.ok(now.tint>previous.tint);
        previous=now;
      }
    }
  }
});
