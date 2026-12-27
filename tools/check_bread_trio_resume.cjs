// Run with Playwright. Isolate time boundary tests from the real-time gesture run.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const {url,errors,setup}=require('./bread-steam-input.cjs');
async function verify(browser,width,theme){
  const {p,q,press,mode,minute,marker,at,vent,swipe,fog,snap}=await setup(browser,width,theme);
  const act=key=>press(q('[data-bt='+key+']'));
  const step=(key,n)=>press(q('[data-time="'+key+'"][data-delta="'+n+'"]'));
  // A normal Playwright click waits for aria-disabled to turn false.
  // Verify the visible lock and try activating it from the keyboard instead.
  async function checkLocked(key,delta){
    const button=q('[data-time="'+key+'"][data-delta="'+delta+'"]');
    assert.equal(await button.getAttribute('aria-disabled'),'true');
    await button.press('Enter');
  }
  const saved=()=>p.evaluate(()=>{
    const x=JSON.parse(sessionStorage.getItem('mathlab.klaips.tris.v1'));
    return {...x.rounds[x.order],record:x.records[x.order]};
  });
  const result=async()=>{
    assert.equal(await mode(),'result');
    assert.equal(await minute(),20);
    assert.deepEqual(await q('.bt-marks b').allTextContents(),['26 / 50','20 / 25','11 / 25']);
    assert.match(await q('.bt-marks').innerText(),/✓ Tvaikā 11 min\. Sākums 3\. minūtē, vajag līdz 2\. minūtei \(−5 p\.\)/);
    assert.match(await q('.bt-score h3').innerText(),/57 \/ 100/);
    const r=await saved();
    assert.equal(r.bakes.length,1);
    assert.equal(r.record.best,57);
    assert.deepEqual(r.bakes[0],{shift:1,speed:1,steam:3,vent:14});
    assert.equal(await q('.bt .bf-primary:visible').count(),1);
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  };
  const paint=()=>q('.bs-roll').first().evaluate(e=>e.style.cssText);
  const restore=async()=>{
    await p.reload();await q('.bt').waitFor();
    assert.ok(await p.evaluate(()=>!document.documentElement.hasAttribute('data-oven-loading')));
  };
  const start=new Date('2026-12-24T11:00:00Z');
  await p.clock.install({time:start});await p.clock.pauseAt(new Date(start.getTime()+60000));
  const advance=ms=>p.clock.fastForward(ms);
  await p.goto(url+'?skats=tris');
  await press(q('[data-adjust=shift][data-by="1"]'));
  await press(q('[data-adjust=speed][data-by="1"]'));
  await swipe('.bs-track',0,.2);await vent(15);await restore();
  assert.equal((await saved()).plan.steam,4);assert.equal(await at(),15);
  await act('bake');await advance(800);
  await step('steam',-1);await marker.press('ArrowLeft');
  assert.equal(await mode(),'running');assert.equal(await minute(),1);
  assert.equal((await saved()).plan.vent,14);
  await advance(1600);
  assert.equal(await q('[data-pin=steam]').getAttribute('aria-disabled'),'true');
  await q('[data-pin=steam]').press('End');await checkLocked('steam',1);
  assert.equal((await saved()).plan.steam,3);
  await advance(1600);await act('wipe');assert.equal(await fog(),0);
  await act('pause');await step('vent',1);await restore();
  assert.equal(await mode(),'paused');assert.equal(await minute(),5);assert.equal(await fog(),0);
  assert.equal(await at(),15);
  const frozen=await paint();
  await vent(14);assert.equal(await paint(),frozen);
  await advance(3200);assert.equal(await fog(),0);assert.equal(await minute(),5);
  await press(q('.bt-help summary'));
  assert.match(await q('.bt-help').innerText(),/14 − 3 = 11 min/);
  assert.match(await q('.bt-help').innerText(),/1,25 = 7,5/);
  await act('pause');await advance(1600);assert.ok(await fog()>0&&await fog()<1);
  await act('lab');await press(q('[data-bl=back]'));
  assert.equal(await mode(),'paused');assert.equal(await minute(),7);
  await act('pause');await advance(800);
  await restore();assert.equal(await mode(),'paused');assert.equal(await minute(),8);
  await act('pause');await advance(4800);
  assert.equal(await minute(),14);assert.equal(await marker.getAttribute('aria-disabled'),'true');
  await marker.press('End');await checkLocked('vent',-1);assert.equal(await at(),14);
  await advance(1200);assert.ok(await fog()>0&&await fog()<1);
  await advance(3600);await result();await snap('trio-57');
  const end=await paint();await restore();await result();assert.equal(await paint(),end);
  await act('repeat');assert.equal(await minute(),0);assert.equal(await at(),14);
  await act('finish');assert.match(await q('.bt-score h3').innerText(),/2\. cepiens · 57/);
  await act('next');await act('bake');await act('finish');
  assert.equal((await saved()).bakes.length,3);assert.equal(await q('[data-bt=repeat]').count(),0);
  await act('again');assert.equal((await saved()).record.best,57);assert.equal(await at(),14);
  assert.equal(await mode(),'plan');assert.equal((await saved()).bakes.length,0);
  // The final two orders allow different lengths. The track is always 24 units.
  for(const [index,B] of [[4,16],[5,24]]){
    await q('.bt-order select').selectOption(String(index));
    await q('#bt-B').press(B===16?'Home':'End');
    await act('bake');await advance(1600);
    await swipe('.bs-track',16/24,12/24);assert.equal(await at(),12);
    await marker.press('End');assert.equal(await at(),B);
    await advance((B-3)*800);assert.equal(await minute(),B-1);
    await marker.press('Home');assert.equal(await at(),B);
    await advance(800);assert.equal(await minute(),B);assert.equal(await mode(),'result');
    assert.equal((await saved()).bakes[0].B,B);
  }
  await q('.bt-order select').selectOption('0');assert.equal(await at(),14);
  await p.close();console.log('PASS',width,theme,'locks, reload, glass, independent plans, scoring 57/100, replay, 16/24 min');
}
(async()=>{
  const browser=await chromium.launch();
  try{
    await Promise.all(['light','dark'].flatMap(theme=>[390,1366].map(w=>verify(browser,w,theme))));
    assert.deepEqual(errors,[]);
  }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
