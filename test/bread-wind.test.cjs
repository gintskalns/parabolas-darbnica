const assert=require('node:assert/strict');
const test=require('node:test');
const fs=require('node:fs');
const path=require('node:path');
const sources=['math','five','wind'].map(n=>fs.readFileSync(path.resolve(__dirname,'../src/games/bread-'+n+'.js'),'utf8'));
const {breadFive,breadWind}=Function(sources.join('\n')+'\nreturn {breadFive,breadWind}')();
test('Wind preserves the mean, heat preserves the spread, and every order is solvable',()=>{
  assert.equal(breadFive.deck.length,8);
  const offsets=[0,2,-1,-2,1,-3,3,0];
  for(const [index,card] of breadFive.deck.entries()){
    const state=breadWind.create(index,card.start);
    const original=card.start.tins.map(t=>t.before.avg);
    const winners=[];
    for(let speed=0;speed<4;speed++)for(let shift=-4;shift<=4;shift++){
      const r=breadWind.evaluate({...state,speed,shift});
      const mean=220+offsets[index]+shift;
      assert.equal(r.temps.reduce((a,b)=>a+b)/5,mean);
      assert.equal(r.mean,mean);
      assert.equal(Math.max(...r.temps)-Math.min(...r.temps),[8,6,4,2][speed]);
      assert.equal(r.spread,8-2*speed);
      assert.deepEqual(r.temps,original.map(v=>v+offsets[index]+shift+(220-v)*speed/4));
      assert.equal(r.smiles,r.temps.filter(v=>Math.abs(v-220)<=2).length);
      assert.equal(r.won,index%2===0?speed===2&&mean===220:speed===3&&Math.abs(mean-220)<=1);
      if(r.won)winners.push([speed,shift]);
    }
    assert.equal(winners.length,index%2===0?1:3);
    assert.deepEqual(card.start.tins.map(t=>t.before.avg),original);
  }
});
test('Five smiles alone are insufficient for a thin crust',()=>{
  const w=breadWind.create(0,breadFive.deck[0].start);
  assert.deepEqual(breadWind.evaluate(w).temps,[224,216,218,220,222]);
  w.speed=3;
  const r=breadWind.evaluate(w);
  assert.equal(r.smiles,5);
  assert.equal(r.won,false);
  assert.deepEqual(r.temps,[221,219,219.5,220,220.5]);
  w.speed=2;
  assert.equal(breadWind.evaluate(w).won,true);
  w.speed=0;
  assert.equal(breadWind.evaluate(w).spread,8);
});
