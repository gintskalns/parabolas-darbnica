// Play the completion boundaries through visible controls, using isolated browser profiles.
// See also bread-season.cjs (case 4) and bread-five.cjs (the final question).
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const url=require('node:url').pathToFileURL(require('node:path').resolve(__dirname,'../index.html')).href+'?analytics=off';
const key='klaips.parts.v1', errors=[];
const field=n=>'[data-start="'+n+'"]';
async function open(b,options={},setup){
  const p=await b.newPage({viewport:{width:1200,height:900},reducedMotion:'reduce',...options});
  p.setDefaultTimeout(5500);
  p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
  if(setup)await p.addInitScript(setup);
  await p.goto(url+'#speles');
  await p.waitForSelector('.maja');
  return p;
}
function controls(p){
  const hit=sel=>p.click(sel),act=k=>hit('[data-action="'+k+'"]');
  const start=n=>hit(field(n)),tab=i=>hit('[data-mood="'+i+'"]');
  const state=()=>p.evaluate(key=>JSON.parse(sessionStorage.getItem(key)),key);
  const done=async(i,value)=>{
    assert.equal((await state())?.[i]??false,value,'completion flag '+i);
    if(i>1)assert.equal(await p.locator('[data-mood="'+(i-2)+'"][data-done]').count(),Number(value));
  };
  const home=async()=>{await act('games');await p.waitForSelector('.maja')};
  const label=async(n,value)=>assert.equal(await p.innerText(field(n)),value);
  const reveal=async()=>{await act('reveal');await hit('#bread-accept');await p.waitForSelector('#bread-dialog',{state:'hidden'})};
  return {hit,act,start,tab,state,done,home,label,reveal};
}
async function announced(p,i){
  const names=['Lize','Mīklas dalītājs','Veltnis','Siets','Svari','Krāsns termometrs'];
  assert.equal(await p.locator('.jauns').count(),1);
  assert.ok((await p.innerText('.jauns>span:not([aria-hidden])')).startsWith('Jauns darbarīks: '+names[i]));
  assert.equal(await p.isVisible('#bread-tool-card'),false);
}
async function pack(b,blocked=false){
  const p=await open(b,{},blocked?()=>Object.defineProperty(window,'sessionStorage',{get(){throw new DOMException('Denied','SecurityError')}}):null);
  const {start,hit,act,reveal,home,label,done}=controls(p);
  await label(1,'Sākt');await start(1);await home();await label(1,'Turpināt');
  await p.reload();await label(1,'Sākt');await start(1);
  await reveal();await p.getByText('Risinājums apskatīts. Lai iedegtos gaisma, atrisini jaunu kārtu pats.').waitFor();
  if(!blocked)await done(0,false);
  await act('new');
  await hit('[data-piece="3"]');await hit('[data-cell="18"]');
  await hit('[data-piece="4"]');
  if(!blocked)await done(0,false);
  assert.equal(await p.locator('.jauns').count(),0);
  await hit('[data-cell="21"]');
  if(!blocked)await done(0,true);
  await announced(p,0);
  await act('new');await home();await label(1,'Spēlēt vēlreiz');
  await p.reload();await label(1,blocked?'Sākt':'Spēlēt vēlreiz');
  await p.close();
}
async function compare(b){
  const p=await open(b);
  const {start,hit,act,reveal,home,label,done}=controls(p);
  await label(2,'Sākt');await start(2);await home();await label(2,'Turpināt');await p.reload();
  await label(2,'Sākt');await start(2);
  const num=n=>hit('#klaips-lab [data-num="'+n+'"]');
  for(let i=0;i<6;i++)await num(i);
  for(const n of [224,216]){await num(n);await hit('[data-cmd=next]')}
  for(const n of [218,4,2])await num(n);
  await done(1,false);assert.equal(await p.locator('.jauns').count(),0);
  await hit('[data-cmd=B]');await done(1,true);await announced(p,1);
  await home();await label(2,'Spēlēt vēlreiz');await p.close();
}
async function graph(b){
  const p=await open(b);
  const {start,hit,act,reveal,done}=controls(p);
  await start(2);await reveal();await done(1,false);
  await p.getByText('Risinājums apskatīts. Lai iedegtos gaisma, atrisini jaunu kārtu pats.').waitFor();
  await act('new');await act('switchView');
  const [a,c,best]=await p.evaluate(()=>{const r=breadMath.compare(breadMath.maps[1],2);return [r.A.D,r.B.D,r.best]});
  await p.fill('[data-answer=A]',String(a));await p.fill('[data-answer=B]',String(c));
  await hit('[data-choice=best][value="'+best+'"]');
  await done(1,false);await act('check');await done(1,true);await p.close();
}
async function bake(b,perfect){
  const p=await open(b);
  const {start,tab,hit,done,home,label}=controls(p);
  const cmd=k=>hit('[data-bt="'+k+'"]');
  await label(3,'Sākt');await start(3);await tab(3);await home();await label(3,'Turpināt');
  await p.reload();await label(3,'Turpināt');await start(3);await p.waitForSelector('[data-bt=bake]');
  if(perfect){
    for(const k of ['shift','speed'])for(let i=0;i<2;i++)
      await hit('[data-adjust="'+k+'"][data-by="'+(k==='shift'?-1:1)+'"]');
    for(let i=0;i<4;i++)await p.press('[data-pin=vent]','ArrowLeft');
  }
  for(let i=1;i<=(perfect?1:3);i++){
    if(i>1)await cmd('next');
    await cmd('bake');await done(5,false);assert.equal(await p.locator('.jauns').count(),0);
    await cmd('finish');await done(5,perfect||i===3);
    if(perfect)assert.equal(await p.locator('.pg-bar .pg-full').count(),3);
    if(perfect||i===3){
      await announced(p,5);
      // The thermometer must not move the primary next action down the screen.
      assert.equal(await p.locator(perfect?'.bl-actions + .jauns':'.ov-result + .jauns').count(),1);
    }
    const text=await p.innerText('.bt-score');
    if(perfect)assert.match(text,/100 \/ 100.*Daļa pabeigta\. Vari cept vēl vai doties uz sākumu\./s);
    else assert.doesNotMatch(text,/100 \/ 100/);
  }
  await home();assert.match(await p.locator('.stavs').first().innerText(),/1 no 4 daļām/);
  await start(3);await p.waitForSelector('[data-mood="0"][aria-pressed=true]');await p.close();
}
async function data(b){
  const ctx=await b.newContext({reducedMotion:'reduce'}),p=await ctx.newPage();
  p.setDefaultTimeout(6000);p.on('pageerror',e=>errors.push(e.message));
  await p.goto(url+'#speles');
  const {act,hit,home,start,label,tab,state}=controls(p);
  const keys=['klaips.ovens.v1','bread.detective.session.v1','klaips.five.steps.v1','mathlab.klaips.tris.v1',key];
  await p.evaluate(keys=>keys.forEach(k=>sessionStorage.setItem(k,'{bad')),keys);
  await p.reload();await label(3,'Sākt');assert.equal(await p.locator('.gatavs').count(),0);
  await p.evaluate(key=>sessionStorage.setItem(key,JSON.stringify([1,1,1,1,1,1])),key);
  await p.reload();assert.equal(await p.locator('.gatavs').count(),0);
  // Start real rounds before testing deletion. Keep a non-game value to check isolation.
  await p.evaluate(()=>sessionStorage.setItem('test-other','keep'));
  await start(3);await tab(2);await tab(3);await home();
  await p.evaluate(key=>sessionStorage.setItem(key,JSON.stringify(Array(6).fill(true))),key);
  await p.reload();await label(3,'Spēlēt vēlreiz');
  assert.equal(await p.locator('.galvena').count(),0);await p.waitForSelector('.vakara');
  const peer=await ctx.newPage();peer.setDefaultTimeout(6000);await peer.goto(url+'#speles');
  assert.equal(await peer.locator('.gatavs').count(),0);await controls(peer).label(3,'Sākt');
  await act('restartGame');await hit('#bread-cancel');await p.waitForFunction(()=>!history.state.bread.modal);
  await label(3,'Spēlēt vēlreiz');assert.ok((await state()).every(Boolean));
  await act('restartGame');await hit('#bread-accept');await p.waitForFunction(()=>!history.state.bread.modal);
  await label(3,'Sākt');assert.equal(await p.evaluate(()=>sessionStorage.getItem('test-other')),'keep');
  const empty=page=>page.evaluate(keys=>keys.every(k=>sessionStorage.getItem(k)===null),keys);
  assert.ok(await empty(p));await p.reload();await label(3,'Sākt');
  for(const page of [p,peer]){
    await page.evaluate(key=>sessionStorage.setItem(key,JSON.stringify(Array(6).fill(true))),key);
    await page.reload();await controls(page).start(3);await controls(page).home();
  }
  await act('back');await p.waitForSelector('#open-games');
  p.once('dialog',d=>d.accept());await hit('#clear-work');
  await p.waitForFunction(()=>document.querySelector('#clear-work-status').textContent==='Mācību dati dzēsti.');
  assert.ok(await empty(p));await peer.waitForFunction(keys=>keys.every(k=>sessionStorage.getItem(k)===null),keys);
  await ctx.close();
}
async function migration(b){
  const p=await open(b);const {start,label,home,tab,state}=controls(p);
  // Existing sessions have no bakery flags or last-part marker.
  await start(3);await tab(2);await tab(3);await home();
  await p.evaluate(key=>{
    sessionStorage.removeItem(key);
    const set=(k,o)=>sessionStorage.setItem(k,JSON.stringify(o));
    const read=k=>JSON.parse(sessionStorage.getItem(k));
    set('bread.detective.session.v1',{version:2,num:4,stage:'archive',finished:15});
    set('klaips.five.steps.v1',{index:0,step:'compare',answered:true,cut:[0,1],selected:0,best:2});
    const o=read('klaips.ovens.v1');o.oven.best=[3,1,2];set('klaips.ovens.v1',o);
    const t=read('mathlab.klaips.tris.v1');t.records[0]={best:100,done:false};set('mathlab.klaips.tris.v1',t);
  },key);
  await p.reload();await label(3,'Spēlēt vēlreiz');await label(1,'Sākt');await label(2,'Sākt');
  assert.deepEqual(await state(),[false,false,true,true,true,true]);
  await start(3);assert.equal(await p.locator('[data-mood][data-done]').count(),4);await p.close();
}
async function ovens(b,skip,upgrade=false){
  const p=await open(b);const {start,hit,act,tab,done,reveal}=controls(p);
  await start(3);await tab(2);
  const read=()=>p.evaluate(()=>JSON.parse(sessionStorage.getItem('klaips.ovens.v1')).oven);
  const num=n=>hit('#klaips-lab [data-num="'+n+'"]');
  async function solve(wrong,final){
    await hit('[data-series=B]');
    for(let i=0;i<10;i++){
      if(i)await act('nextTin');
      const values=(await p.locator('.turn-sources button').allTextContents()).map(Number);
      assert.equal(values.length,6);
      if(await p.isVisible('[data-cmd=rest]'))await hit('[data-cmd=rest]');
      else for(let j=0;j<6;j++)await num(j);
      await num(values.reduce((a,x)=>a+x)/6);
      if(!await p.locator('[data-action=nextTin]').count())break;
    }
    await hit('#klaips-lab [data-action=turnView]');
    const index=(await read()).card;
    const answer=await p.evaluate(i=>{
      const r=breadMath.compare(breadMath.maps[i],3);
      return [r.A.D,r.B.D,r.best,r.plan];
    },index);
    const [a,c,best,plan]=answer;
    for(const n of wrong?[99,a,c]:[a,c]){
      await p.fill('#turn-distance',String(n));await act('judge');
    }
    await hit('[data-action=judge][value='+best+']');
    await done(4,final==='again');
    assert.equal(await p.locator('.jauns').count(),0);
    await hit('[data-action=judge][value='+plan+']');
    await done(4,!!final);
    if(final===true)await announced(p,4);
  }
  await solve(false,false);await act('nextOven');
  const second=await read();
  if(skip){
    await reveal();await hit('.pg-bar');
    assert.match(await p.innerText('#pg-panel ol li:nth-child(2)'),/Atkārto, lai iegūtu zvaigzni/);
    await hit('#pg-panel button');await p.waitForSelector('#pg-panel',{state:'hidden'});
  }
  else if(upgrade)await solve(false,false);
  else{
    const hint='[data-detail=hint]>summary';
    await hit(hint);await hit(hint);await solve(false,false);
  }
  await act('nextOven');
  if(upgrade){
    const hint='[data-detail=hint]>summary';
    await hit(hint);await hit(hint);
    await solve(false,true);
    const status=()=>p.evaluate(()=>JSON.parse(sessionStorage.getItem('klaips.tools.v1')).Svari);
    assert.equal(await status(),'ar palīdzību');
    await act('improve');await solve(true,'again');
    assert.equal(await status(),'patstāvīgi');
    assert.equal(await p.locator('.jauns').count(),0);
    await p.close();return;
  }
  await solve(true,!skip);
  assert.deepEqual((await read()).best,[3,skip?0:1,2]);
  if(skip){
    await p.getByRole('button',{name:'Atkārtot 2. krāsni',exact:true}).click();
    const again=await read();assert.equal(again.slot,1);assert.notEqual(again.card,second.card);
    assert.deepEqual(again.best,[3,0,2]);await solve(false,true);
    assert.deepEqual((await read()).best,[3,3,2]);
  }
  await p.reload();await done(4,true);await p.close();
}
const cases={pack,blocked:b=>pack(b,true),compare,graph,perfect:b=>bake(b,true),three:b=>bake(b,false),data,migration,stars:b=>ovens(b,false),missing:b=>ovens(b,true),upgrade:b=>ovens(b,false,true)};
(async()=>{
  const b=await chromium.launch();
  try{
    for(const [name,test] of Object.entries(cases)){
      if(process.argv[2]&&!process.argv.slice(2).includes(name))continue;
      try{await test(b);console.log('PASS',name)}
      catch(e){process.exitCode=1;console.error('FAIL',name,e)}
    }
    assert.deepEqual(errors,[]);
  }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
