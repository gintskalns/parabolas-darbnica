// Check the transfer with an isolated journal and the real game modules.
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const sources=['math','moods','five','levers','season','wind','rudis'].map(n=>fs.readFileSync(path.join(__dirname,'../src/games/bread-'+n+'.js'),'utf8'));
const init=Function('document','sessionStorage',sources.join('\n')+'\nreturn {F:breadFive,S:breadSeason,W:breadWind,R:breadRudis}');
function fixture(){
  const data=new Map();
  const api=init({getElementById:()=>null},{getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)});
  const m={mystery:api.S.fresh(),five:api.F.fresh(),mode:0};
  api.R.navigate(m,'rd-chart');
  return {...api,m,s:m.mystery};
}
test('Only the solved tray with exactly the same ordered temperatures can cross over',()=>{
  const {m,s,S,R}=fixture(),first=S.cases()[0];
  assert.equal(R.cardFor(first),0);
  assert.notEqual(R.cardFor({temp:[216,224,218,220,222]}),0);
  assert.equal(R.cardFor({temp:first.temp.concat(220)}),-1);
  assert.equal(R.navigate(m,'rd-transfer'),false);
  S.guessRudis(s,212);assert.equal(s.tries,0);
  S.guessRudis(s,218);assert.equal(s.pages,0);
  assert.equal(R.navigate(m,'rd-transfer'),false);
  S.guessRudis(s,222);S.guessRudis(s,222);
  assert.equal(s.tries,0);assert.equal(s.rdTries,2);assert.equal(s.gold,0);assert.equal(s.pages,0);
  assert.ok(R.navigate(m,'rd-transfer'));
  assert.deepEqual(m.rudisFive.wind.base,first.temp);
  assert.equal(m.mode,1);
  s.num=1;assert.equal(R.navigate(m,'rd-transfer'),false);
});
test('A correct first guess earns the stamp once and the original game is preserved',()=>{
  const {m,s,S,R}=fixture(),old=m.five;
  old.shift=-2;old.attempts.add(-2);
  S.guessRudis(s,222);assert.equal(s.gold,s.stamps);assert.ok(s.gold);
  assert.equal(s.seenPlaces,S.placeBit(4,222));
  R.navigate(m,'rd-classic');
  R.navigate(m,'rd-transfer');
  m.rudisFive.wind.shift=4;
  R.navigate(m,'rd-exit');
  assert.equal(m.rudisFive,null);assert.equal(m.five,old);assert.equal(s.rdChart,false);
  assert.equal(old.shift,-2);assert.deepEqual([...old.attempts],[-2]);
  assert.equal(S.fresh().stage,'won');
});
test('All 36 fan and heat settings agree with the graph and the spread formula',()=>{
  const {m,s,S,R,W}=fixture();
  S.guessRudis(s,222);R.navigate(m,'rd-transfer');
  const wind=m.rudisFive.wind,solutions=[];
  for(let shift=-4;shift<=4;shift++)for(let speed=0;speed<4;speed++){
    const r=W.evaluate({...wind,speed,shift}),v=speed*.25;
    assert.equal(r.spread,8*(1-v));
    assert.deepEqual(r.temps,[4,-4,-2,0,2].map(d=>220+shift+d*(1-v)));
    assert.equal(r.smiles,r.temps.filter(t=>218<=t&&t<=222).length);
    assert.ok(Math.min(...r.temps)>=212&&Math.max(...r.temps)<=228);
    if(r.won)solutions.push([shift,speed*25]);
  }
  assert.deepEqual(solutions,[[0,50]]);
});
test('Recover heat, fan and proof without discarding the album on bad trial data',()=>{
  const {m,s,S,R}=fixture();
  S.guessRudis(s,222);
  Object.assign(s,{rdStep:2,rdFan:1,rdProof:2,rdChange:2,rdEnough:2,rdKnots:3,rdHeat:-2,rdFormula:true});
  S.save(s);
  m.mystery=S.fresh();
  R.navigate(m,'rd-transfer');
  assert.equal(m.rudisFive.step,'wind');assert.equal(m.rudisFive.wind.shift,-2);
  assert.equal(m.rudisFive.wind.speed,1);assert.equal(m.mystery.rdFormula,true);
  S.save({...s,rdHeat:-10});
  const repaired=S.fresh();
  assert.equal(repaired.rdStep,0);assert.equal(repaired.pages,0);assert.equal(repaired.gold,s.gold);
});
