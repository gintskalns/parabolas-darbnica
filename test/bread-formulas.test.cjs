// Independent arithmetic plus rendered SVG checks. Run with node --test test/bread-formulas.test.cjs.
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const source=['batches','formulas','lab'].map(name=>fs.readFileSync('src/games/bread-'+name+'.js','utf8')).join('\n');
const [model,plan,lab]=vm.runInNewContext(source+'\n;[breadBatches,breadFormulas,breadLab]');
const delta=a=>Math.max(...a)-Math.min(...a);
const decimals=x=>String(x).replace('.',',').replace('-','−');
const range=n=>Array.from({length:n},(_,i)=>i);

// Render the actual worksheet with a tiny inert host. An explanation must be
// present in the visible paper, even if the pupil never opens a hint.
test('Every formula symbol has a visible definition in both solving modes',()=>{
  const keys=[['ΔT','v'],['T','T₀','vidējā','s','v'],['D','L','v'],['M','L','P']];
  const timed=[keys[0],['Tvid','s','v'],['Q','B','Tvid'],['D','B','L','v'],keys[3]];
  const single=[['L','Tvid','D','v'],['L','Tvid','D','v','s','B','P'],['Q','Tvid','D','M','L','P','v','B']];
  const names=['Pipars','Poga','Magone','Ūsa','Rūdis'];
  for(const order of model.recipes){
    for(const mode of order.timed?[0,1]:[0]){
      const table=mode?single:order.timed?timed:keys;
      for(const [step,symbols] of table.entries()){
        const draft=plan.newDraft();
        Object.assign(draft,{step,plan:{speed:2,shift:-2,vent:12,steam:0}});
        draft.clock={mode,plans:[0,1].map(()=>({step,entries:{speed:'2',s:'0',B:'20',L:'12',P:'0'},parts:[]}))};
        const host={querySelector:()=>({dataset:{},focus(){},scrollIntoView(){}}),querySelectorAll:()=>[]};
        plan.create(host,{order,names,pic:()=>'',draft,badge:()=>assert.fail('legend counted as help')})();
        const paper=host.innerHTML.split('<details')[0];
        assert.match(paper,/Ko nozīmē burti\?/);
        const defs=new Map([...paper.matchAll(/<dt>([^<]+)<\/dt><dd>(.+?)<\/dd>/g)].map(m=>[m[1],m[2]]));
        const formula=paper.match(/(?:class="bh-rule">|class="bp-math"><strong>)([^<]+)/)[1];
        const shown=formula.match(/(?<!\p{L})(?:ΔT|T₀|Tvid|vidējā|[TsvDLMPBQ])(?!\p{L})/gu)||[];
        for(const letter of new Set([...symbols,...shown])){
          assert.ok(defs.get(letter)?.trim(),order.name+' '+formula+' lacks '+letter);
          if('vsLMP'.includes(letter))assert.ok(defs.get(letter).includes('<b>'+letter.toLowerCase()+'</b>'));
        }
        if(!mode&&step===1&&order===model.recipes[0])assert.match(paper,/Pipars: 222 \+ \(226 − 222\) × 0,5 \+ s = 224 \+ s/);
        assert.equal((paper.match(/type="range"/g)||[]).length,mode||order.timed&&step===2?0:1);
      }
    }
  }
});
function reference(order,{speed,shift,steam,vent}){
  // Mix the original and average temperature with integer weights out of 4.
  const sum=order.temps.reduce((a,b)=>a+b);
  const temps=order.temps.map(t=>((4-speed)*t*5+speed*sum)/20+shift);
  const M=vent-steam,D=(80-4*vent+speed*20-speed*vent)/4;
  const meets=temps.every(t=>218<=t&&t<=222)&&steam<=2&&Math.abs(order.wet-M)<=1&&Math.abs(order.dry-D)<=1;
  return {temps,M,D,meets};
}
test('Formula path accepts all and only the 51 perfect plans out of 22,032 settings',()=>{
  let count=0,perfect=0;
  for(const order of model.recipes.filter(o=>!o.timed)){
    for(let shift=-4;shift<=4;shift++)for(let speed=0;speed<4;speed++)
      for(let steam=0;steam<=16;steam++)for(let vent=steam+4;vent<=20;vent++){
        const p={shift,speed,steam,vent},a=reference(order,p);
        const ok=[decimals(delta(a.temps)),'',vent,a.M].every((v,k)=>plan.check(order,p,k,v).ok);
        assert.equal(ok,a.meets);
        assert.equal(ok,model.evaluate(order,p).total===100);
        const r=model.evaluate(order,p);
        for(let i=0;i<5;i++){
          for(let k=0;k<2;k++){
            const result=lab.pointEquation(order,p,r,i,k);
            const match=result.match(/^T = (\d+) ([+−]) (\d+) × \(1 − ([\d,]+)\) ([+−]) (\d+) = ([\d,]+) °C$/);
            assert.ok(match,result);
            const [,mu,ds,d,wind,ss,s,val]=match;
            const y=Number(mu)+(ds==='+'?1:-1)*d*(1-Number(wind.replace(',','.')))+(ss==='+'?1:-1)*s;
            assert.equal(y,a.temps[i]);
            assert.equal(val,decimals(y));
          }
        }
        assert.equal(lab.pointEquation(order,p,r,0,2),'M = '+vent+' − '+steam+' = '+a.M+' min');
        assert.equal(lab.pointEquation(order,p,r,0,3),'D = (20 − '+vent+') × (1 + '+decimals(speed/4)+') = '+decimals(a.D));
        perfect+=Number(ok);count++;
      }
  }
  assert.deepEqual({count,perfect},{count:22032,perfect:51});
});
test('Reject empty guesses, detect impossible steam timing, distinguish a correct calculation from a useful setting',()=>{
  const [a,b]=model.recipes;
  for(const bad of ['',null,'    ','1/2','1e1','3,5.6','Infinity','2 min'])assert.equal(plan.read(bad),null);
  for(const n of ['3.75','3,75'])assert.equal(plan.read(n),3.75);
  const p={speed:0,shift:1,steam:0,vent:11};
  assert.match(plan.check(a,p,0,'8').text,/Pareizi aprēķināji/);
  assert.match(plan.check(b,p,2,11).text,/tvaika|ilgums/);
  assert.ok(!plan.check(a,p,0,'').ok);
  assert.ok(!plan.check(a,p,2,12.5).ok);
  assert.ok(!plan.check(a,p,3,9).ok);
  assert.match(lab.steamHint(a,{...p,vent:16},{wet:16}),/agrāk/);
  assert.match(lab.steamHint(a,{...p,vent:9},{wet:9}),/vēlāk/);
  assert.match(lab.steamHint(a,{...p,vent:14,steam:3},{wet:11}),/par vēlu/);
});
test('Reward exact arithmetic separately and offer a feasible change without mutating the plan',()=>{
  let fans=0,timings=0;
  for(const order of model.recipes.filter(o=>!o.timed)){
    const working=model.analyse(order).fans;
    for(const speed of range(4)){
      const p={...model.initial(),speed};
      const gap=delta(reference(order,p).temps);
      const old={...p},result=plan.check(order,p,0,decimals(gap));
      assert.equal(result.correct,true);
      assert.equal(result.ok,gap<=4);
      assert.deepEqual(p,old);
      assert.equal(plan.check(order,p,0,gap+1).correct,false);
      if(!result.ok){
        assert.equal(result.change.value*25,Math.min(...working));
        assert.ok(result.change.value>speed);
        const better={...p,speed:result.change.value};
        assert.ok(plan.check(order,better,0,delta(reference(order,better).temps)).ok);
        fans++;
      }else assert.equal(result.change,undefined);
      if(!result.ok)continue;
      for(let shift=-4;shift<=4;shift++)for(let vent=4;vent<=20;vent++){
        const point={...p,shift,vent};
        if(!plan.check(order,point,1,'').ok||!plan.check(order,point,2,vent).ok)continue;
        for(const steam of [0,1,2]){
          const raw={...point,steam},time=vent-steam;
          const checked=plan.check(order,raw,3,time);
          assert.equal(checked.correct,true);
          assert.equal(checked.ok,reference(order,raw).meets);
          assert.equal(plan.check(order,raw,3,time+1).correct,false);
          assert.equal(raw.steam,steam);
          if(!checked.ok){
            const better={...raw,steam:checked.change.value};
            assert.ok(reference(order,better).meets);
            assert.ok(plan.check(order,better,3,vent-better.steam).ok);
            timings++;
          }
        }
      }
    }
  }
  assert.equal(fans,8);
  assert.ok(timings>0);
});
// Derive the vertical scale from the printed grid labels, independent of graph().
test('All chart families: plotted points, selected marks, ticks, target band, late starts and one-point domains',t=>{
  let charts=0,points=0,single=0;
  const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' vs '+b);
  for(const order of model.recipes){
    for(const k of range(4)){
      const key=['speed','shift','steam','vent'][k];
      const fixed=[range(9).map(i=>({shift:i-4})),range(4).map(speed=>({speed})),range(17).map(i=>({vent:4+i})),
        range(17).flatMap(steam=>range(4).map(speed=>({steam,speed})))][k];
      for(const baseline of fixed){
        const p={...model.initial(),...baseline};
        const lo=[0,-4,0,p.steam+4][k],hi=[3,4,p.vent-4,20][k];
        const max=k<2?222:(k===2?order.wet:order.dry)+1;
        const min=k<2?218:max-2;
        for(let x=lo;x<=hi;x++){
          p[key]=x;
          const i=(x-lo)%5,width=x%2?247:475;
          const {html,left,end}=lab.graph(order,p,k,i,width);
          assert.doesNotMatch(html,/NaN|undefined|Infinity/);
          const ticks=[...html.matchAll(/text-anchor="end" y="([\d.]+)">(\d+)<\/text>/g)].map(m=>[+m[1]-4,+m[2]]);
          const [[y0,n0],[y1,n1]]=ticks;
          const value=y=>n0+(y-y0)*(n1-n0)/(y1-y0);
          for(const [y,n] of ticks)near(value(y),n);
          const band=html.match(/<rect x="[\d.]+" y="([\d.]+)" width="[\d.]+" height="([\d.]+)" fill="#bbebcf"/);
          near(value(+band[1]),max);near(value(+band[1]+Number(band[2])),min);
          const cx=v=>lo===hi?(left+end)/2:left+(end-left)*(v-lo)/(hi-lo);
          const positions=[...html.matchAll(/<text x="([\d.]+)" y="[\d.]+" text-anchor="middle">([^<]+)<\/text>/g)];
          assert.ok(positions.length>0);
          for(const [,px,name] of positions){
            const tick=Number(name.replace(' %','').replace('−','-'))/(k===0?25:1);
            near(cx(tick),+px);
          }
          const dots=[...html.matchAll(/<circle data-series="(\d+)" ([^>]*)cx="([\d.]+)" cy="([\d.]+)" r="([\d.]+)"/g)];
          assert.equal(dots.length,(hi-lo+1)*(k<2?5:1));
          const indices=new Map();
          for(const [,j,style,px,py,radius] of dots){
            const u=indices.get(j)??lo;indices.set(j,u+1);
            const ref=reference(order,{...p,[key]:u});
            near(+px,cx(u));near(value(+py),k<2?ref.temps[j]:k===2?ref.M:ref.D);
            assert.equal(+radius===5.7,x===u&&+j===(k<2?i:0));
            assert.equal(style.includes('#aa4509'),k===2&&u>2);
            points++;
          }
          if(hi===lo)single++;
          charts++;
        }
      }
    }
  }
  t.diagnostic(JSON.stringify({charts,points,single}));
  assert.equal(single,30);
});
