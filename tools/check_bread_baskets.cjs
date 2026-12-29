// Reach the fourth case through the game, then exercise the board with real pointer events.
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const path=require('node:path');
const dragBasket=require('./bread-basket-drag.cjs');
const url=require('node:url').pathToFileURL(path.resolve(__dirname,'../index.html')).href+'?skats=klaips';
const shots=process.env.BASKET_SHOTS;

async function play(browser,width,height,touch,formulaOnly=false){
  const mode=touch?'touch':'mouse',errors=[];
  const p=await browser.newPage({offline:true,colorScheme:formulaOnly&&touch?'dark':'light',viewport:{width,height},hasTouch:touch,isMobile:touch,reducedMotion:'reduce'});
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
  let releases=0;
  const verify=async(x,y,active,tied=false,tries=releases)=>{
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
    assert.ok(await c('check').isEnabled(),'The board can always be released');
    assert.equal(await c('tie').isEnabled(),Boolean(main));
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
  if(formulaOnly){
    // The positions are guesses. They must never be used as known readings.
    await hit('basket',1);await basket(222);await hit('equation');
    const card=q('.pair-math'),fields=card.locator('input'),copies=card.locator('[data-from]');
    assert.deepEqual(await card.locator('strong').allTextContents(),['5 × 220 = 1100 °C','Pipars\u00a0224 + Magone\u00a0218 + Ūsa\u00a0220 =\u00a0662\u00a0°C','1100 − 662 = 438 °C']);
    assert.equal(await fields.count(),3);
    assert.deepEqual(await copies.allTextContents(),['?','?']);
    const fits=async()=>assert.deepEqual(await card.evaluate(el=>{
      const bad=[el,...el.querySelectorAll('section,li,label,input,.pair-op,.pair-bars')].filter(e=>e.scrollWidth>e.clientWidth+1).map(e=>e.tagName);
      if(document.documentElement.scrollWidth>innerWidth)bad.push('page');
      return bad;
    }),[]);
    const snap=async label=>{
      if(!shots)return;
      const file=path.join(shots,width+'-'+mode+'-pair-'+label);
      await p.screenshot({path:file+'-viewport.png'});
      await p.evaluate(()=>scrollTo({top:0,behavior:'instant'}));
      await p.screenshot({path:file+'.png',clip:await card.boundingBox(),fullPage:true});
    };
    assert.match(await card.innerText(),/Tikai Rūdim ir papildu 6 °C/);
    await fits();await snap('start');
    // Unfinished work must not cost the gold rim. A wrong number still does.
    const mark=async()=>(await state()).work.case4,note=()=>card.locator('small:visible').innerText();
    await hit('calculate');assert.equal(await mark(),undefined);
    assert.equal(await note(),'Aprēķini 438 − 6 un ieraksti skaitli.');
    await fields.first().fill('219');await hit('calculate');assert.equal(await mark(),'miss');
    assert.equal(await note(),'Tu jau dalīji ar 2. Vispirms no 438 atņem 6.');
    await fields.first().fill('432');await hit('calculate');
    assert.equal(await note(),'Aprēķini 432 ÷ 2 un ieraksti skaitli.');
    await fields.nth(1).fill('219');await hit('calculate');
    assert.equal(await note(),'Tu dalīji 438. Dali pirmās rindas rezultātu: 432 ÷ 2.');
    await fits();
    for(const input of await fields.all())await input.fill('');
    for(const [i,n] of [432,216,222].entries()){
      const input=fields.nth(i);
      await input.fill('99');await hit('calculate');
      assert.equal(await input.getAttribute('aria-invalid'),'true');
      assert.ok(await input.evaluate(el=>el===document.activeElement));
      assert.ok(await card.locator('small:visible').isVisible());
      await fits();if(i===1)await snap('mistake');
      await input.fill(String(n));
      assert.equal(await card.locator('small:visible').count(),0);
      if(i<2)assert.equal(await copies.nth(i).innerText(),String(n));
      if(!i){
        await hit('equation');await hit('equation');
        assert.equal(await input.inputValue(),'432');
        await p.reload();await card.waitFor();
        assert.equal(await copies.first().innerText(),'432');
        assert.equal(await fields.nth(1).inputValue(),'');
        await snap('carry');
      }
    }
    // Hints follow the open worksheet and return to the board when it closes.
    const clue=()=>q('.mc-clue').innerText();
    for(const text of [/summa ir 438 °C\. Atņem Rūda papildu 6/,/Dali rezultātu ar 2.*Pogas/,/Pieskaiti 6 °C pie Pogas/,/432 ÷ 2 = 216.*216 \+ 6 = 222/]){
      await hit('hint');assert.match(await clue(),text);
      assert.doesNotMatch(await clue(),/Bīdi|virvi|novirz/);
    }
    await hit('equation');assert.doesNotMatch(await clue(),/432 ÷ 2/);
    await hit('equation');assert.match(await clue(),/432 ÷ 2/);
    await fits();await snap('ready');await hit('calculate');
    assert.match(await q('#rausu-lieta .tag').first().textContent(),/atrisināta · 222 un 216/i);
    assert.deepEqual(errors,[]);
    console.log('PASS',width,mode,'pair sum, feedback, carry, reload, solution');
    await p.close();return;
  }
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
  // Release the exact starting positions with Poga selected. A wrong gap
  // must still move the board and explain which way to move the baskets.
  await hit('basket',1);await hit('check');releases++;
  await verify(217,223,1);
  assert.equal((await state()).released,true);
  assert.match(await q('.scale-label').textContent(),/Labā puse zemāk/);
  assert.match(await q('.mc-feedback').innerText(),/Rūdi pa labi.*Pogu pa kreisi/);
  assert.ok(await c('tie').isDisabled());
  await shot('released');
  // The sum is now correct, but the warmer and cooler baskets are reversed.
  await basket(222);await hit('basket',0);await basket(216);
  assert.equal((await state()).released,false);
  assert.equal(await q('.mc-feedback').innerText(),'');
  await c('check').press('Enter');releases++;
  await verify(216,222,0);
  assert.equal((await state()).stage,'balance');
  assert.match(await q('.scale-label').textContent(),/Līdzsvars/);
  assert.match(await q('.mc-feedback').innerText(),/samainīti vietām/);
  assert.ok(await c('tie').isDisabled());
  await shot('reversed');
  await basket(217);await hit('basket',1);await basket(223);await hit('basket',0);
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
  await hit('check');releases++;
  assert.match(await q('.mc-feedback').innerText(),/par mazu.*velc Pogu pa kreisi/);
  await verify(224,223,0);
  await drag(1,1);await verify(224,224,1);
  await drag(0,-2);await verify(222,224,0);
  await drag(0,2);await verify(224,224,0);
  await drag(1,-8);await verify(224,216,1);
  await drag(0,-8);await verify(216,216,0);
  await step('Poga ir malā. Tagad velc Rūdi pa labi.');
  await drag(0,8);await verify(224,216,0);
  await hit('check');releases++;
  assert.match(await q('.mc-feedback').innerText(),/par lielu.*Pogu pa labi.*Rūdi pa kreisi/);
  await verify(224,216,0);
  await drag(1,2,async()=>{
    // Pointer moves may be coalesced until the next frame. Keep the pointer down.
    await p.waitForFunction(text=>document.querySelector('.board-action').textContent===text,tie);
    await step(tie,'tie');
  });
  await verify(224,218,1);
  await shot('tie');
  await hit('tie');await step(release,'check');
  await shot('tied');
  await hit('check');releases++;assert.match(await q('.mc-feedback').innerText(),/pa kreisi/);
  await drag(0,-1);await verify(223,217,0,true);
  await drag(1,-1);await verify(222,216,1,true);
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
    await play(browser,888,914,false,true);
    await play(browser,320,568,true,true);
    for(const [w,h] of [[390,664],[1366,768]]){
      for(const touch of [true,false])await play(browser,w,h,touch);
    }
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
