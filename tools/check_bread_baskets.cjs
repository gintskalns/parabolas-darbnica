// Reach the fourth case through the game, then exercise the board with real pointer events.
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const path=require('node:path');
const dragBasket=require('./bread-basket-drag.cjs');
const url=require('node:url').pathToFileURL(path.resolve(__dirname,'../index.html')).href+'?skats=klaips';
const shots=process.env.BASKET_SHOTS;

async function play(browser,width,height,touch){
  const mode=touch?'touch':'mouse',errors=[];
  const p=await browser.newPage({offline:true,colorScheme:'light',viewport:{width,height},hasTouch:touch,isMobile:touch,reducedMotion:'reduce'});
  p.setDefaultTimeout(5000);
  p.on('pageerror',e=>errors.push(e.message));
  if(process.env.AXE_FILE)await p.addInitScript({path:process.env.AXE_FILE});
  const q=sel=>p.locator(sel),c=(k,i)=>q('[data-case="'+k+'"]'+(i===undefined?'':'[data-i="'+i+'"]'));
  const press=el=>touch?el.tap():el.click();
  const hit=(k,i)=>press(c(k,i));
  const adjust=async(sel,n)=>{
    const a=Number(await p.inputValue(sel));
    for(let i=0;i<Math.abs(n-a);i++)await p.press(sel,n<a?'ArrowLeft':'ArrowRight');
  };
  const heat=n=>adjust('#mk-adjust',n),basket=n=>adjust('#mk-basket',n);
  const state=()=>p.evaluate(()=>JSON.parse(sessionStorage.getItem('bread.detective.session.v1')));
  const verify=async(x,y,active,tied=false,tries=0)=>{
    const s=await state();
    assert.deepEqual([s.basket,s.second,s.active,s.tied,s.tries],[x,y,active,tied,tries]);
    assert.equal(await c('basket',active).getAttribute('aria-pressed'),'true');
    assert.equal(await q('#mk-basket').inputValue(),String(active?y:x));
  };
  const step=async(expected,main)=>{
    assert.ok(await q('.board-action').isVisible());
    assert.equal(await q('.board-action').textContent(),expected);
    assert.equal(await q('.pg-now span').textContent(),expected);
    const lines=await q('.pg-now span').evaluate(el=>el.offsetHeight/parseFloat(getComputedStyle(el).lineHeight));
    assert.ok(lines<=2.1,'The instruction must fit in two lines');
    assert.deepEqual(await q('.mc-footer button.main').evaluateAll(bs=>bs.map(b=>b.dataset.case)),main?[main]:[]);
    for(const action of ['check','tie'])assert.equal(await c(action).isEnabled(),Boolean(main));
  };
  const shot=async label=>{
    if(shots)await p.screenshot({path:path.join(shots,width+'-'+mode+'-'+label+'.png')});
  };
  const drag=(i,ticks,live)=>dragBasket(p,touch,i,ticks,live);
  await p.goto(url);
  for(const [i,x] of [[3,0],[0,-4],[1,4],[2,2]]){await heat(x);await hit('mark',i)}
  await hit('continue');await hit('undo',4);await hit('undo',-4);await basket(222);await hit('check');await hit('next');
  await heat(1);await hit('probe');
  for(const [i,t] of [221,219,219,220,221].entries())if(i)await hit('guess',i*1000+t);
  await hit('door');await hit('solve',221);await hit('next');
  await heat(4);await hit('suspect',2);await hit('solve',218);await hit('next');
  const move='Velc abus grozus, līdz Rūdis ir par 6\u00a0°C siltāks nekā Poga.';
  const tie='Starpība der! Spied «Sasiet ar 6\u00a0°C virvi».';
  const release='Kustini abus grozus kopā un spied «Atlaid dēli!».';
  await step(move);await verify(217,223,0);
  await press(q('.pg-now'));
  await q('.leveler.pg-focus').waitFor();
  await shot('move');
  if(process.env.AXE_FILE){
    const issues=await p.evaluate(async()=>(await axe.run(document)).violations.map(v=>[v.id,v.nodes.map(n=>n.target[0])]));
    assert.deepEqual(issues,[]);
  }
  // Regression: tapping Poga used to move Rudis from 218 to 223.
  await basket(218);
  await press(q('.basket-cross.second svg'));
  await verify(218,223,1);
  await p.keyboard.press('ArrowLeft');await verify(218,222,1);
  await hit('right');await verify(218,223,1);
  await hit('basket',0);await hit('left');await verify(217,223,0);
  await p.press('#mk-basket','ArrowRight');await verify(218,223,0);

  // The inactive and active baskets can each be picked up, including when stacked.
  await drag(1,-1);await verify(218,222,1);
  await drag(1,1);await verify(218,223,1);
  await drag(0,6);await verify(224,223,0);
  await step('Rūdis ir malā. Tagad velc Pogu pa kreisi.');
  await drag(1,1);await verify(224,224,1);
  await drag(0,-2);await verify(222,224,0);
  await drag(0,2);await verify(224,224,0);
  await drag(1,-8);await verify(224,216,1);
  await drag(0,-8);await verify(216,216,0);
  await step('Poga ir malā. Tagad velc Rūdi pa labi.');
  await drag(0,8);await verify(224,216,0);
  await drag(1,2,async()=>{
    // Pointer moves may be coalesced until the next frame. Keep the pointer down.
    await p.waitForFunction(text=>document.querySelector('.board-action').textContent===text,tie);
    await step(tie,'tie');
  });
  await verify(224,218,1);
  await shot('tie');
  await hit('tie');await step(release,'check');
  await shot('tied');
  await hit('check');assert.match(await q('.mc-feedback').innerText(),/pa kreisi/);
  await drag(0,-1);await verify(223,217,0,true,1);
  await drag(1,-1);await verify(222,216,1,true,1);
  await hit('check');
  assert.match(await q('#rausu-lieta .tag').first().textContent(),/atrisināta · 222 un 216/i);
  await shot('won');
  assert.deepEqual(errors,[]);
  console.log('PASS',width,height,mode,'222 / 216',process.env.AXE_FILE?'axe 0':'');
  await p.close();
}
(async()=>{
  const browser=await chromium.launch();
  try{
    for(const [w,h] of [[390,664],[1366,768]]){
      for(const touch of [true,false])await play(browser,w,h,touch);
    }
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
