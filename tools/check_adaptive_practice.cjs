'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {resolve,join}=require('node:path');
const {pathToFileURL}=require('node:url');
const {workshopBrowser}=require('./workshop_browser.cjs');
const {openExerciseMenu,chooseTheme}=require('./exercise_menu.cjs');
const url=pathToFileURL(resolve(__dirname,'../index.html')).href+'?analytics=off#prasme=';
const screens=process.env.ADAPTIVE_CAPTURES;
const selectors={printer:'#printer-hours',trip:'#trip-limit',hill:'#run-hill [data-answer]'};
const panels={printer:'#printer-practice',trip:'#trip-practice',hill:'#run-hill'};
const entry=key=>url+(key==='hill'?'running.':'rational.')+key;
const read=(p,key)=>p.evaluate(key=>JSON.parse(sessionStorage.getItem(learningPrefix+'adaptive.v1.'+key)),key);
const row=p=>p.evaluate(()=>storyData(activeWork()));
async function start(t,key,width=375,theme='light') {
  const b=await workshopBrowser();
  const p=await b.newPage({viewport:{width,height:855},hasTouch:width<600});
  const errors=[];
  p.setDefaultTimeout(7500);
  p.on('pageerror',e=>errors.push(e.message));
  p.on('request',req=>{ if (/^https?:/.test(req.url())) errors.push(req.url()); });
  t.after(async()=>{ await p.close(); assert.deepEqual(errors,[]); });
  await p.addInitScript(()=>{Math.random=()=>.24;});
  await p.goto(entry(key));
  await p.waitForSelector(panels[key]);
  await chooseTheme(p,theme);
  return p;
}
async function enter(p,id,str) {
  await p.fill(id,String(str));await p.press(id,'Enter');
}
async function answer(p,key,success=false) {
  const [a,b,c,cap]=await row(p);
  if (key==='printer') return enter(p,selectors.printer,success?a*b/(a-b):a-b);
  if (key==='trip') {
    await enter(p,'#trip-size',a/(c-b));
    return enter(p,selectors.trip,Math.ceil(a/(cap-b))-(success?0:1));
  }
  const up=b*a*a,down=b*(4-a)**2;
  const values=[a,300+up,up,down,success?up-down:down,up/(10*a)];
  const fields=p.locator(selectors.hill);
  for (const [i,v] of values.entries()) await fields.nth(i).fill(String(v).replace('.',','));
  await fields.last().press('Enter');
}
async function next(p,key) {
  const before=await row(p);
  await p.click('#'+key+'-new');
  const after=await row(p);
  assert.notDeepEqual(after,before);
  return after;
}
async function capture(p,key,name) {
  const panel=p.locator(panels[key]);
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  assert.ok(await panel.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
  if (screens) await panel.screenshot({path:join(screens,key+'-'+name+'.png')});
}
for(const [key,width,theme] of [['printer',375,'light'],['printer',1200,'dark'],['trip',375,'dark'],['hill',375,'light']]) {
  test(key+' | one voluntary first step at '+width+' '+theme+', no replacement of input',async t=>{
    const p=await start(t,key,width,theme);
    const offer=p.locator('#'+key+'-offer');
    for(let i=0;i<4;i++) {
      if (i===2) await p.reload();
      if (i) await next(p,key);
      await answer(p,key,i===1);
      assert.equal((await read(p,key)).history.length,i+1);
      assert.equal(await offer.isVisible(),i===3);
    }
    const current=await row(p);
    const original=await p.evaluate(()=>JSON.stringify(activeWork()));
    const checked=await read(p,key);
    assert.deepEqual(checked.history.map(s=>s.correct),[false,true,false,false]);
    assert.ok(checked.offered);
    assert.ok(!await p.evaluate(()=>document.activeElement.closest('.step-offer')!==null));
    await capture(p,key,'offer-'+width);
    if(width===1200) {
      await offer.getByText('Turpināt patstāvīgi').click();
      assert.equal(await offer.count(),0);
    } else {
      await offer.getByText('Rādīt pirmo soli').click();
      const text=await offer.innerText();
      if (key==='printer') {assert.ok(text.includes('1/'+current[0]));assert.ok(text.includes('1/'+current[1]));}
      if (key==='trip') assert.ok(text.includes(current[3]+' €') && text.includes(current[1]+' €'));
      if (key==='hill') assert.ok(text.includes((300+8*current[1]*(current[0]-2))+' m'));
      await capture(p,key,'step-'+width);
    }
    assert.equal(await p.evaluate(()=>JSON.stringify(activeWork())),original);
    await answer(p,key,true);
    assert.equal(await offer.count(),0);
    assert.deepEqual((await read(p,key)).history,checked.history);
    await p.reload();
    await next(p,key);await answer(p,key);
    assert.equal(await offer.count(),0);
    assert.ok((await read(p,key)).offered);
    assert.equal(await p.evaluate(()=>Object.keys(localStorage).some(k=>k.includes('adaptive'))),false);
  });
}

test('Printer 6,4 → 10,8, edit, retry, then ordinary draw',async t=>{
  const p=await start(t,'printer');
  assert.deepEqual(await row(p),[6,4]);
  for (const str of ['','a','3/0']) await enter(p,'#printer-hours',str);
  assert.equal((await read(p,'printer')).history.length,0);
  await enter(p,'#printer-hours','2');
  await p.click('#printer-practice button:text-is("Mēģināt vēlreiz")');
  assert.equal(await p.inputValue('#printer-hours'),'2');
  assert.equal((await read(p,'printer')).latest,null);
  await enter(p,'#printer-hours','12,0');
  await p.press('#printer-hours','Enter');
  const state=await read(p,'printer');
  assert.equal(state.history.length,1);
  assert.equal(state.history[0].correct,false);
  assert.equal(state.latest,'correct');
  await p.evaluate(()=>{Math.random=()=>storyPools.printer.length===16 ? .56 : .25;});
  assert.deepEqual(await next(p,'printer'),[10,8]);
  // The graph also has a prompt in the expanded pool. Check the one next to the input.
  const question=p.locator('#printer-practice > .lesson-guide:has(+ #printer-time-form) > .lesson-prompt');
  assert.ok(await question.isVisible());
  const shown=await question.innerText();
  assert.match(shown,/Tavs uzdevums[\s\S]*10[\s\S]*8/);
  p.on('dialog',d=>d.accept());
  await p.click('#printer-preview > summary');
  await p.locator('#printer-count').fill('20');
  assert.equal(await question.innerText(),shown);
  assert.deepEqual(await row(p),[10,8]);
  assert.equal(await p.inputValue('#printer-hours'),'');
  await p.click('#printer-preview > summary');
  await enter(p,'#printer-hours','20');
  assert.match(await p.innerText('#printer-feedback'),/Nepareizi/);
  await enter(p,'#printer-hours','40');
  assert.match(await p.innerText('#printer-feedback'),/Pareizi!/);
  await next(p,'printer');
  assert.equal((await read(p,'printer')).phase,'ordinary');
});

test('Opened hint, cancelled solution, exploratory graph and deliberate reveal differ',async t=>{
  const p=await start(t,'printer');
  await p.click('#printer-hint > summary');
  await p.click('#printer-hint > summary');
  await answer(p,'printer');
  assert.equal((await read(p,'printer')).history.length,0);
  await next(p,'printer');
  p.once('dialog',d=>d.dismiss());
  await p.click('#printer-preview > summary');
  assert.equal(await p.locator('#printer-preview').evaluate(el=>el.open),false);
  p.on('dialog',d=>d.accept());
  await p.click('#printer-preview > summary');
  await p.locator('#printer-count').fill('1');
  await answer(p,'printer',true);
  assert.equal((await read(p,'printer')).history.length,1);
  await next(p,'printer');
  await p.click('#printer-preview > summary');
  await p.click('#printer-show-solution');
  await answer(p,'printer',true);
  const state=await read(p,'printer');
  assert.equal(state.history.length,1);
  assert.equal(state.step,'blocked');
  await next(p,'printer');
  assert.equal((await read(p,'printer')).phase,'ordinary');
});

test('Minimum only, zoom before submit and exact-price work stay separate',async t=>{
  const p=await start(t,'trip');
  p.on('dialog',d=>d.accept());
  await enter(p,'#trip-size','19');
  await enter(p,'#trip-size','20');
  assert.equal((await read(p,'trip'))?.history.length??0,0);
  await p.click('#trip-zoom > summary');
  await enter(p,'#trip-limit','17');
  assert.equal((await read(p,'trip')).history.length,0);
  await next(p,'trip');
  await answer(p,'trip');
  assert.equal((await read(p,'trip')).history.length,1);
  await p.press('#trip-limit','Enter');
  assert.equal((await read(p,'trip')).history.length,1);
});

test('Hill uses first evaluated fifth field, then a lower and higher finish',async t=>{
  const p=await start(t,'hill');
  const fields=p.locator(selectors.hill);
  for(const [i,s] of ['3','380','80','80','0','4'].entries()) await fields.nth(i).fill(s);
  await fields.last().press('Enter');
  assert.equal((await read(p,'hill')).history.length,0);
  await fields.first().fill('2');
  await fields.last().press('Enter');
  assert.equal((await read(p,'hill')).history[0].correct,true);
  const [q,c]=await next(p,'hill');
  assert.ok(q<2);
  await answer(p,'hill');
  const [r,d]=await next(p,'hill');
  assert.ok(r>2 && c*(2-q)!==d*(r-2));
});

test('Answer only, end and deletion cannot show or retain an offer',async t=>{
  const p=await start(t,'printer');
  p.on('dialog',d=>d.accept());
  await openExerciseMenu(p);
  await p.click('#show-answer-only');
  for(let i=0;i<4;i++){await answer(p,'printer');await next(p,'printer');}
  assert.equal((await read(p,'printer')).history.length,0);
  assert.equal(await p.locator('.step-offer').count(),0);
  await openExerciseMenu(p);
  await p.click('#show-practice');
  await answer(p,'printer');
  assert.equal((await read(p,'printer')).history.length,1);
  await openExerciseMenu(p);
  await p.click('#session-list');
  await p.click('#clear-work');
  // The erase may be queued behind a save in other tabs. Check its receipt first.
  await p.waitForFunction(()=>document.getElementById('clear-work-status').textContent==='Mācību dati dzēsti.');
  assert.equal(await read(p,'printer'),null);
  await p.reload();
  await p.waitForSelector('#printer-practice');
  await answer(p,'printer');
  await openExerciseMenu(p);
  await p.click('#session-end');
  await Promise.all([p.waitForEvent('load'),p.click('#save-discard')]);
  assert.equal(await read(p,'printer'),null);
});

test('Legacy saved work and its edits cannot change the active stream or first verdicts',async t=>{
  const p=await start(t,'printer');
  await enter(p,'#printer-hours','2');
  await p.click('#printer-save');
  await p.waitForSelector('#session-options[data-state=saved]');
  const id=await p.evaluate(()=>activeId);
  const old=await p.evaluate(id=>{
    const key=learningPrefix+id;
    const record=JSON.parse(localStorage.getItem(key));
    delete record.variantV1;
    localStorage.setItem(key,JSON.stringify(record));
    return localStorage.getItem(key);
  },id);
  await next(p,'printer');
  const before=await read(p,'printer');
  await openExerciseMenu(p);
  await p.click('#session-list');
  await p.getByText('Atvērt mēģinājumu',{exact:true}).first().click();
  assert.equal(await p.inputValue('#printer-hours'),'2');
  assert.match(await p.innerText('#printer-feedback'),/Nepareizi/);
  assert.deepEqual(await read(p,'printer'),before);
  await enter(p,'#printer-hours','12');
  assert.match(await p.innerText('#printer-feedback'),/Pareizi!/);
  assert.deepEqual(await read(p,'printer'),before);
  assert.equal(await p.evaluate(id=>localStorage.getItem(learningPrefix+id),id),old);
});

test('Bad adaptive state does not interfere with ordinary grading and the no-repeat draw',async t=>{
  const p=await start(t,'printer');
  await p.evaluate(()=>sessionStorage.setItem(learningPrefix+'adaptive.v1.printer','{"history":[{}]}'));
  const all=new Set();
  for(let i=0;i<5;i++) {
    await answer(p,'printer',i===4);
    assert.match(await p.innerText('#printer-feedback'),i===4?/Pareizi!/:/Nepareizi/);
    assert.equal(await p.locator('.step-offer').count(),0);
    all.add(JSON.stringify(await row(p)));
    await next(p,'printer');
  }
  assert.equal(all.size,5);
});

test('A pending or cancelled navigation consumes no row and cannot create an offer',async t=>{
  const p=await start(t,'printer');
  await answer(p,'printer');
  const before=await read(p,'printer'),current=await row(p);
  await openExerciseMenu(p);
  await p.click('#session-end');
  await p.click('#save-cancel');
  assert.deepEqual(await read(p,'printer'),before);
  assert.deepEqual(await row(p),current);
  assert.equal(await p.locator('.step-offer').count(),0);
});
