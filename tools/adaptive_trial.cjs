// Run from either checkout: node tools/adaptive_trial.cjs > results.json
// A = standard, B = paired, C = paired with one optional invitation.
// No effect of an invitation on a future answer is assumed.
const assert=require('node:assert/strict');
const {models,seeded,expected,check}=require('./adaptive_cases.cjs');
const api=models();
const keys=['printer','trip','hill'];
const seeds={development:2026121601,holdout:2026121691};
const draws=10000,sessions=2000;
const scenarios=['correct','slip10','approximate','random50','intuitive50','intuitive75','intuitive100','recover','change'];
const result={seeds,draws,sessions,scenarios,pools:{},long:{},short:{}};
const pick=(items,random)=>items[Math.floor(random()*items.length)];
function goodPair(key,row,next) {
  const x=expected(key,row),y=expected(key,next);
  if (key==='printer') return x!==y && row[1]*next[0]!==next[1]*row[0];
  if (key==='trip') {
    const group=([b,p,,m])=>b%(m-p)===0 ? 0 : (b/(m-p))%1<0.5 ? 1 : 2;
    return x!==y && group(row)!==group(next);
  }
  return x*y<0 && Math.abs(x)!==Math.abs(y);
}
function experiment(key) {
  const pool=api.storyPools[key],idx=keys.indexOf(key);
  const values=[...new Set(pool.map(r=>expected(key,r)))].sort((a,b)=>a-b);
  const labels=new Map(pool.map(row=>[row,JSON.stringify(row)]));
  const alternatives=new Map();
  const outcomes=new Map();
  for (const row of pool) {
    const [a,t,c]=row,x=expected(key,row);
    let list=values.filter(n=>key==='printer'?n>t && Math.sign(n-a)===Math.sign(2*t-a):
      key==='trip'?n<a/(c-t):Math.sign(n)===Math.sign(x));
    if (list.length<=1) {
      const centre=key==='hill'?0:key==='printer'?a:x;
      list=values.filter(n=>key!=='printer'||n>t).sort((u,v)=>Math.abs(u-centre)-Math.abs(v-centre)||u-v).slice(0,3);
    }
    alternatives.set(row,list);
    outcomes.set(row,new Map());
  }
  // The cache contains only results from real checks of the identical row and numeric input.
  function grade(row,answer) {
    const cache=outcomes.get(row);
    if (!cache.has(answer)) {
      const checked=check(api,key,row,answer);
      const correct=answer===expected(key,row);
      assert.equal(checked.status,correct?'correct':'incorrect');
      const code=api.adaptiveOutcome(key,row,checked,String(answer));
      assert.equal(code==='correct',correct);
      cache.set(answer,code);
    }
    return cache.get(answer);
  }
  function simulate(row,model,step,n,random) {
    const [a,t,,m]=row,x=expected(key,row);
    const wrong=key==='trip'?Math.floor(a/(m-t)):key==='printer'?a-t:Math.abs(x);
    switch(model) {
      case 'slip10': return random()<.1?x+(random()<.5?-1:1):x;
      case 'recover': return step<n/2?wrong:x;
      case 'change': return step<n/2?x:wrong;
      case 'approximate': return key==='trip'?Math.round(a/(m-t)):
        key==='printer'?a*(2*t===a?1:2*t>a?2:.5):Math.round((300+x)/5)*5-300;
      case 'random50': return pick(values,random);
      case 'intuitive50':
      case 'intuitive75':
      case 'intuitive100': return pick(alternatives.get(row),random);
      default: return x;
    }
  }
  // Fixed pair positions in all arms, including when a preference must fall back.
  // The symmetric starter and the next two hills form a separate opening triple.
  function run(arm,model,n,seed) {
    const {state,stream}=api.fresh(key);
    const random=seeded(seed), answers=seeded(seed^0x6749a7ef);
    const positions=new Set();
    if (/^(random|intuitive)/.test(model)) {
      const indexes=Array.from({length:n},(_,i)=>i);
      const exact=n*Number(model.match(/\d+/)[0])/100;
      // 6 × 75% = 4.5: balance four and five guesses across matched sessions.
      const count=seed%2===0 ? Math.floor(exact) : Math.ceil(exact);
      for (let i=0;i<count;i++) positions.add(indexes.splice(Math.floor(answers()*indexes.length),1)[0]);
    }
    const freq=new Map(),recent=[],cycle=new Set();
    let pairs=0,good=0,correct=0,offerAt=0,misses=0,preferences=0,first=null;
    const seq=[];
    for (let i=0;i<n;i++) {
      const row=stream.current(),id=labels.get(row);
      assert.ok(id && !cycle.has(id) && !recent.includes(id));
      recent.push(id);if(recent.length>10)recent.shift();
      cycle.add(id);
      if (cycle.size===pool.length) cycle.clear();
      freq.set(id,(freq.get(id)||0)+1);
      const wanted=positions.size && !positions.has(i)?'correct':model;
      const answer=simulate(row,wanted,i,n,answers);
      const code=grade(row,answer);
      correct+=Number(code==='correct');
      const pos=i-(key==='hill'?3:0);
      if (pos>=0 && pos%2===0) first=row;
      if (pos>=0 && pos%2===1) {
        pairs++;
        good+=Number(goodPair(key,first,row));
      }
      const show=arm!=='A' && api.observeAdaptiveStep(state,code);
      if (arm==='C' && show) { assert.equal(offerAt,0);offerAt=i+1; }
      seq.push(id+code);
      if (i===n-1) break;
      if (arm==='A') stream.next(random);
      else {
        const pref=state.phase!=='followup' && state.latest;
        const rank=pref && api.adaptiveRank(key,row,state.latest,state.phase==='opening',api.hillResults);
        const next=api.nextAdaptiveRow(stream,key,state,true,random);
        if (rank) {preferences++;misses+=Number(rank(next)===0);}
      }
    }
    return {good,pairs,correct,offerAt,preferences,misses,unique:freq.size,
      min:Math.min(...freq.values()),max:Math.max(...freq.values()),seq};
  }
  result.pools[key]=pool.length;
  result.long[key]={};result.short[key]={};
  for (const [label,seed] of Object.entries(seeds)) {
    const arms={};let tracked;
    for (const arm of ['A','B','C']) {
      const {seq,...stats}=run(arm,'correct',draws+1,seed+idx);
      assert.equal(stats.unique,pool.length);
      assert.ok(stats.max-stats.min<=1);
      if (arm==='B') tracked=seq;
      if (arm==='C') assert.deepEqual(seq,tracked);
      arms[arm]=stats;
    }
    result.long[key][label]=arms;
  }
  for(const n of [6,20]) {
    const table=result.short[key][n]={};
    for (const [j,scenario] of scenarios.entries()) {
      const totals={};
      for(const arm of ['A','B','C']) totals[arm]={good:0,pairs:0,correct:0,offers:0,preferences:0,misses:0};
      for(let i=0;i<sessions;i++) {
        const seed=(seeds.holdout+0x10000*(j+10*idx+100*n)+Math.imul(i,0x9e3779b1))>>>0;
        let paired;
        for(const arm of ['A','B','C']) {
          const s=run(arm,scenario,n,seed),r=totals[arm];
          if (arm==='B') paired=s.seq;
          if (arm==='C') {
            assert.deepEqual(s.seq,paired);
            if (scenario==='recover') assert.ok(!s.offerAt || s.offerAt<=n/2);
          }
          r.offers+=Number(s.offerAt>0);
          for(const k of ['good','pairs','correct','preferences','misses']) r[k]+=s[k];
        }
      }
      table[scenario]=totals;
    }
  }
  result.pools[key+'CheckedPairs']=[...outcomes.values()].reduce((s,c)=>s+c.size,0);
  console.error(key+' completed');
}
for (const key of keys) experiment(key);
console.log(JSON.stringify(result,null,2));
