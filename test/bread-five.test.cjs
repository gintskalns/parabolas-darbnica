const assert=require('node:assert/strict');
const test=require('node:test');
const fs=require('node:fs');
const path=require('node:path');
const sources=['math','five'].map(name=>fs.readFileSync(path.resolve(__dirname,'../src/games/bread-'+name+'.js'),'utf8'));
const {breadMath,breadFive}=Function(sources.join('\n')+'\nreturn {breadMath,breadFive}')();
// Section 3, independent of the model. The loaf numbers below are zero-based.
// Map, S layout, S before, S after, L, then both hiders and their slices.
const cases=[
  [0,"A",[224,216,218,220,222],[222,218,218,220,222],[222,220,218,220,220],[0,[227,225,214],[223,223,220]],[2,[215,213,226],[217,217,220]]],
  [1,"A",[216,224,222,220,218],[218,222,222,220,218],[218,220,222,220,220],[0,[215,213,226],[217,217,220]],[2,[227,225,214],[223,223,220]]],
  [2,"B",[218,220,222,224,216],[218,220,222,222,218],[220,220,222,220,218],[2,[214,225,227],[220,223,223]],[4,[226,213,215],[220,217,217]]],
  [3,"B",[222,220,218,216,224],[222,220,218,218,222],[220,220,218,220,222],[2,[226,213,215],[220,217,217]],[4,[214,225,227],[220,223,223]]],
  [8,"A",[224,216,216,220,224],[222,218,218,220,222],[220,220,220,220,220],[0,[226,226,208],[223,223,220]],[2,[214,214,232],[217,217,220]]],
  [9,"A",[216,224,224,220,216],[218,222,222,220,218],[220,220,220,220,220],[0,[214,214,232],[217,217,220]],[2,[226,226,208],[223,223,220]]],
  [10,"B",[216,220,224,224,216],[218,220,222,222,218],[220,220,220,220,220],[2,[208,226,226],[220,223,223]],[4,[232,214,214],[220,217,217]]],
  [11,"B",[224,220,216,216,224],[222,220,218,218,222],[220,220,220,220,220],[2,[232,214,214],[220,217,217]],[4,[208,226,226],[220,223,223]]]
];
const inBand=n=>218<=n&&n<=222;
const avgs=(plan,phase)=>plan.tins.map(t=>t[phase].avg);
const range=a=>Math.max(...a)-Math.min(...a);
test('The challenge deck filters the 13 original maps and keeps the original order',()=>{
  assert.equal(breadMath.maps.length,13);
  assert.deepEqual(breadFive.deck.map(card=>breadMath.maps.indexOf(card.map)),cases.map(row=>row[0]));
  for(const [i,map] of breadMath.maps.entries()){
    const c=breadFive.card(map);
    assert.equal(Boolean(c),cases.some(row=>row[0]===i));
    if(!c)continue;
    assert.equal(c.start.spread,8);
    assert.ok(c.lazy.spread<=4);
    for(let n=-4;n<=4;n++)assert.equal(avgs(c.start,'before').every(t=>inBand(t+n)),false);
    assert.ok(avgs(c.start,'after').every(inBand));
    assert.ok(avgs(c.lazy,'before').every(inBand));
  }
});
for(const [id,key,before,after,lazy,...secrets] of cases){
  test('Map '+id+' • exact means, slice temperatures, end gaps and point symmetry',()=>{
    const map=breadMath.maps[id],c=breadFive.card(map);
    assert.equal(c.start.key,key);
    assert.equal(c.lazy.key,key==='A'?'B':'A');
    assert.deepEqual(avgs(c.start,'before'),before);
    assert.deepEqual(avgs(c.start,'after'),after);
    assert.deepEqual(avgs(c.lazy,'before'),lazy);
    assert.deepEqual(c.hidden.slice().sort(),secrets.map(a=>a[0]));
    for(const [i,raw,cooked] of secrets){
      const t=c.lazy.tins[i];
      assert.deepEqual(t.before.parts,raw);
      assert.deepEqual(t.after.parts,cooked);
      assert.equal(range(raw),id<4?13:18);
      assert.equal(t.after.gap,3);
      assert.equal(Math.abs(t.before.avg-t.after.avg),id<4?0:2);
    }
    for(const plan of [c.start,c.lazy])for(const tin of plan.tins){
      for(const phase of ['before','after']){
        const {parts,avg,gap}=tin[phase];
        const sum=tin.cells.reduce((s,i)=>s+(phase==='after'?(map[i]+map[29-i])/2:map[i]),0);
        assert.equal(sum,avg*6);
        assert.equal(parts[0]+parts[1]+parts[2],avg*3);
        assert.equal(gap,Math.abs(parts[0]-parts[2]));
      }
    }
    if(id<4){
      const honest=c.lazy.tins.filter((t,i)=>!c.hidden.includes(i));
      assert.deepEqual(honest.map(t=>Math.abs(t.after.avg-t.before.avg)).sort(),[0,2,2]);
      assert.equal(Math.max(...honest.map(t=>t.after.gap)),3.5);
      assert.deepEqual(secrets.map(([i])=>c.lazy.tins[i].before.gap).sort(),[11,13]);
    }
  });
}

test('All eight trays have one usable lever and two provably blocked alternatives',()=>{
  const lib=Function(fs.readFileSync(path.resolve(__dirname,'../src/games/bread-levers.js'),'utf8')+'\nreturn breadLevers')();
  for(const [index,c] of breadFive.deck.entries()){
    const l=lib.create(index,c.start);
    assert.equal(Math.min(...l.v)+2,218);
    assert.equal(Math.max(...l.v)-2,222);
    let useful=0;
    for(const [i,pair] of l.menu.entries()){
      l.i=i;
      let possible=false;
      for(let k=-4;k<=4;k++)for(let s=-4;s<=4;s++)if(lib.heat(l.v,pair,k,s).every(inBand))possible=true;
      const block=lib.blocked(l);
      assert.equal(!block,possible);
      if(possible){useful++;continue}
      assert.equal(pair.includes(block.i),pair.includes(block.j));
      assert.ok(block.gap>4);
      if(!index)assert.deepEqual(block,{i:0,j:i,gap:i===1?8:6});
    }
    assert.equal(useful,1);
    for(const j of c.hidden){
      const {before,after}=c.lazy.tins[j];
      assert.ok(Math.abs(before.gap-after.gap)>Math.abs(before.avg-after.avg));
    }
  }
});
