// Play the first level and the mental challenge, then reopen the same browser profile.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
const url=require('node:url').pathToFileURL(path.resolve(__dirname,'../index.html')).href+'?analytics=off#speles';
const key='klaips.graudi.v2',errors=[];
const read=(p,area='sessionStorage')=>p.evaluate(([area,key])=>JSON.parse(window[area].getItem(key)),[area,key]);
async function open(ctx){
  const p=await ctx.newPage();
  p.setDefaultTimeout(6000);
  p.on('pageerror',e=>errors.push(e.message));
  await p.goto(url);
  await p.waitForSelector('.maja');
  return p;
}
async function layout(p,scope){
  const bad=await p.evaluate(q=>{
    const issues=[];
    if(document.documentElement.scrollWidth>innerWidth)issues.push('horizontal overflow');
    for(const b of document.querySelectorAll(q+' button')){
      if(!b.getClientRects().length)continue;
      const r=b.getBoundingClientRect();
      if(r.width<43.99||r.height<43.99)issues.push([b.innerText,r.width,r.height]);
    }
    return issues;
  },scope);
  assert.deepEqual(bad,[]);
}
async function card(p,place,height){
  const el=p.locator(place+' .gr-card');
  assert.equal(await el.locator('.gr-ears i').count(),5);
  assert.equal(await el.locator('.gr-seeds i').count(),3);
  assert.ok(await el.locator('.gr-ears i').evaluateAll((a,h)=>a.every(e=>
    e.offsetHeight>=h&&getComputedStyle(e).backgroundImage.includes('image/webp')),height));
  assert.ok(await el.locator('.gr-seeds i').evaluateAll(a=>a.every(e=>e.offsetWidth>=26&&e.offsetHeight>=40)));
  await layout(p,place);
}
async function pack(press){
  const piece=i=>press('[data-piece="'+i+'"]');
  for(const i of [2,3]){await piece(i);await press('[data-action=table]')}
  for(const i of [2,3,4]){
    await piece(i);await press('[data-action=turn]');
    await press('#bread-tray [data-cell="'+(12+2*(i-2))+'"]');
  }
}
// Measure before any screenshot, focus or interaction can scroll the result.
async function visible(p,label,selectors){
  const {width,height}=p.viewportSize();
  await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
  for(const q of selectors){
    const r=await p.locator(q).boundingBox();
    assert.ok(r&&r.width>0&&r.height>0&&r.x>=-1&&r.x+r.width<=width+1&&r.y>=-1&&r.y+r.height<=height+1,
      JSON.stringify([label,q,width,height,r]));
  }
}
async function orders(p,press,shot){
  await press('[data-start="3"]');await press('[data-mood="3"]');
  // Perfect settings in menu order. Use the same sliders and pins as the player.
  const plans=[[-3,3,13,0,20],[0,2,14,0,20],[2,3,10,0,20],[-2,3,12,0,20],[2,3,12,1,19],[-3,3,14,0,21]];
  async function move(q,from,to){
    for(let j=0;j<Math.abs(to-from);j++)await p.press(q,to<from?'ArrowLeft':'ArrowRight');
  }
  for(const [i,[shift,speed,vent,steam,B]] of plans.entries()){
    for(const [name,value] of Object.entries({shift,speed,B})){
      const q='#bt-'+name;
      if(await p.isVisible(q))await move(q,Number(await p.inputValue(q)),value);
    }
    await move('[data-pin=vent]',16,vent);await move('[data-pin=steam]',0,steam);
    await press('[data-bt=bake]');await press('[data-bt=finish]');
    assert.match(await p.innerText('.bt-score h3'),/100 \/ 100/);
    await visible(p,'order '+(i+1),['.pg-now','.gr-win','.bf-primary[data-primary]']);
    assert.ok((await read(p)).jobs.includes('order'+i));
    if(i===0||i===5)await shot('order'+(i+1),null,false);
    if(i<5)await press('[data-bt=other]');
  }
}
async function run(b,width,height,colorScheme,tray){
  const touch=width<500;
  const ctx=await b.newContext({viewport:{width,height},colorScheme,hasTouch:touch,isMobile:touch,offline:true,reducedMotion:'reduce'});
  let p=await open(ctx);
  const press=q=>touch?p.tap(q):p.click(q);
  const shot=async(name,q,fullPage=true)=>{
    if(!process.env.GRAIN_SHOTS)return;
    const file=path.join(process.env.GRAIN_SHOTS,width+'-'+colorScheme+'-'+name+'.png');
    if(q)await p.locator(q).screenshot({path:file});
    else await p.screenshot({path:file,fullPage});
  };
  await card(p,'.sakums',88);
  assert.equal(await p.locator('.galvena').count(),1);
  assert.equal(await read(p,'localStorage'),null);
  await press('[data-start="1"]');
  // Minimum board size measured on the pre-grain build at each viewport.
  const box=await p.locator('#bread-tray').boundingBox();
  assert.ok(Math.round(box.width)>=tray[0]&&Math.round(box.height)>=tray[1]);
  await pack(press);
  assert.equal(await p.innerText('.gr-win'),'+1 zelta grauds. Līdz vārpai vēl 2.');
  assert.deepEqual(await read(p),{jobs:['pack'],mental:0});
  await layout(p,'#bread-game');
  await visible(p,'pack',['.pg-now','.gr-win','[data-start="2"]']);
  await shot('result',null,false);
  await press('.pg-bar');
  assert.deepEqual(await p.locator('#pg-panel .gr-count').allTextContents(),
    [1,1,4,3,3,6].map((n,i)=>'Graudi · '+(i===0?1:0)+' no '+n));
  await layout(p,'#pg-panel');
  await p.locator('#pg-panel li').last().scrollIntoViewIfNeeded();
  await shot('progress','#pg-panel');
  await press('#pg-panel button');await p.waitForSelector('#pg-panel',{state:'hidden'});
  await press('.bd-toggle');await press('.mc-more');
  const size=await p.locator('#bd-panel').evaluate(el=>el.scrollHeight);
  console.log('Calculator height',width,colorScheme,size);
  if(touch)assert.ok(size<=(width===320?792:793));
  else await visible(p,'calculator',['[data-bd=fold]']);
  assert.equal(await p.isVisible('#bd-panel .gr-card'),false);
  assert.match(await p.innerText('.bd-medal'),/Graudi · 1\/3/);
  await shot('calculator',null,false);
  await press('#bd-mental');
  assert.equal(await p.isVisible('#bd-panel .gr-card'),true);
  const capped=width===390;
  for(let i=0;i<(capped?10:2);i++){
    if(i)await press('#bd-next');
    const [a,b]=(await p.innerText('#bd-problem')).match(/\d+/g).map(Number);
    await p.fill('#bd-guess',String([b-a,a+b,(a+b)/2,b/a,a*b][i%5]));
    await press('#bd-judge');
    assert.equal((await read(p)).mental,Math.min(9,i+1));
    if(i>=8)assert.equal(await p.innerText('#bd-feedback'),'Galvā nopelnīti visi 9 graudi. Pārējie gaida spēles darbos.');
  }
  await card(p,'#bd-panel',56);
  await p.locator('#bd-panel .gr-card').scrollIntoViewIfNeeded();
  await shot('mental','#bd-panel .gr-card');
  assert.equal(await read(p,'localStorage'),null);
  await press('#bd-exit');await press('.bd-toggle');await press('[data-action=games]');
  await card(p,'.sakums',88);
  assert.match(await p.innerText('.gr-card'),/Vārpas pazudīs, kad aizvērsi lapu\./);
  await shot('home');
  await press('[data-grain-save]');
  assert.equal(await p.isChecked('#tool-save'),true);
  const saved=await read(p);
  assert.deepEqual(await read(p,'localStorage'),saved);
  await p.close();
  const next=await open(ctx);
  assert.deepEqual(await read(next),saved);
  assert.equal(await next.locator('.gr-save').count(),0);
  if(width===390){
    const peer=await open(ctx);
    await peer.evaluate(k=>localStorage.setItem(k,JSON.stringify({jobs:['case2'],mental:2})),key);
    await next.waitForFunction(k=>JSON.parse(sessionStorage.getItem(k)).jobs.includes('case2'),key);
    assert.deepEqual(await read(next,'localStorage'),{jobs:['case2','pack'],mental:9});
    await peer.close();
  }
  await next.uncheck('#tool-save');
  assert.equal(await read(next,'localStorage'),null);
  await next.check('#tool-save');
  await next.click('[data-action=restartGame]');
  assert.match(await next.innerText('#bread-dialog'),/graudi un vārpas/);
  await next.click('#bread-accept');
  await next.waitForSelector('#bread-dialog',{state:'hidden'});
  for(const area of ['sessionStorage','localStorage'])assert.equal(await read(next,area),null);
  assert.equal(await next.locator('.gr-ears .gr-empty').count(),5);
  p=next;
  await orders(p,press,shot);
  await ctx.close();
  console.log('PASS',width,colorScheme,'board, win, calculator, progress, mental, six orders, opt-in and reset');
}
async function resetTabs(b){
  const ctx=await b.newContext({offline:true,reducedMotion:'reduce'});
  const a=await open(ctx);
  await a.click('[data-start="1"]');await pack(q=>a.click(q));
  await a.click('[data-action=games]');await a.check('#tool-save');
  const peer=await open(ctx);
  const previous={jobs:['pack'],mental:0};
  assert.deepEqual(await read(peer),previous);
  await a.click('[data-action=restartGame]');await a.click('#bread-accept');
  await a.waitForSelector('#bread-dialog',{state:'hidden'});
  assert.equal(await read(a,'localStorage'),null);
  await a.check('#tool-save');
  await peer.reload();await peer.waitForSelector('.maja');
  assert.deepEqual((await read(a,'localStorage'))?.jobs,[],'old tab restored a job after reset');
  await a.click('[data-start="1"]');await a.click('.bd-toggle');await a.click('.mc-more');await a.click('#bd-mental');
  const [x,y]=(await a.innerText('#bd-problem')).match(/\d+/g).map(Number);
  await a.fill('#bd-guess',String(y-x));await a.click('#bd-judge');
  await peer.reload();await peer.waitForSelector('.maja');
  const fresh=await open(ctx);
  const current={jobs:[],mental:1};
  assert.deepEqual(await read(peer),previous);
  const start=await a.evaluate(()=>Number(sessionStorage.getItem('klaips.graudi.start')));
  assert.ok(Number.isSafeInteger(start)&&start>0);
  for(const p of [a,fresh]){
    assert.deepEqual(await read(p),current);
    assert.deepEqual(await read(p,'localStorage'),{...current,start});
    assert.equal(await p.evaluate(()=>Number(sessionStorage.getItem('klaips.graudi.start'))),start);
  }
  await ctx.close();
  console.log('PASS reset, stale tab reload before and after earning, fresh third tab');
}
async function history(b){
  const ctx=await b.newContext({offline:true,reducedMotion:'reduce'});
  const p=await open(ctx);
  await p.click('[data-start="3"]');
  for(const i of [2,3])await p.click('[data-mood="'+i+'"]');
  await p.click('[data-action=games]');
  // Simulate an existing profile using the game's own valid drafts.
  await p.evaluate(()=>{
    const change=(name,fn)=>{
      const v=JSON.parse(sessionStorage.getItem(name));fn(v);sessionStorage.setItem(name,JSON.stringify(v));
    };
    sessionStorage.setItem('klaips.tools.v1',JSON.stringify({Lize:'patstāvīgi','Mīklas dalītājs':'patstāvīgi'}));
    change('bread.detective.session.v1',s=>{
      s.work=Object.fromEntries(['case0','case1','case2','case3','case4','half0','half1','wind0','lever0'].map(id=>[id,'gold']));
    });
    change('klaips.ovens.v1',g=>{g.oven.best=[3,3,3]});
    change('mathlab.klaips.tris.v1',g=>{g.records=g.records.map(()=>({best:100,done:true}))});
  });
  for(let i=0;i<2;i++){
    await p.reload();await p.waitForSelector('.maja');
    assert.equal((await read(p)).jobs.length,18);
    assert.match(await p.innerText('.gr-card'),/Visas piecas vārpas savāktas!\s*Krājumā vēl 1 vārpa/);
    assert.equal(await p.locator('.gr-win').count(),0);
  }
  if(process.env.GRAIN_SHOTS)await p.locator('.gr-card').screenshot({path:path.join(process.env.GRAIN_SHOTS,'all-18.png')});
  await ctx.close();
  console.log('PASS previous results, reserve and reload');
}
(async()=>{
  const b=await chromium.launch();
  try{
    for(const theme of ['light','dark']){
      for(const [w,h,board] of [[320,568,[230,193]],[390,664,[281,236]],[1366,768,[370,310]]])await run(b,w,h,theme,board);
    }
    await history(b);
    await resetTabs(b);
    assert.deepEqual(errors,[]);
  }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
