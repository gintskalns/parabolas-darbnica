const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const {url,errors,setup}=require('./bread-steam-input.cjs');

// Five uninterrupted 16-second bakes. Do not fast-forward or replace the browser clock.
async function play(browser,width,theme){
  const {p,q,hit,press,minute,wait,mode,fog,saved,at,swipe,vent,snap,marker,result}=await setup(browser,width,theme);
  await p.goto(url+'?skats=tvaiks');
  await snap('ready');
  await p.evaluate(()=>{
    const clock=document.querySelector('.bs-display strong');
    window.historyOfTicks=[];
    const ticks=window.historyOfTicks;
    // Keep the actual gesture and screen position for diagnosing missed swipes.
    const glass=document.querySelector('.bs-glass');
    window.lastWipe=[];
    for(const type of ['pointerdown','pointermove','pointerup','pointercancel']){
      document.addEventListener(type,e=>{
        if(type==='pointerdown')window.lastWipe=[];
        if(type==='pointermove'&&!e.buttons)return;
        const b=glass.getBoundingClientRect();
        window.lastWipe.push([type,e.target===glass,Math.round(performance.now()),parseFloat(clock.textContent),
          Math.round((e.clientX-b.left)/b.width*100),Math.round((e.clientY-b.top)/b.height*100)]);
      },true);
    }
    new MutationObserver(()=>{
      const now=parseFloat(clock.textContent);
      if(!ticks.length||ticks.at(-1)[0]!==now)ticks.push([now,performance.now()]);
    }).observe(clock,{childList:true});
    document.querySelector('[data-five=steamRun]').addEventListener('click',()=>{
      ticks.length=0;ticks.push([0,performance.now()]);
    },true);
  });
  for(let i=1;i<=5;i++){
    await hit('steamRun');
    assert.equal((await saved()).mode,'running');
    assert.equal(await minute(),0);
    if(i>1)assert.equal(await at(),12);
    await wait(2);
    if(i===1)await vent(15);
    else await press(q('[data-time=vent][data-delta="1"]'));
    await vent(12);
    assert.equal(await at(),12);assert.equal((await saved()).vent,12);
    assert.equal(await mode(),'running');
    if(i===1)await snap('fog');
    await swipe('.bs-glass',.12,.84,.78);
    const pixel=await q('.bs-glass').evaluate(c=>c.getContext('2d').getImageData(720,351,1,1).data[3]);
    if(pixel!==0){
      console.error(width,theme,i,await p.evaluate(()=>[performance.now(),window.lastWipe]));
      await snap('missed-swipe');
    }
    assert.equal(pixel,0);
    await wait(6);await hit('steamWipe');assert.equal(await fog(),0);
    await wait(7);
    if(i===1){
      await press(q('.pg-now'));assert.equal(await q('.bs-pin.pg-focus').count(),1);
      await press(q('.bd-toggle'));assert.equal(await q('.bd-toggle').getAttribute('aria-expanded'),'true');
      await press(q('.bd-toggle'));
    }else if(i===2){
      await press(q('.bs-footer summary'));assert.ok(await q('.bs-math').isVisible());
      await press(q('.bs-footer summary'));
    }else if(i===3){
      await swipe('.bs-glass',.1,.9,.70);
    }
    await wait(9);assert.ok(await fog()>0);
    if(i===1||i===4){await hit('steamWipe');assert.equal(await fog(),0)}
    await wait(12);
    assert.equal(await marker.getAttribute('aria-disabled'),'true');
    assert.ok(await marker.locator('.bs-lock').isVisible());
    if(i===1)await snap('locked');
    const before=await fog();
    await vent(16);assert.equal(await at(),12);
    await wait(14);assert.ok(await fog()<=before);
    await wait(16);assert.equal(await fog(),0);
    await wait(19);const colour=()=>q('.bs-crust').first().getAttribute('fill'),last=await colour();
    await wait(20);await result();
    assert.notEqual(await colour(),last);
    const record=await saved();assert.equal(record.time,20);assert.equal(record.mode,'done');
    const trace=await p.evaluate(()=>window.historyOfTicks);
    const duration=Math.round(trace.at(-1)[1]-trace[0][1]);
    const gap=Math.round(Math.max(...trace.slice(1).map((a,j)=>a[1]-trace[j][1])));
    console.log(width,theme,'bake',i,'ms',duration,'max gap ms',gap,'ticks',trace.length);
    assert.ok(duration>=15900&&duration<17500&&gap<1600);
    assert.deepEqual(trace.map(t=>t[0]),Array.from({length:21},(_,j)=>j));
  }
  await p.reload();await result();await snap('won');
  await hit('showLevers');assert.equal(await q('.bf').getAttribute('data-phase'),'lever');
  await p.close();console.log('PASS',width,theme,'five full bakes, restore and levers');
}
(async()=>{
  const browser=await chromium.launch();
  try{
    await Promise.all(['light','dark'].flatMap(theme=>[390,1366].map(w=>play(browser,w,theme))));
    assert.deepEqual(errors,[]);
  }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
