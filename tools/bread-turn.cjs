// Run from this local copy with node tools/bread-turn.cjs and Playwright installed.
const {chromium}=require('playwright');
const path=require('node:path');
const assert=require('node:assert/strict');
const url=require('node:url').pathToFileURL(path.resolve(__dirname,'../index.html')).href;
const errors=[];
const action=k=>'[data-action="'+k+'"]', num=k=>'#klaips-lab [data-num="'+k+'"]';
const drop=k=>'#klaips-lab [data-drop="'+k+'"]';
async function open(browser,width=1200,colorScheme='light',font=100){
  const p=await browser.newPage({offline:true,colorScheme,viewport:{width,height:960},hasTouch:true,reducedMotion:'reduce'});
  p.on('pageerror',e=>errors.push(String(e)));
  p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())});
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,200))});
  p.setDefaultTimeout(4000);
  await p.goto(url+'?skats=klaips');
  await p.click('[data-mood="2"]');
  await p.evaluate(size=>document.documentElement.style.fontSize=size+'%',font);
  assert.equal(await p.innerText('#bread-title'),'Lēmums');
  return p;
}
async function drag(p,from,to,cancel=false) {
  // The new progress header can put the drag handles below the fold.
  await p.locator(from).scrollIntoViewIfNeeded();
  await p.locator(to).scrollIntoViewIfNeeded();
  const pos=async selector=>{
    const a=await p.locator(selector).boundingBox();
    return [a.x+a.width/2,a.y+a.height/2];
  };
  await p.mouse.move(...await pos(from));await p.mouse.down();
  await p.mouse.move(...await pos(to),{steps:6});
  assert.ok(await p.isVisible('#kl-ghost'));
  if(cancel)await p.keyboard.press('Escape');
  await p.mouse.up();
}
async function run(browser){
  const p=await open(browser);
  const c=selector=>p.click(selector), tap=selector=>p.tap(selector), count=selector=>p.locator(selector).count();
  const filled=()=>p.locator('.landing .filled').allTextContents();
  await drag(p,num(0),drop(0),true);
  await drag(p,num(0),'#bread-title');
  assert.deepEqual(await filled(),[]);
  await drag(p,num(1),drop(4));await drag(p,num(3),drop(1));
  assert.deepEqual(await filled(),['226','226']);
  await c('[data-half="1"]');await tap(num(5));
  assert.deepEqual(await filled(),['221']);
  await c('[data-series=B]');assert.equal(await count('[data-half]'),0);
  await c(num(1));await c('[data-series=A]');assert.deepEqual(await filled(),['221']);
  await c('[data-half="0"]');await c('#bread-tray [data-piece="2"]');
  await c(num(0));await c('#bread-tray [data-piece="0"]');
  assert.deepEqual(await filled(),['226','226']);
  await c('[data-mood="1"]');await c('[data-mood="2"]');
  await c(action('games'));await c('[data-start="3"]');
  assert.deepEqual(await filled(),['226','226']);
  for(const [k,d] of [[4,3],[0,2],[5,0],[2,5]])await drag(p,num(k),drop(d));
  assert.match(await p.innerText('.turn-add'),/218.*226.*228.*224.*226.*222.*1344/);
  await c(num(222));assert.match(await p.innerText('#klaips-lab .help'),/1332/);
  await c(action('division'));
  for(const method of ['near','parts','half']){
    await c('[data-method='+method+']');assert.ok(await p.isVisible('.mental-steps'));
  }
  await c(action('division'));await drag(p,num(224),drop(0));
  assert.match(await p.innerText('[data-half="0"]'),/224/);
  await c(action('turnView'));assert.equal(await p.inputValue('#bread-mean'),'');
  await p.fill('#bread-notes','Keep this note');await c('[data-pick="A1p"]');
  await p.fill('#bread-mean','215');await c('[data-pick="A0p"]');
  await c(action('turnView'));await c(action('otherHalf'));assert.deepEqual(await filled(),['221']);
  for(const [k,d] of [[0,1],[2,3],[3,4],[1,2],[4,5]])await drag(p,num(k),drop(d));
  await drag(p,num(220),drop(0));assert.match(await p.innerText('.turn-work'),/1344.*224.*1320.*220/s);
  await c(num(223));assert.match(await p.innerText('#klaips-lab .help'),/446/);
  await drag(p,num(222),drop(0));
  assert.equal(await count('.ov-dots [data-filled=true]'),3);
  assert.match(await p.innerText('.goal-bars'),/0 \/ 5/); // Solved after errors and a hint.
  assert.match(await p.innerText('#turn-question'),/222.*4.*2/s);
  await c(action('turnView'));
  assert.equal(await p.inputValue('#bread-mean'),'222');assert.equal(await p.inputValue('#bread-notes'),'Keep this note');
  assert.equal(await p.innerText('[data-pick="A1p"]'),'215');
  assert.equal(await count('[data-dot="A0p"]'),1);
  await c(action('turnView'));await p.press(action('nextTin'),'Enter');
  assert.equal(await p.innerText('#turn-question .tag'),'A2');
  await p.press('[data-half="1"]','Enter');
  for(let i=0;i<6;i++)await p.press(num(i),'Enter');
  await p.press(num(220),'Enter');await p.press(action('otherHalf'),'Enter');
  for(let i=0;i<6;i++)await p.press(num(i),'Enter');
  await p.press(num(216),'Enter');await p.press(num(218),'Enter');
  assert.match(await p.innerText('#turn-question'),/218/);
  await c('[data-detail=more]>summary');
  await c(action('retry'));assert.deepEqual(await filled(),[]);assert.equal(await count('.turn-value'),0);
  await p.close();console.log('PASS mouse drag, cancellation, equal tiles, keyboard, hints, drafts, reverse order, graph, retry');
}
// Simulate a fast one-finger drag followed by a single tap, without a second try.
async function fastDrag(browser){
  const p=await open(browser,375);
  const touch=await p.context().newCDPSession(p);
  const send=(type,touchPoints)=>touch.send('Input.dispatchTouchEvent',{type,touchPoints});
  const center=async selector=>{
    const r=await p.locator(selector).boundingBox();
    return {x:r.x+r.width/2,y:r.y+r.height/2};
  };
  await p.locator('#klaips-lab').scrollIntoViewIfNeeded();
  const a=await center(num(0)), b=await center(drop(2));
  await send('touchStart',[a]);
  for(let i=1;i<=8;i++)await send('touchMove',[{x:a.x+(b.x-a.x)*i/8,y:a.y+(b.y-a.y)*i/8}]);
  await send('touchEnd',[]);
  assert.equal(await p.innerText('.landing .filled'),'228');
  for(let i=1;i<6;i++)await p.tap(num(i));
  assert.equal(await p.getAttribute('#klaips-lab','data-phase'),'divide');
  await p.close();console.log('PASS fast touchscreen drag and immediate tap');
}
// Independently calculate using the 30 displayed cell labels, not the game's means.
async function maps(browser){
  const p=await open(browser);
  const result=await p.evaluate(()=>{
    const one=q=>document.querySelector(q), all=q=>[...document.querySelectorAll(q)];
    const click=q=>{const el=one(q);if(!el)throw Error('Missing '+q+' at '+one('#turn-question')?.innerText);el.click()};
    const expect=(ok,what)=>{if(!ok)throw Error(what)};
    const action=k=>click('[data-action="'+k+'"]');
    const play=n=>click('#klaips-lab [data-num="'+n+'"]');
    const cells=()=>all('#bread-tray .b-lit').map(g=>Number(g.dataset.cell));
    const sum=values=>values.reduce((a,b)=>a+b,0);
    const seen=new Set();
    let halves=0,averages=0;
    for(let round=0;round<13;round++){
      const map=all('#bread-tray [data-cell] text').map(t=>Number(t.textContent));
      expect(map.length===30,'map');seen.add(map.join(','));
      const results=[];
      for(let j=0;j<10;j++){
        const key=j<5?'A':'B', id=key+(j%5+1), first=cells(), means=[];
        expect(one('#turn-question .tag').textContent===id,'selection '+id);
        for(let h=0;h<(j<5?2:1);h++){
          if(h)action('otherHalf');
          const expected=h?first.map(k=>29-k).reverse():first;
          expect(expected.length===6 && cells().join()===expected.join(),'rotation '+id);
          const numbers=all('.turn-sources button').map(b=>Number(b.textContent));
          expect(numbers.join()===expected.map(k=>map[k]).join(),'order '+id);
          const mean=sum(numbers)/6;
          means.push(mean);halves++;
          if(one('[data-cmd=rest]'))click('[data-cmd=rest]');else for(let i=0;i<6;i++)play(i);
          // Deliberate corrections keep all ten manual calculations available on each map.
          if(!h && j%2===0){
            const wrong=all('#klaips-lab [data-num]').find(el=>+el.dataset.num!==mean);
            wrong.click();
          }
          play(mean);
          expect(one('#klaips-lab').dataset.phase===(j>=5?'done':h?'combine':'turn'),'half '+id);
        }
        const mean=sum(means)/means.length;
        if(j<5)play(mean);
        expect(one('#klaips-lab').dataset.phase==='done','final '+id);
        results.push(mean);averages++;
        if(j<9)action('nextTin');
      }
      action('turnView');
      const observed=all('[data-graph=main] [data-pick]').map(el=>Number(el.textContent));
      expect(observed.join()===results.join(),'graph '+round);
      expect(one('#bread-status').textContent.includes('Uzvaras 0'),'no free wins');
      action('turnView');click('[data-detail=more]>summary');action('new');click('#bread-accept');
    }
    return {maps:seen.size,halves,averages};
  });
  assert.deepEqual(result,{maps:13,halves:195,averages:130});await p.close();
  console.log('PASS all 13 maps, 195 six-cell means, 130 graph entries and 65 rotations');
}
async function layouts(browser){
  for(const width of [320,375,600,768,930,1200])for(const zoom of [100,150]){
    const p=await open(browser,width,zoom===100?'light':'dark',zoom);
    const fit=async()=>{
      const issues=await p.evaluate(()=>{
        const row=document.querySelectorAll('#klaips-lab,.turn-sources button,.landing .square,.b-moments button,.turn-work,.turn-bun,.sum,.choice,.choice button,.turn-head,.b-clock');
        const clipped=Array.from(row).filter(el=>el.clientWidth+1<el.scrollWidth).map(el=>el.className);
        if(document.documentElement.scrollWidth>innerWidth)clipped.push('page');
        for(const el of document.querySelectorAll('.turn-sources button')){
          const a=el.getBoundingClientRect();
          const lit=[...document.querySelectorAll('#bread-tray .b-lit')].some(g=>{
            const b=g.getBoundingClientRect();
            return Math.abs(a.x+a.width/2-b.x-b.width/2)<1 && Math.abs(a.y+a.height/2-b.y-b.height/2)<1;
          });
          if(!lit)clipped.push('misaligned');
        }
        return clipped;
      });
      assert.deepEqual(issues,[],width+'px '+zoom+'% '+issues.join());
    };
    const tap=q=>p.tap(q);
    const solve=async n=>{
      await fit();if(await p.locator('[data-cmd=rest]').count())await tap('[data-cmd=rest]');else for(let j=0;j<6;j++)await tap(num(j));await fit();await tap(num(n));
    };
    await solve(224);await tap(action('otherHalf'));await solve(220);await fit();
    await tap(num(222));await fit();await tap('[data-series="B"]');await solve(222);await fit();
    assert.equal(await p.getAttribute('#klaips-lab','data-phase'),'done');
    assert.equal(await p.locator('[data-half]').count(),0);
    await p.close();
  }
  console.log('PASS 12 viewport, theme, zoom and touch combinations, A and stationary B');
}
(async()=>{
  const browser=await chromium.launch();
  try{
    await fastDrag(browser);await run(browser);await maps(browser);await layouts(browser);
    assert.deepEqual(errors,[]);
  }finally{await browser.close()}
})().catch(err=>{console.error(err,errors);process.exitCode=1});
