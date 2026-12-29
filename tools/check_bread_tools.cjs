// Run with Node and Playwright. Each scenario gets a clean browser context.
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const url=require('node:url').pathToFileURL(require('node:path').resolve(__dirname,'../index.html')).href+'?analytics=off#speles';
const key='klaips.tools.v1', flags='klaips.parts.v1', card='#bread-tool-card', errors=[];
const names=['Lize','Mīklas dalītājs','Veltnis','Siets','Svari','Krāsns termometrs','Putotājs','Abrkasis','Recepšu grāmata'];
const read=(p,area='sessionStorage')=>p.evaluate(([area,key])=>JSON.parse(window[area].getItem(key)),[area,key]);
const local=p=>read(p,'localStorage');
const start=(p,n)=>p.tap('[data-start="'+n+'"]');
const act=(p,k)=>p.tap('[data-action="'+k+'"]');
const home=async p=>{await act(p,'games');await p.waitForSelector('.maja')};
const tapTool=(p,n)=>p.tap('[data-tool="'+n+'"]:visible');
const waitCard=(p,open=true)=>p.waitForSelector(card,{state:open?'visible':'hidden'});
async function page(ctx,setup){
  const p=await ctx.newPage();
  p.setDefaultTimeout(6000);
  p.on('pageerror',e=>errors.push(e.message));
  if(setup)await p.addInitScript(setup);
  await p.goto(url);await p.waitForSelector('.maja');
  return p;
}
async function hint(p){
  const q='[data-detail=hint]>summary';
  await p.tap(q);await p.waitForFunction(()=>document.querySelector('#bread-status').textContent.includes('Izmantots mājiens'));
  await p.tap(q);
}
async function pack(p,help=false){
  await start(p,1);
  if(help)await hint(p);
  const piece=i=>p.tap('[data-piece="'+i+'"]');
  for(const i of [2,3]){await piece(i);await act(p,'table')}
  for(const i of [2,3,4]){
    await piece(i);await act(p,'turn');
    await p.tap('[data-cell="'+(12+2*(i-2))+'"]');
  }
  await p.waitForSelector('[data-start="2"]');
}
async function compare(p,round,help=false,resume=false){
  if(round===0){await start(p,2);await act(p,'switchView')}
  else if(!resume)await act(p,'new');
  if(await p.isVisible('#klaips-lab'))await act(p,'switchView');
  if(help)await hint(p);
  const [a,b,best]=await p.evaluate(i=>{
    const r=breadMath.compare(breadMath.maps[i],2);return [r.A.D,r.B.D,r.best];
  },round);
  await p.fill('[data-answer=A]',String(a));await p.fill('[data-answer=B]',String(b));
  await p.tap('[data-choice=best][value="'+best+'"]');await act(p,'check');
  await p.waitForSelector('[data-start="3"]');
}
async function historyCheck(p,source){
  await p.locator(source).scrollIntoViewIfNeeded();
  const depth=await p.evaluate(()=>history.state.bread.depth),y=await p.evaluate(()=>scrollY);
  await p.press(source,'Enter');await waitCard(p);
  await p.keyboard.press('ArrowRight');await p.tap('[data-k="1"]');
  assert.equal(await p.evaluate(()=>history.state.bread.depth),depth+1);
  const last=await p.innerText('#tool-heading');
  await p.goBack();await waitCard(p,false);await p.waitForTimeout(80);
  assert.equal(await p.evaluate(()=>scrollY),y);
  assert.ok(await p.locator(source).evaluate(e=>e===document.activeElement));
  await p.goForward();await waitCard(p);assert.equal(await p.innerText('#tool-heading'),last);
  await p.keyboard.press('Escape');await waitCard(p,false);
  assert.ok(await p.locator(source).evaluate(e=>e===document.activeElement));
}
async function awards(ctx){
  const p=await page(ctx);
  await historyCheck(p,'.delis [data-tool="0"]');
  await pack(p,true);
  assert.equal((await read(p)).Lize,'ar palīdzību');
  const result=await p.locator('[data-start="2"]').boundingBox();
  assert.ok(result.y>=0&&result.y+result.height<=664);
  await historyCheck(p,'.jauns button');
  await p.tap('.jauns button');assert.match(await p.innerText(card),/Atrisini šo daļu vēlreiz bez mājiena/);
  await p.tap('.aizvert');await waitCard(p,false);
  await home(p);await start(p,1);
  for(const i of [3,4]){
    await p.tap('[data-piece="'+i+'"]');await p.tap('#bread-tray [data-cell="'+(18+3*(i-3))+'"]');
  }
  assert.equal((await read(p)).Lize,'patstāvīgi');
  assert.equal(await p.locator('.jauns').count(),0);
  await home(p);
  await tapTool(p,0);assert.match(await p.innerText('.loma'),/patstāvīgi/);
  if(process.env.BREAD_CAPTURES)await p.screenshot({path:process.env.BREAD_CAPTURES+'/02-kartite.png'});
  await p.tap('.aizvert');await waitCard(p,false);
  for(const n of [0,1,2]){
    await compare(p,n,n!==1);
    assert.equal((await read(p))[names[1]],n?'patstāvīgi':'ar palīdzību');
    assert.equal(await p.locator('.jauns').count(),Number(n===0));
  }
  assert.equal(await local(p),null);
  const saved=await read(p);await p.reload();assert.deepEqual(await read(p),saved);
}
async function storage(ctx){
  const a=await page(ctx);
  const choice='#tool-save';
  const progress=(p,area='sessionStorage')=>p.evaluate(k=>JSON.parse(window[k].getItem('klaips.progress.v1')),area);
  assert.match(await a.innerText('body'),/Saglabāt darbarīkus, vārpas un progresu šajā ierīcē/);
  assert.equal(await a.isChecked(choice),false);
  await pack(a);await home(a);assert.equal(await local(a),null);
  assert.deepEqual(await progress(a),[5,0,0,0,0,0]);
  assert.equal(await progress(a,'localStorage'),null);
  const b=await page(ctx);assert.equal(await read(b),null);
  await a.check(choice);assert.deepEqual(await local(a),{Lize:'patstāvīgi'});
  assert.deepEqual(await progress(a,'localStorage'),[5,0,0,0,0,0]);
  await compare(b,0,true);
  await b.tap('.pg-bar');
  assert.match(await b.innerText('#pg-panel ul li:nth-child(2)'),/Pabeigts ar palīdzību/);
  await b.tap('#pg-panel button');await b.waitForSelector('#pg-panel',{state:'hidden'});
  await home(b);
  const both={Lize:'patstāvīgi','Mīklas dalītājs':'ar palīdzību'};
  assert.deepEqual(await local(b),both);
  const c=await page(ctx);
  assert.deepEqual(await read(c),both);
  assert.deepEqual(await progress(c),[5,3,0,0,0,0]);
  assert.equal(await c.locator('.gatavs').count(),2);
  assert.equal(await c.innerText('#tool-intro'),'Šajā ierīcē saglabāti darbarīki: 2. Ja tie nav tavi, sāc spēli no jauna.');
  assert.equal(await c.isChecked(choice),true);
  // A browser duplicate inherits a snapshot of the session but has its own live tab.
  await c.evaluate(()=>sessionStorage.setItem('test-copy','same-tab-start'));
  const opened=ctx.waitForEvent('page');
  await c.evaluate(()=>{window.open(location.href,'_blank')});
  const dup=await opened;await dup.waitForSelector('.maja');
  assert.equal(await dup.evaluate(()=>sessionStorage.getItem('test-copy')),'same-tab-start');
  assert.deepEqual(await read(dup),both);await dup.close();
  await a.uncheck(choice);assert.equal(await local(b),null);
  await b.waitForFunction(()=>!document.querySelector('#tool-save').checked);
  assert.deepEqual(await read(b),both);
  await start(b,2);await compare(b,1,false,true);await home(b);
  assert.equal(await local(a),null);assert.equal((await read(b))[names[1]],'patstāvīgi');
  await b.check(choice);await c.waitForFunction(()=>document.querySelector('#tool-save').checked);
  await c.evaluate(()=>{sessionStorage.setItem('test-work','safe');localStorage.setItem('test-prefs','keep')});
  const theme=await c.getAttribute('html','data-theme');
  await act(c,'restartGame');await c.tap('#bread-cancel');await c.waitForFunction(()=>!history.state.bread.modal);
  assert.deepEqual(await read(c),both);
  await act(c,'restartGame');await c.tap('#bread-accept');await c.waitForFunction(()=>!history.state.bread.modal);
  assert.equal(await read(c),null);assert.equal(await local(c),null);assert.equal(await c.isChecked(choice),false);
  assert.equal(await progress(c),null);assert.equal(await progress(c,'localStorage'),null);
  assert.equal(await c.getAttribute('html','data-theme'),theme);
  assert.deepEqual(await c.evaluate(()=>[sessionStorage.getItem('test-work'),localStorage.getItem('test-prefs')]),['safe','keep']);
  await compare(a,0);await home(a);assert.equal(await local(a),null);
  await a.check(choice);await act(a,'back');await a.waitForSelector('#open-games');
  a.once('dialog',d=>d.accept());await a.tap('#clear-work');
  await a.waitForFunction(()=>document.querySelector('#clear-work-status').textContent==='Mācību dati dzēsti.');
  assert.equal(await local(a),null);assert.equal(await read(a),null);
  await b.waitForFunction(k=>sessionStorage.getItem(k)===null,key);
}
async function unavailable(ctx){
  const p=await page(ctx,()=>Object.defineProperty(window,'localStorage',{get(){throw new DOMException('Denied','SecurityError')}}));
  assert.ok(await p.isDisabled('#tool-save'));
  assert.equal(await p.innerText('#tool-storage'),'Šis pārlūks neļauj saglabāt.');
  await pack(p);await home(p);await tapTool(p,0);assert.match(await p.innerText(card),/Lize/);
  const full=await page(ctx,()=>{
    const set=Storage.prototype.setItem;
    Storage.prototype.setItem=function(key,value){
      if(this===localStorage&&key==='klaips.tools.v1')throw new DOMException('Full','QuotaExceededError');
      return set.call(this,key,value);
    };
  });
  await full.tap('#tool-save');
  assert.ok(await full.isDisabled('#tool-save'));assert.equal(await full.isChecked('#tool-save'),false);
  assert.equal(await local(full),null);
  const q=await page(ctx);
  for(const bad of ['{broken','[]','{"Lize":"<bad>"}','{"name":"student"}','{"__proto__":"patstāvīgi"}']){
    await q.evaluate(([k,v])=>{localStorage.setItem(k,v);sessionStorage.setItem(k,v)},[key,bad]);
    await q.reload();await q.waitForSelector('.maja');
    assert.equal(await q.isChecked('#tool-save'),false);assert.equal(await q.locator('.gatavs').count(),0);
  }
  await q.evaluate(([k,f])=>{localStorage.removeItem(k);sessionStorage.setItem(f,'[true,true,false,false,false,false]')},[key,flags]);
  await q.reload();await tapTool(q,0);
  assert.doesNotMatch(await q.innerText(card),/patstāvīgi|ar palīdzību/);
  assert.equal(await q.locator('.jauns').count(),0);
}

