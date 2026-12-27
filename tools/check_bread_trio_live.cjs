// Run with Playwright and Chromium. Use real time, real mouse events and emulated touch.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const {url,errors,setup}=require('./bread-steam-input.cjs');
async function play(browser,width,theme){
  const {p,q,press,mode,minute,marker,at,vent,wait,swipe,fog,snap}=await setup(browser,width,theme);
  const act=key=>press(q('[data-bt='+key+']'));
  const pixel=()=>q('.bs-glass').evaluate(e=>e.getContext('2d').getImageData(720,351,1,1).data[3]);
  const filter=()=>q('.bs-roll').first().evaluate(e=>e.style.filter);
  await p.goto(url+'?skats=tris');
  await p.evaluate(()=>{
    window.trace=[];window.cancelled=0;window.strokes=0;
    document.addEventListener('pointerup',e=>{
      if(e.target.matches('.bs-glass'))window.released=performance.now();
    },true);
    for(const ev of ['pointercancel','pointerdown'])document.addEventListener(ev,e=>{
      if(e.target.matches('.bs-glass'))ev==='pointercancel'?window.cancelled++:window.strokes++;
    },true);
    new MutationObserver(()=>{
      const now=parseFloat(document.querySelector('.bs-display strong').textContent);
      const m=document.querySelector('.bt').dataset.mode;
      if(m==='plan')return;
      if(!now&&trace.at(-1)?.[0]===20)trace.length=0;
      if(trace.at(-1)?.[0]!==now)trace.push([now,performance.now()]);
    }).observe(document.querySelector('.bt'),{childList:true,subtree:true});
  });
  for(let i=0;i<5;i++){
    if(i===3)await act('again');
    await act(i===0||i===3?'bake':'repeat');
    assert.equal(await mode(),'running');
    assert.equal(await minute(),0);
    if(i)assert.equal(await at(),12);
    assert.ok(await p.evaluate(()=>document.querySelector('.bs-display').getBoundingClientRect().top>
      document.querySelector('.bd-strip').getBoundingClientRect().bottom));
    if(!i)await vent(15);
    else await press(q('[data-time=vent][data-delta="1"]'));
    await vent(12);assert.equal(await at(),12);
    assert.equal(await mode(),'running');
    await wait(2);
    if(!i)await snap('trio-locked-steam');
    const opaque=await pixel();
    assert.ok(opaque>0);
    for(const [a,b] of [[.12,.84],[.86,.1]]){
      await swipe('.bs-glass',a,b,.78);
      assert.equal(await pixel(),0);
      assert.equal(await p.evaluate(()=>getSelection().toString()),'');
    }
    // Measure recovery from the end of the second gesture, not a fixed oven minute.
    // These are elapsed wall-clock milliseconds (one oven minute is 800 ms).
    const after=ms=>p.waitForFunction(delay=>performance.now()-window.released>=delay,ms);
    await after(1600);
    const partial=await pixel();
    assert.ok(partial>0&&partial<opaque,'mist must return after the clear minute');
    await after(3300);
    assert.equal(await pixel(),opaque,'the full fog layer must return after four minutes');
    assert.equal(await fog(),1);
    await act('wipe');assert.equal(await fog(),0);
    await p.waitForFunction(()=>Number(document.querySelector('.bs-glass').style.opacity)>0);
    assert.ok(await fog()>0);
    await wait(12);
    assert.equal(await marker.getAttribute('aria-disabled'),'true');
    assert.ok(await marker.locator('.bs-lock').isVisible());
    const before=await fog();
    await vent(16);assert.equal(await at(),12);
    await wait(14);assert.ok(await fog()<before&&await fog()>0);
    await wait(16);assert.equal(await fog(),0);
    await wait(19);const colour=await filter();
    await wait(20);assert.equal(await mode(),'result');
    assert.notEqual(await filter(),colour);
    assert.equal(await q('.bs-roll svg').count(),5);
    assert.ok(await q('.bs-roll').first().evaluate(e=>Number(e.style.transform.match(/[\d.]+/)[0])>=.76));
    const {trace,strokes,cancelled}=await p.evaluate(()=>({trace,strokes,cancelled}));
    assert.equal(strokes,2*(i+1));assert.equal(cancelled,0);
    const duration=Math.round(trace.at(-1)[1]-trace[0][1]);
    const gap=Math.round(Math.max(...trace.slice(1).map((t,j)=>t[1]-trace[j][1])));
    console.log(width,theme,'bake',i+1,'ms',duration,'max gap ms',gap,'ticks',trace.length,'swipes',strokes);
    assert.ok(duration>=15800&&duration<17500&&gap<1600);
    assert.deepEqual(trace.map(t=>t[0]),Array.from({length:21},(_,j)=>j));
    assert.match(await q('.bt-recap').innerText(),/lūka 12/);
  }
  await p.reload();assert.equal(await mode(),'result');assert.equal(await minute(),20);
  await p.close();console.log('PASS',width,theme,'five timed bakes, ten swipes, no cancelled gestures');
}
(async()=>{
  const browser=await chromium.launch();
  try{
    // Limit CPU contention on two-core machines without skipping any of the 20 bakes.
    for(const theme of ['light','dark'])await Promise.all([390,1366].map(w=>play(browser,w,theme)));
    assert.deepEqual(errors,[]);
  }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
