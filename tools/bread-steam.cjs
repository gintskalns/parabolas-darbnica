// Offline, isolated Edge playtest of the complete interactive steam scene.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const url=require('node:url').pathToFileURL(require('node:path').resolve('index.html')).href+'?skats=tvaiks';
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
  const act=key=>hit('[data-five="'+key+'"]');
  const shot=async label=>{
    const issues=await p.evaluate(()=>{
      const a=[];
      if(document.documentElement.scrollWidth>innerWidth+1)a.push('page');
      const ticks=[...document.querySelectorAll('.bs-ticks span')];
      if(ticks.some(t=>t.offsetHeight!==ticks[0].offsetHeight))a.push('split digits');
      for(const el of document.querySelectorAll('.bs,.bs-step,.bs-tools button,.bs-response,.bs-footer,.bs-times')){
        if(el.offsetWidth&&el.scrollWidth>el.clientWidth+1)a.push(el.className+' overflow');
      }
      const pins=[...document.querySelectorAll('.bs-pin')].map(e=>e.getBoundingClientRect());
      if(pins[0].right>pins[1].left+.2)a.push('markers overlap');
      return a;
    });
    if(w!==768)await p.locator('.b-tasting').screenshot({path:'checks/steam-'+w+'-'+theme+'-'+label+'.png'});
    assert.deepEqual(issues,[],issues+' '+label+' '+w);
  };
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
  const state=k=>p.getAttribute('.bs','data-'+k);
  const advance=ms=>p.clock.fastForward(ms);
  const alpha=()=>p.locator('.bs-glass').evaluate(e=>e.getContext('2d').getImageData(500,350,1,1).data[3]);
  const next=p.locator('[data-five=showLevers]');
  assert.equal(await p.innerText('.bf h3'),'Tvaika pūķis');
  await shot('ready');
  await act('steamRun');await advance(3600);
  assert.equal(await state('phase'),'wet');
  await act('steamRun');
  assert.equal(await state('mode'),'paused');
  const rise=Number(await p.getAttribute('.bs-window','data-rise'));
  assert.ok(rise>0&&rise<100);
  await advance(12000);
  assert.equal(Number(await p.getAttribute('.bs-window','data-rise')),rise);
  assert.ok(await alpha()>100);
  const box=await p.locator('.bs-glass').boundingBox();
  await drag({x:box.x+.1*box.width,y:box.y+.78*box.height},{x:box.x+.59*box.width,y:box.y+.78*box.height});
  assert.equal(await alpha(),0);
  await shot('wipe');
  await act('steamWipe');
  assert.equal(await p.locator('.bs-glass').evaluate(e=>e.style.opacity),'0');
  await act('steamRun');await advance(13000);
  assert.equal(await state('mode'),'done');assert.equal(await next.isVisible(),false);
  assert.match(await p.innerText('.bs-response'),/vēlu/);
  const track=await p.locator('.bs-track').boundingBox();
  if(w===768){
    for(let i=0;i<4;i++)await p.press('[data-pin=vent]','ArrowLeft');
  }else await drag({x:track.x+.8*track.width,y:track.y+23},{x:track.x+.6*track.width,y:track.y+23});
  assert.equal(await p.getAttribute('[data-pin=vent]','aria-valuenow'),'12');
  await act('steamRun');await advance(2200);
  assert.ok(await alpha()>100);
  await advance(8400);
  assert.equal(await state('phase'),'dry');
  await shot('vent');
  await advance(6000);
  assert.equal(await state('won'),'true');
  await shot('won');
  assert.equal(await next.isVisible(),true);
  await hit('[data-action=new]');
  await hit('[data-time=steam][data-delta="1"]');
  assert.equal(await p.getAttribute('[data-pin=steam]','aria-valuenow'),'1');
  await act('steamRun');assert.equal(await state('phase'),'warm');
  await hit('[data-action=resetExperiment]');
  assert.equal(await state('mode'),'ready');
  await act('steamBack');
  assert.equal(await p.getAttribute('.bf','data-phase'),'wind');
  await p.close();console.log('PASS',w,theme,'wipe, pause, replay, plan, timer, finish, new, reset, back');
}
(async()=>{
  const browser=await chromium.launch();
  try{
    for(const theme of ['light','dark'])await Promise.all([375,1200,320,768].map(w=>run(browser,w,theme)));
    assert.deepEqual(errors,[]);
  }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1;});
