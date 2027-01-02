// Regression checks for both ovens. Use actual taps, clicks and pointer drags.
// The controlled clock makes the last frame and repeat intervals reproducible.
const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium}=require('playwright');
const {url,errors,setup}=require('./bread-steam-input.cjs');
const {guard,steady}=require('./browser-stall.cjs');
async function open(browser,view,width=390,height=664,touch=true){
  const p=guard(await browser.newPage({offline:true,colorScheme:'light',viewport:{width,height},hasTouch:touch,isMobile:touch}),[view,width,touch?'touch':'mouse'].join(' '));
  p.setDefaultTimeout(7500);
  p.on('pageerror',e=>errors.push(String(e)));
  const start=new Date('2026-12-27T10:00:00Z');
  await p.clock.install({time:start});await p.clock.pauseAt(new Date(+start+60000));
  await p.goto(url+'?skats='+view);
  const q=s=>p.locator(s);
  const step=async(key,n)=>{
    for(let i=0;i<Math.abs(n);i++)await q('[data-pin='+key+']').press(n>0?'ArrowRight':'ArrowLeft');
  };
  const shot=async label=>{
    if(process.env.STEAM_SHOTS)await p.screenshot({path:path.join(process.env.STEAM_SHOTS,label+'.png')});
  };
  return {p,q,step,shot,advance:ms=>p.clock.fastForward(ms)};
}
async function endings(browser){
  const colours=new Set();
  for(const [name,steam,vent] of [['gold',0,12],['soft',0,20],['dry',0,4],['steam',8,16]]){
    const {p,q,advance,shot,step}=await open(browser,'tvaiks');
    await step('steam',steam);await step('vent',vent-16);
    await q('[data-five=steamRun]').tap();
    const geometry=()=>q('.bs-crust').evaluateAll(nodes=>nodes.map(el=>{
      const r=el.getBoundingClientRect();return [r.width,r.height];
    }));
    const shade=()=>q('.bs-crust').first().getAttribute('fill');
    const faces=()=>q('.bs-smile').evaluateAll(nodes=>nodes.map(el=>el.getAttribute('d')));
    await advance(15200);const lastMinute=await shade();
    await advance(750);const before=await geometry(),last=await shade(),smiles=await faces();
    assert.notEqual(last,lastMinute);
    assert.equal(await q('.bs').getAttribute('data-mode'),'running');
    await advance(50);
    const after=await geometry(),end=await shade();
    assert.equal(await q('.bs-window').getAttribute('data-outcome'),name);
    assert.equal(after.length,5);
    for(let i=0;i<5;i++)for(let d=0;d<2;d++)assert.ok(Math.abs(after[i][d]/before[i][d]-1)<=.02);
    const hsl=colour=>colour.match(/[\d.]+/g).map(Number);
    assert.ok(hsl(last).every((v,i)=>Math.abs(v-hsl(end)[i])<2),'no final colour jump');
    if(name!=='gold')for(const mouth of await faces())assert.ok(!smiles.includes(mouth)&&!mouth.includes('M-8 5Q0'));
    colours.add(end);
    await advance(900);
    await shot('K1-'+name);
    console.log('PASS K1',name,end,after[0].map(Math.round));
    await p.close();
  }
  assert.equal(colours.size,4);
}
async function growth(browser){
  const {p,q,advance,shot,step}=await open(browser,'tris');
  const top=()=>q('.bs-oven').evaluate(el=>el.getBoundingClientRect().top);
  const initial=await top();
  await q('.bd-toggle').tap();await q('.mc-more').tap();
  assert.equal(await q('.bd-chips button').count(),5);
  assert.ok(await q('#bd-calc').isVisible());
  for(const id of ['paper','saved','check','challenge'])assert.ok(await q('#bd-'+id).isHidden());
  const fits=await q('.bd-chips button,.bd-display,.bd-keys button').evaluateAll(nodes=>{
    const bar=document.querySelector('.bd-strip').getBoundingClientRect();
    const panel=document.querySelector('#bd-panel').getBoundingClientRect();
    return nodes.length===26&&nodes.every(el=>{
      const b=el.getBoundingClientRect();return b.top>=bar.bottom&&b.bottom<=Math.min(panel.bottom,innerHeight)&&b.left>=0&&b.right<=innerWidth;
    });
  });
  assert.ok(fits);assert.ok(Math.abs(await top()-initial)<1);
  await shot('K3-calculator');await q('.bd-toggle').tap();
  for(let i=0;i<2;i++){await q('#bt-shift').press('ArrowLeft');await q('#bt-speed').press('ArrowRight')}
  await step('vent',-4);await q('[data-bt=bake]').tap();
  const shape=()=>q('.bs-roll').first().evaluate(el=>[+el.style.transform.match(/[\d.]+/)[0],el.style.filter]);
  await advance(6400);const a=await shape();
  await step('vent',2);assert.deepEqual(await shape(),a);
  await step('vent',-2);await advance(3200);const h=(await shape())[0];
  assert.ok(h>a[0]&&h===1);
  for(let i=0;i<8;i++){await advance(800);assert.ok(Math.abs((await shape())[0]-h)<=.03)}
  assert.match(await q('.bt-score').innerText(),/100 \/ 100/);
  console.log('PASS K2 K3 height',a[0],h,'calculator and 5 readings');await p.close();
}
const offsets=[[0,0],[16,16],[-16,-16],[-28,4],[-28,-12],[0,45],[30,30]];
async function repeat(browser,width,height,touch){
  const device=touch?'touch':'mouse';
  for(const view of ['tris','tvaiks']){
    const {p,q,advance}=await open(browser,view,width,height,touch);
    const trio=view==='tris';
    const mode=()=>q(trio?'.bt':'.bs').getAttribute('data-mode');
    const start=trio?'[data-bt=bake]':'[data-five=steamRun]';
    const finish=trio?'[data-bt=finish]':'[data-five=steamEnd]';
    const hit=(x,y)=>touch?p.touchscreen.tap(x,y):p.mouse.click(x,y);
    const centre=selector=>p.evaluate(sel=>{
      const el=document.querySelector(sel);
      el.scrollIntoView({block:'center',behavior:'instant'});
      const b=el.getBoundingClientRect();
      return [b.x+b.width/2,b.y+b.height/2];
    },selector);
    // Observe the actual input before document capture. Even a repeat over
    // empty space must reach the guard, or an unchanged screen proves little.
    await p.evaluate(()=>{
      window.presses=[];
      for(const type of ['pointerdown','click']){
        window.addEventListener(type,e=>window.presses.push(e),true);
      }
    });
    async function twice(selector,delay,dx,dy,expected){
      const label=[width,device,selector,delay,dx,dy].join(' ');
      const [x,y]=await centre(selector);
      await p.evaluate(()=>{window.presses=[]});
      await hit(x,y);
      await advance(delay);
      await hit(x+dx,y+dy);
      const seen=await p.evaluate(()=>{
        const downs=window.presses.filter(e=>e.type==='pointerdown');
        const clicks=window.presses.filter(e=>e.type==='click'&&e.detail&&!e.defaultPrevented);
        return [downs.length,downs[1]?.defaultPrevented,clicks.length,!!document.querySelector('.bl')];
      });
      assert.deepEqual(seen,[2,true,1,false],label);
      assert.equal(await mode(),expected,label);
      await advance(501);
    }
    for(const delay of [160,480])for(const [dx,dy] of offsets){
      await twice(start,delay,dx,dy,'running');
      await q(finish).press('Enter');
      if(!trio)continue;
      assert.match(await q('.bt-marks').innerText(),/Tvaikā 16 min, vajag 11–13 min \(−15 p\.\)\. ✓ Sākums uzreiz\./);
      await twice('[data-bt=next]',delay,dx,dy,'plan');
      assert.equal(await q(start).innerText(),'Sākt 2. cepienu');
      await q(start).press('Enter');await q(finish).press('Enter');
      await twice('[data-bt=repeat]',delay,dx,dy,'running');
      assert.equal(await q('[data-bake="2"]').getAttribute('aria-current'),'step');
      await q(finish).press('Enter');await q('[data-bt=again]').press('Enter');
    }
    // A deliberate press on the distant finish control still works.
    for(const delay of [200,550]){
      if(trio&&delay===550)await q('[data-bt=next]').press('Enter');
      await hit(...await centre(start));await advance(delay);
      await hit(...await centre(finish));
      assert.equal(await mode(),trio?'result':'done');
    }
    if(!trio){
      await hit(...await centre(start));await advance(550);
      await hit(...await centre(start));assert.equal(await mode(),'paused');
      await q(start).press('Enter');assert.equal(await mode(),'running');
      await q(finish).press('Enter');
      await hit(...await centre(start));await advance(160);
      await q(start).press('Enter');assert.equal(await mode(),'paused');
      await q(start).press('Enter');assert.equal(await mode(),'running');
    }
    await p.close();
  }
  console.log('PASS K4',width,height,device,4*2*offsets.length,'repeat pairs, finish and expiry');
}
// Reproduce a browser snapping a delayed click to a different target.
// The down occurs inside the original window and the click after it.
async function delayedClick(browser){
  const {p,q,advance}=await open(browser,'tvaiks');
  const start=q('[data-five=steamRun]');
  // Capture the original click because the button moves when the oven starts.
  await start.evaluate(el=>el.addEventListener('click',e=>{
    if(e.detail)window.originTap=[e.clientX,e.clientY];
  },true));
  const down=dx=>start.evaluate((el,dx)=>{
    const [x,y]=window.originTap;
    return el.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,cancelable:true,
      pointerType:'touch',clientX:x+dx,clientY:y}));
  },dx);
  const click=()=>q('[data-five=steamEnd]').evaluate(el=>{
    const b=el.getBoundingClientRect();
    return el.dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true,
      detail:1,clientX:b.x+b.width/2,clientY:b.y+b.height/2}));
  });
  await start.tap();await advance(480);
  assert.equal(await down(23),false);
  await advance(100);assert.equal(await click(),false);
  assert.equal(await q('.bs').getAttribute('data-mode'),'running');
  await q('[data-five=steamEnd]').press('Enter');
  await start.tap();await advance(480);
  assert.equal(await down(48),false);
  // No click follows this blocked down. The guard must still expire.
  await advance(501);await start.tap();
  assert.equal(await q('.bs').getAttribute('data-mode'),'paused');
  await p.close();
  console.log('PASS K4 retargeted click and expiry without click');
}
async function selection(browser,view){
  const {p,q,swipe,press,wait}=await setup(browser,1366,'light');
  guard(p,view+' selection');
  await p.goto(url+'?skats='+view);
  await press(q(view==='tris'?'[data-bt=bake]':'[data-five=steamRun]'));
  await wait(2);
  await p.evaluate(()=>{
    window.wipeEvents=[];
    for(const ev of ['pointerdown','pointercancel','pointerup','dragstart']){
      document.querySelector('.bs-glass').addEventListener(ev,()=>wipeEvents.push(ev));
    }
  });
  const pixel=()=>q('.bs-glass').evaluate(e=>e.getContext('2d').getImageData(720,351,1,1).data[3]);
  assert.ok(await pixel()>100);
  await p.keyboard.press('Control+a');assert.ok(await p.evaluate(()=>getSelection().toString().length>0));
  await swipe('.bs-glass',.12,.84,.78);
  assert.equal(await pixel(),0);
  assert.deepEqual(await p.evaluate(()=>wipeEvents),['pointerdown','pointerup']);
  console.log('PASS K7',view,'Ctrl+A, no pointercancel, clear midpoint');
  await p.close();
}
(async()=>{
  const part=(name,run)=>steady(()=>chromium.launch(),name,run,()=>assert.deepEqual(errors,[]));
  await part('K4 retargeted click',delayedClick);await part('K1',endings);await part('K2 K3',growth);
  for(const view of ['tris','tvaiks'])await part('K7 '+view,b=>selection(b,view));
  for(const [w,h] of [[320,568],[360,640],[375,667],[390,664],[412,800],[430,800]]){
    // Independent, paused clocks keep both input modes deterministic.
    await part('K4 '+w,b=>Promise.all([true,false].map(touch=>repeat(b,w,h,touch))));
  }
  assert.deepEqual(errors,[]);
})().then(()=>process.exit(),err=>{console.error(err);process.exit(1)});
