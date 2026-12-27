// Offline, isolated Edge playtest of the combined three-bake challenge.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const url=require('node:url').pathToFileURL(require('node:path').resolve('index.html')).href+'?skats=tris';
const errors=[];
async function run(browser,w,theme){
  const touch=w<600;
  const p=await browser.newPage({offline:true,colorScheme:theme,viewport:{width:w,height:812},hasTouch:touch,
    reducedMotion:theme==='dark'?'reduce':'no-preference'});
  p.on('pageerror',e=>errors.push(e.message));
  p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())});
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  p.setDefaultTimeout(5800);
  await p.goto(url);
  const start=new Date('2026-12-24T11:00:00Z');
  await p.clock.install({time:start});await p.clock.pauseAt(new Date(start.getTime()+60000));
  const touchSession=touch?await p.context().newCDPSession(p):null;
  const hit=sel=>touch?p.tap(sel):w===768?p.press(sel,'Enter'):p.click(sel);
  async function drag(from,to){
    const path=Array.from({length:10},(_,i)=>({x:from.x+(to.x-from.x)*i/9,y:from.y+(to.y-from.y)*i/9}));
    if(touch){
      // Real finger movement takes time. Zero-delay swipes can suppress the next tap in Edge.
      for(const [i,pt] of path.entries()){
        await touchSession.send('Input.dispatchTouchEvent',{type:i?'touchMove':'touchStart',touchPoints:[pt]});
        await p.waitForTimeout(38);
      }
      await p.waitForTimeout(120);
      await touchSession.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
      await p.waitForTimeout(360);
    }else{
      await p.mouse.move(from.x,from.y);await p.mouse.down();
      await p.mouse.move(to.x,to.y,{steps:10});await p.mouse.up();
    }
  }
  const act=key=>hit('[data-bt="'+key+'"]');
  const mode=()=>p.getAttribute('.bt','data-mode');
  const score=()=>p.innerText('.bt-score h3');
  const shot=async label=>{
    const issues=await p.evaluate(()=>{
      const a=[];
      if(document.documentElement.scrollWidth>innerWidth+1)a.push('page');
      for(const el of document.querySelectorAll('.bt,.bt button,.bt-goal,.bt-score,.bt-labels div,.bt-active,.bt-marks div,.bt-step,.bt-transport,.bt-order,.bt-feedback,.bt-dials,.bt-slots,.b-mood-tabs button')){
        if(el.offsetWidth&&el.scrollWidth>el.clientWidth+1)a.push(el.className+' overflow '+el.outerHTML.slice(0,90));
      }
      for(const sel of ['.bt-labels b','.bs-pin','.bt-transport button','.bt-slots button','.bt .bt-fan,.bt .bs-display,.bt .bs-nook']){
        const boxes=[...document.querySelectorAll(sel)].filter(e=>e.offsetWidth).map(e=>e.getBoundingClientRect()).sort((a,b)=>a.left-b.left);
        if(boxes.some((b,i)=>i>0&&boxes[i-1].right>b.left+.5))a.push(sel+' overlap');
      }
      const ticks=[...document.querySelectorAll('.bs-ticks span')];
      if(ticks.some(t=>t.offsetHeight!==ticks[0].offsetHeight))a.push('split digits');
      return a;
    });
    if(w!==768)await p.locator('.b-tasting').screenshot({path:'checks/test-'+w+'-'+theme+'-'+label+'.png'});
    assert.deepEqual(issues,[],label+' '+w+' '+issues.join(' '));
  };
  const alpha=()=>p.locator('.bs-glass').evaluate(e=>e.getContext('2d').getImageData(500,350,1,1).data[3]);
  const slot=i=>hit('[data-bake="'+i+'"]');
  const choose=i=>p.selectOption('.bt-order select',String(i));
  const minus='[data-adjust="shift"][data-by="-1"]';
  const plus='[data-adjust="speed"][data-by="1"]';
  await shot('ready');
  assert.equal(await mode(),'plan');
  await act('bake');
  await p.clock.fastForward(3800);
  await act('pause');assert.equal(await mode(),'paused');
  assert.ok(await alpha()>100);
  await p.locator('.bs-glass').scrollIntoViewIfNeeded();
  const box=await p.locator('.bs-glass').boundingBox();
  await drag({x:box.x+.12*box.width,y:box.y+.78*box.height},{x:box.x+.59*box.width,y:box.y+.78*box.height});
  assert.equal(await alpha(),0);
  await shot('wipe');
  await act('wipe');
  assert.equal(await p.locator('.bs-glass').evaluate(e=>e.style.opacity),'0');
  const opacity=()=>p.locator('.bs-glass').evaluate(e=>Number(e.style.opacity));
  await p.clock.fastForward(2400);assert.equal(await opacity(),0);
  await act('pause');await p.clock.fastForward(1600);
  assert.ok(await opacity()>0&&await opacity()<1);
  await p.clock.fastForward(1600);assert.equal(await opacity(),1);
  await act('wipe');assert.equal(await opacity(),0);
  await p.clock.fastForward(4000);assert.equal(await opacity(),1);
  await p.clock.fastForward(2700);assert.ok(await opacity()>0&&await opacity()<1);
  await p.clock.fastForward(3300);
  assert.match(await score(),/1\. cepiens · 42 \/ 100/);
  await shot('first');
  await act('next');await hit(minus);await hit(minus);
  await hit(plus);await hit(plus);await hit(plus);
  await hit('[data-adjust="speed"][data-by="-1"]');
  assert.equal(await p.inputValue('#bt-speed'),'2');
  await p.locator('.bs-track').scrollIntoViewIfNeeded();
  const track=await p.locator('.bs-track').boundingBox();
  if(w===768)for(let i=0;i<4;i++)await p.press('[data-pin=vent]','ArrowLeft');
  else await drag({x:track.x+.8*track.width,y:track.y+23},{x:track.x+.6*track.width,y:track.y+23});
  assert.equal(await p.getAttribute('[data-pin=vent]','aria-valuenow'),'12');
  await act('bake');await p.clock.fastForward(1500);
  await hit('[data-mood="1"]');await hit('[data-mood="3"]');
  assert.equal(await mode(),'paused');await act('finish');
  assert.match(await score(),/2\. cepiens · 100 \/ 100/);
  await slot(0);assert.match(await score(),/42 \/ 100/);
  await act('return');await act('next');
  await hit(plus);
  for(const key of ['steam','vent'])await hit('[data-time="'+key+'"][data-delta="1"]');
  await act('bake');await act('finish');
  assert.match(await score(),/3\. cepiens · 100 \/ 100/);
  assert.equal(await p.locator('[data-bt=bake],[data-bt=next]').count(),0);
  await shot('third');
  await p.reload();
  assert.match(await score(),/3\. cepiens · 100 \/ 100/);
  await act('reset');await act('cancel');assert.match(await score(),/3\. cepiens/);
  await act('other');assert.equal(await mode(),'plan');
  for(const [index,shift,speed,vent] of [[1,1,0,13],[2,2,3,10],[3,-2,3,12]]){
    await choose(index);
    for(let i=0;i<Math.abs(shift);i++)await p.press('#bt-shift',shift<0?'ArrowLeft':'ArrowRight');
    for(let i=0;i<speed;i++)await p.press('#bt-speed','ArrowRight');
    for(let i=vent;i<16;i++)await p.press('[data-pin=vent]','ArrowLeft');
    await act('bake');await act('finish');assert.match(await score(),/100 \/ 100/);
  }
  await choose(0);assert.match(await score(),/3\. cepiens/);
  await act('reset');await act('confirm');assert.equal(await mode(),'plan');
  await choose(1);assert.match(await score(),/1\. cepiens · 100/);
  await p.close();console.log('PASS',w,theme,'three bakes 42/100/100, all orders, history, persistence, wipe, pause, controls');
}
(async()=>{
  const browser=await chromium.launch();
  try{
    for(const theme of ['light','dark'])await Promise.all([375,1200,320,768].map(w=>run(browser,w,theme)));
    assert.deepEqual(errors,[]);
  }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1;});