async function cards(ctx){
  const p=await page(ctx);
  for(const width of [320,390]){
    await p.setViewportSize({width,height:width===320?568:664});
    for(const n of [0,6]){
      await p.evaluate(([k,f,n])=>{
        sessionStorage.removeItem(k);sessionStorage.setItem(f,JSON.stringify(Array.from({length:6},(_,i)=>i<n)));
      },[key,flags,n]);
      await p.reload();await p.waitForSelector('.maja');
      await tapTool(p,0);
      for(let i=0;i<(n?9:6);i++){
        const data=await p.locator(card).evaluate(el=>({
          visible:[...el.querySelectorAll('button')].every(b=>{
            const r=b.getBoundingClientRect();
            return r.width>=44&&r.height>=44&&r.top>=0&&r.bottom<=innerHeight+1;
          }),
          fits:[el,...el.querySelectorAll('.saturs,p,h2,h3')].every(n=>n.scrollWidth<=n.clientWidth+1),
          bottom:el.querySelector('.saturs').getBoundingClientRect().bottom<=el.querySelector('.apaksa').getBoundingClientRect().top+1
        }));
        assert.deepEqual(data,{visible:true,fits:true,bottom:true},JSON.stringify([width,n,i,data]));
        const heading=await p.innerText('#tool-heading');
        if(!n){
          assert.equal(heading,'Kas tas varētu būt?');
          const html=await p.locator('#bread-game,'+card+',#bread-tool-art').evaluateAll(a=>a.map(e=>e.outerHTML).join(''));
          const acc=await p.locator('body').ariaSnapshot();
          for(const name of names.slice(0,6))assert.ok(!(html+acc).toLowerCase().includes(name.toLowerCase()),name);
        }else assert.ok(heading.startsWith(names[i]));
        await p.tap('[data-k="1"]');
      }
      await p.tap('.aizvert');await waitCard(p,false);
    }
  }
  await p.tap('.visi');
  await p.press('[data-tool="8"]','Enter');await waitCard(p);
  await p.evaluate(()=>document.querySelector('[data-tool="8"]').remove());
  await p.keyboard.press('Escape');await waitCard(p,false);
  assert.equal(await p.evaluate(()=>document.activeElement.id),'skaits');
}
(async()=>{
  const browser=await chromium.launch();
  try{
    for(const scenario of [awards,storage,unavailable,cards]){
      if(process.argv[2]&&!process.argv.slice(2).includes(scenario.name))continue;
      const ctx=await browser.newContext({hasTouch:true,viewport:{width:390,height:664},reducedMotion:'reduce'});
      try{await scenario(ctx);console.log('PASS',scenario.name)}
      catch(e){process.exitCode=1;console.error('FAIL',scenario.name,e)}
      finally{await ctx.close()}
    }
    assert.deepEqual(errors,[]);
  }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
