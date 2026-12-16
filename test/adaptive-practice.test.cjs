const {test}=require('node:test');
const assert=require('node:assert/strict');
const {models,seeded,expected,check}=require('../tools/adaptive_cases.cjs');
const a=models();

test('First unaided checks only, all 16 windows and a later slide',()=>{
  const valid=[];
  for(let n=0;n<16;n++) {
    const {state,stream}=a.fresh('printer');
    const word=n.toString(2).padStart(4,'0').replaceAll('0','P').replaceAll('1','K');
    const random=seeded(500+n);
    for(const [i,c] of [...word].entries()) {
      if (i) a.nextAdaptiveRow(stream,'printer',state,true,random);
      assert.equal(a.observeAdaptiveStep(state,null),false);
      const offer=a.observeAdaptiveStep(state,c==='P'?'correct':'incorrect');
      if(offer) { assert.equal(i,3); valid.push(word); }
      assert.equal(a.observeAdaptiveStep(state,'correct'),false);
      assert.equal(state.history.length,i+1);
      assert.equal(state.history[i].correct,c==='P');
      assert.equal(state.latest,'correct');
    }
    for(let i=0;i<5;i++) {
      a.nextAdaptiveRow(stream,'printer',state,true,random);
      const shown=state.offered;
      const offer=a.observeAdaptiveStep(state,'incorrect');
      if (shown) assert.equal(offer,false);
      assert.equal(state.history.length,4);
    }
    assert.ok(state.offered);
  }
  assert.deepEqual(valid.sort(),['PKKK','KPKK','KKPK','KKKK'].sort());
});

test('Primer, correction and fallback use the current answer without changing the grade',()=>{
  const {stream,state}=a.fresh('printer');
  const starter=stream.current();
  const out=text=>a.adaptiveOutcome('printer',starter,a.assessPrinterTime(text,starter),text);
  for(const s of ['12','12.0','12,0','24/2']) assert.equal(out(s),'correct');
  for(const s of ['','-','a','0/0']) assert.equal(out(s),null);
  for(const s of ['2','2,00','6/3']) assert.equal(out(s),'alternative');
  assert.equal(out('2.00001'),'incorrect');
  const rank=a.adaptiveRank('printer',starter,out('12'));
  assert.equal(rank([10,8]),2);
  assert.equal(rank([9,6]),0);
  assert.equal(rank([12,6]),0);
  assert.equal(a.adaptiveRank('printer',starter,out('2'))([10,5]),2);
  a.observeAdaptiveStep(state,out('2'));
  a.observeAdaptiveStep(state,out('12'));
  const r=a.nextAdaptiveRow(stream,'printer',state,true,()=>0);
  assert.equal(rank(r),2);
  assert.equal(state.phase,'followup');
  a.observeAdaptiveStep(state,'correct');
  a.nextAdaptiveRow(stream,'printer',state,true,()=>0);
  assert.equal(state.phase,'ordinary');
  assert.equal(state.history[0].correct,false);
});

test('Minimum number, not primary group size, determines the next trip',()=>{
  const first=[120,4,10,11];
  const up=[95,4,9,12],exact=[126,2,9,11];
  const ranks=text=>a.adaptiveRank('trip',first,a.adaptiveOutcome('trip',first,a.assessTripLimit(text,first),text));
  assert.ok(ranks('17')(up)>ranks('17')(exact));
  assert.ok(ranks('18')(exact)>ranks('18')(up));
  assert.equal(ranks('18')([140,2,9,10]),0);
  assert.equal(ranks('18')([84,4,10,11]),3);
});

test('Hill feedback only counts evaluated Δh and uses a short opening sequence',()=>{
  const {state,stream}=a.fresh('hill');
  const row=stream.current(),v=a.hillResults(row).map(String);
  for(let i=0;i<6;i++) {
    const wrong=v.slice();wrong[i]='999';
    assert.equal(a.adaptiveOutcome('hill',row,a.assessRun('hill',wrong,undefined,row)),[null,null,null,null,'incorrect','correct'][i]);
  }
  v[4]='?';
  assert.equal(a.adaptiveOutcome('hill',row,a.assessRun('hill',v,undefined,row)),null);
  a.observeAdaptiveStep(state,'correct');
  const low=a.nextAdaptiveRow(stream,'hill',state,true,()=>0);
  assert.equal(expected('hill',low),-16);
  a.observeAdaptiveStep(state,'incorrect');
  const high=a.nextAdaptiveRow(stream,'hill',state,true,()=>0.01);
  assert.ok(expected('hill',high)>0 && expected('hill',high)!==16);
  assert.equal(state.phase,'followup');
  a.observeAdaptiveStep(state,'correct');
  a.nextAdaptiveRow(stream,'hill',state,true,()=>0);
  assert.equal(state.phase,'ordinary');
});

test('Malformed or duplicate state cannot be promoted to a new observation',()=>{
  const {state}=a.fresh('trip'),pool=a.storyPools.trip;
  a.observeAdaptiveStep(state,'incorrect');
  assert.equal(a.validAdaptiveSession(state,pool),true);
  for(const bad of [{current:'x'},{history:[...state.history,...state.history]},{offered:123},{step:'?'},{phase:4},{latest:'answer'},{history:[]}]){
    assert.equal(a.validAdaptiveSession({...state,...bad},pool),false);
  }
  state.step='fresh';
  assert.equal(a.observeAdaptiveStep(state,'incorrect'),false);
  assert.equal(state.step,'blocked');
  assert.equal(state.history.length,1);
});

for (const key of ['printer','trip','hill']) {
  test(key+' | all answers use existing grader and independent target',()=>{
    for (const row of a.storyPools[key]) {
      const expectedValue=expected(key,row);
      for(const value of [expectedValue,expectedValue-1,expectedValue+1]) {
        const result=check(a,key,row,value);
        assert.equal(result.status,value===expectedValue?'correct':'incorrect');
        assert.equal(a.adaptiveOutcome(key,row,result,String(value))==='correct',value===expectedValue);
      }
    }
  });
  test(key+' | reload, exhausted pool, no repeats, one call per committed draw',()=>{
    const pool=a.storyPools[key],random=seeded(712345);
    let {state,stream}=a.fresh(key);
    const recent=[],cycle=new Set();
    for(let i=0;i<pool.length*4;i++) {
      const id=JSON.stringify(stream.current());
      assert.equal(id,state.current);
      assert.ok(!recent.slice(-10).includes(id));
      assert.ok(!cycle.has(id));
      recent.push(id);cycle.add(id);
      if (cycle.size===pool.length) cycle.clear();
      if (i%9===1) state.step='blocked';
      a.observeAdaptiveStep(state,i%3===0?'incorrect':'correct');
      let calls=0;
      a.nextAdaptiveRow(stream,key,state,i%5!==0,()=>{calls++;return random();});
      assert.equal(calls,1);
      if (i%7===0) {
        a.lessonStreams.clear();
        stream=a.lessonStream(key,pool);
        state=JSON.parse(JSON.stringify(state));
        assert.ok(a.validAdaptiveSession(state,pool));
      }
    }
    assert.equal(cycle.size,0);
  });
}
