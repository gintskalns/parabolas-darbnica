const assert=require('node:assert/strict');
const test=require('node:test');
const fs=require('node:fs');
const src=fs.readFileSync(require('node:path').resolve(__dirname,'../src/games/bread-batches.js'),'utf8');
const bakery=Function(src+'\nreturn breadBatches')();
// Independent quarter-degree arithmetic, including exact threshold boundaries.
for(const [i,recipe] of bakery.recipes.slice(0,4).entries())test('All 5,508 plans · '+recipe.name,()=>{
  const centre=[222,219,218,222][i];
  const targetWet=[12,14,9,11][i],targetDry=[12,8,17,14][i];
  let trials=0,perfect=0;
  for(let fan=0;fan<=3;fan++)for(let heat=-4;heat<=4;heat++)
    for(let start=0;start<=16;start++)for(let open=start+4;open<=20;open++){
      const p={shift:heat,speed:fan,steam:start,vent:open};
      const r=bakery.evaluate(recipe,p);
      const q=recipe.temps.map(t=>t*(4-fan)+centre*fan+4*heat);
      assert.deepEqual(r.temps.map(n=>4*n),q);
      assert.equal(r.mean*5,r.temps.reduce((a,b)=>a+b,0));
      const weights=q.map(n=>Math.max(0,10-Math.max(0,Math.abs(n-880)-8)));
      assert.deepEqual(r.rolls,weights);
      const thermal=weights.reduce((a,b)=>a+b,0);
      const duration= Math.max(0,Math.abs(open-start-targetWet)-1);
      const drying=Math.max(0,Math.abs((20-open)*(4+fan)-targetDry*4)-4);
      const rise=Math.max(0,25-duration*5-Math.max(0,start-2)*5);
      const crust=Math.max(0,25-drying);
      assert.equal(r.smiles,q.filter(n=>n>=872&&n<=888).length);
      assert.deepEqual([r.heat,r.rise,r.crust,r.total],[thermal,rise,crust,thermal+rise+crust]);
      assert.ok(Number.isInteger(r.total)&&r.total>=0&&r.total<=100);
      assert.equal(r.total===100,r.smiles===5&&start<=2&&duration===0&&drying===0);
      if(r.total===100)perfect++;
      trials++;
    }
  assert.equal(trials,5508);
  assert.equal(perfect,[11,34,3,3][i]);
  assert.equal(bakery.analyse(recipe).top,100);
});
test('Reject out-of-bounds, non-numeric or overlapping settings',()=>{
  for(const delta of [{shift:5},{speed:4},{speed:1.2},{vent:21},{steam:13},{shift:'0'},{steam:-1}]){
    const p={...bakery.initial(),...delta};
    assert.equal(bakery.valid(p),false);
    assert.throws(()=>bakery.evaluate(bakery.recipes[0],p),RangeError);
  }
  assert.equal(bakery.valid(null),false);
  assert.equal(bakery.valid({shift:4,speed:0,steam:16,vent:20}),true);
});
test('Different controls can earn a perfect first order',()=>{
  const a=bakery.recipes[0];
  const full=bakery.evaluate(a,{shift:-2,speed:2,steam:0,vent:12});
  assert.deepEqual(full.temps,[222,218,219,220,221]);
  assert.equal(full.total,100);
  const alt=bakery.evaluate(a,{shift:-2,speed:3,steam:1,vent:13});
  assert.equal(alt.total,100);assert.equal(alt.dry,12.25);
});

test('Check every clock plan with independent quarter units and the exact list of solutions',()=>{
  const answers=[
    [[3,2,19,12,1],[3,2,19,12,2]],
    [[2,-2,20,12,0],[3,-3,21,14,0],[3,-3,21,14,1],[3,-3,21,14,2],[3,-2,20,13,0],[3,-2,20,13,1],[3,-1,19,12,0]]
  ];
  for(const [j,order] of bakery.recipes.slice(4).entries()){
    const wins=[];let trials=0,best20=0;
    const mu=[219,222][j],wetTarget=[10,13][j];
    const temps=[[223,209,220,221,222],[226,218,222,225,219]][j];
    for(let v=0;v<=3;v++)for(let s=-4;s<=4;s++)for(let B=16;B<=24;B++)
      for(let L=4;L<=B;L++)for(let P=0;P<=L-4;P++){
        const r=bakery.evaluate(order,{speed:v,shift:s,B,steam:P,vent:L});
        const t=temps.map(x=>4*(x+s)-(x-mu)*v);
        const heat=t.reduce((acc,x)=>acc+Math.max(0,8-Math.max(0,Math.abs(x-880)-8)),0);
        const Q=(mu+s-200)*B,D4=(B-L)*(4+v);
        const bake=Math.max(0,20-Math.max(0,Math.abs(Q-400)-10));
        const rise=Math.max(0,20-5*(Math.max(0,Math.abs(L-P-wetTarget)-1)+Math.max(0,P-2)));
        const crust=Math.max(0,20-Math.max(0,Math.abs(D4-48)-4));
        assert.deepEqual(r.temps.map(x=>4*x),t);
        assert.deepEqual([r.heat,r.bake,r.rise,r.crust,r.Q,r.dry*4,r.wet,r.total],[heat,bake,rise,crust,Q,D4,L-P,heat+bake+rise+crust]);
        if(r.total===100)wins.push([v,s,B,L,P]);
        if(B===20)best20=Math.max(best20,r.total);
        trials++;
      }
    assert.equal(trials,50652);
    assert.deepEqual(wins,answers[j]);assert.equal(best20,j?100:98);
    assert.equal(bakery.analyse(order).perfect,wins.length);
    assert.equal(bakery.evaluate(order,bakery.initial()).B,20);
    assert.equal(bakery.settings({...bakery.initial(),B:19}).B,19);
  }
  for(const B of [15,25,null,19.5,'18'])assert.equal(bakery.valid({...bakery.initial(),B}),false);
  for(let i=0;i<5;i++){
    const T=218+i;
    assert.equal(bakery.dose(T,22-i),[396,399,400,399,396][i]);
    for(let B=16;B<=24;B++)assert.equal(Math.abs(bakery.dose(T,B)-400)<=10,B===22-i);
  }
});
