// Run from the checkout with node tools/bread-browser.cjs. Tests use only the offline page.
const {chromium}=require('playwright');
const path=require('node:path');
const assert=require('node:assert/strict');
const url=require('node:url').pathToFileURL(path.resolve(__dirname,'../index.html')).href+'?analytics=off';
const failures=[];
(async()=>{
 const browser=await chromium.launch();
 async function run(name,level,test,opts={}) {
  const page=await browser.newPage({locale:'en-US',viewport:{width:1200,height:960},...opts});
  page.setDefaultTimeout(4000);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())});
  const l=sel=>page.locator(sel), click=sel=>l(sel).click(), action=async a=>{
    if(['retry','new'].includes(a)&&await l('[data-detail=more]:not([open])').count())await click('[data-detail=more]>summary');
    const worksheet=['new','retry'].includes(a)&&await l('.turn-back').count();
    await click('[data-action="'+a+'"]');
    if(a==='new'&&await l('#bread-accept').isVisible())await click('#bread-accept');
    if(worksheet)await click('.turn-head [data-action=turnView]');
  };
  const start=n=>click('[data-start="'+n+'"]'), status=()=>page.innerText('#bread-status');
  const feedback=()=>page.innerText('#bread-feedback'), count=sel=>l(sel).count();
  const panel=k=>click('[data-detail="'+k+'"] > summary');
  const choice=(k,v)=>click('[data-choice="'+k+'"][value="'+v+'"]');
  const option=k=>click('[data-option="'+k+'"]');
  const place=(x,y)=>click('#bread-tray [data-cell="'+(x+6*y)+'"]');
  const piece=i=>click('[data-piece="'+i+'"]');
  const reveal=async()=>{await action('reveal');await click('#bread-accept')};
  const key=k=>page.keyboard.press(k);
  try{
    await page.goto(url);
    if(level) {await click('#open-games');await start(level)}
    // These regression cases exercise the full tray and the original typed answers.
    if(level===2) await action('switchView');
    if(level===3){await click('[data-mood="2"]');await action('turnView');}
    await test({p:page,l,click,action,start,status,feedback,count,panel,choice,option,place,piece,reveal,key});
    assert.deepEqual(errors,[]);
    console.log('PASS',name);
  }catch(e){failures.push(name);console.error('FAIL',name,e.message.slice(0,600),e.stack.split('\n').filter(t=>t.includes('bread-browser.cjs')).slice(-3))}
  finally {await page.close()}
 }
 try {
  await run('Initial board, invalid placement, undo, A, protected bonus, B and retry',1,async({p,l,click,action,start,status,feedback,count,piece,place})=>{
    const board=()=>l('#bread-tray [data-piece]').evaluateAll(nodes=>nodes.map(el=>el.getAttribute('aria-label')));
    const first=await board();
    assert.equal(first.length,4);
    await place(0,4);assert.match(await feedback(),/ārpus/);assert.deepEqual(await board(),first);
    await piece(0);await action('turn');assert.match(await feedback(),/pārklājas/);
    await action('table');assert.equal((await board()).length,3);await action('undo');assert.deepEqual(await board(),first);
    for(const i of [2,3]){await piece(i);await action('table')}
    for (const i of [2,3,4]){await piece(i);await action('turn');await place(2*(i-2),2)}
    assert.match(await status(),/patstāvīgi.*Atrasts 1 no 2/);
    assert.equal(await count('[data-detail=solution] svg'),1);
    assert.doesNotMatch(await l('[data-detail=solution]').textContent(),/2 \+ 2 \+ 2/);
    await start(2);await p.waitForSelector('#klaips-lab');assert.ok(await p.isHidden('#bread-accept'));await p.goBack();await p.waitForSelector('[data-action=bonus]');
    await action('bonus');assert.deepEqual(await board(),first);
    for(const i of [0,1,2,3]){await piece(i);await action('table')}
    for (const i of [0,1,2]){await piece(i);await action('turn');await place(2*i,0)}
    for (const i of [3,4]){await piece(i);await place(3*(i-3),3)}
    assert.match(await status(),/Abi izkārtojumi atrasti!/);assert.equal(await count('[data-detail=solution] svg'),2);
    await action('new');assert.match(await status(),/Abi izkārtojumi atrasti!/);assert.notDeepEqual(await board(),first);
    const next=await board();await action('retry');assert.deepEqual(await board(),next);
  });
  await run('Keyboard only from the workshop to a complete packing solution',0,async({p,key,status})=>{
    async function tabTo(selector) {
      for(let j=0;j<90;j++) {
        if(await p.evaluate(sel=>document.activeElement.matches(sel),selector))return;
        await key('Tab');
      }
      throw Error('Could not reach '+selector);
    }
    await tabTo('#open-games');await key('Enter');
    await tabTo('[data-start="1"]');await key('Enter');
    for (const i of [2,3]) {await tabTo('[data-piece="'+i+'"]');await key('Delete')}
    for (const i of [2,3,4]) {
      await tabTo('[data-piece="'+i+'"]');await key('Enter');await key('r');
      await key('ArrowDown');await key('Escape');
      for(let j=0;j<2*(i-2);j++)await key('ArrowRight');
      await key('ArrowDown');await key('ArrowDown');await key('Enter');
    }
    assert.match(await status(),/patstāvīgi/);
  });
  await run('Mouse drag and grid snap',1,async({p,l,action,piece,count})=>{
    await piece(2);await action('table');
    const from=await l('[data-piece="4"]').boundingBox(), to=await l('#bread-tray [data-cell="12"]').boundingBox();
    await p.mouse.move(from.x+15,from.y+18);await p.mouse.down();
    await p.mouse.move(to.x+20,to.y+20,{steps:10});
    assert.equal(await p.getAttribute('#bread-ghost','visibility'),'visible');
    await p.mouse.up();
    assert.equal(await count('#bread-tray [data-piece="4"]'),1);
  });
  await run('A1 prediction, independent comparison, threshold correction, A2 and tie highlights',2,async({p,l,click,action,status,feedback,count,piece,reveal})=>{
    await p.fill('#bread-mean','223');
    assert.equal(await p.getAttribute('[data-dot=A0p]','transform'),'translate(76 79)');
    await click('[data-series=B]');assert.match(await p.innerText('#bread-selection'),/Salīdzinājums/);
    await click('#bread-game [data-x="0"]');await click('[data-series=A]');
    assert.equal(await p.inputValue('#bread-mean'),'223');assert.match(await p.innerText('#bread-goal'),/D\(A\)/);
    assert.equal(await count('[data-dot]'),1);assert.doesNotMatch(await l('[data-graph=main]').ariaSnapshot(),/224 °C/);
    await click('[data-dot=A0p]');assert.equal(await p.evaluate(()=>document.activeElement.id),'bread-mean');
    await p.fill('#bread-mean','230');assert.match(await p.innerText('[data-graph=main]'),/230 °C/);
    await p.fill('#bread-mean','');assert.equal(await count('[data-dot]'),0);
    await p.fill('#bread-mean','223');await reveal();
    assert.equal(await count('[data-dot]'),11);
    assert.equal(await p.getAttribute('[data-dot=A0r]','transform'),'translate(76 63)');
    assert.match(await p.innerText('#bread-steps'),/224 °C.*\n.*4 °C.*\n.*2 °C.*\n.*kļūda 1 °C/s);
    await click('[data-dot=A0r]');
    assert.deepEqual(await l('#bread-tray .b-lit').evaluateAll(all=>all.map(t=>+t.dataset.cell)),[0,1,2,6,7,8]);
    await piece(1);assert.match(await p.getAttribute('[data-dot=A1r]','aria-label'),/216 °C/);
    assert.equal(await count('[data-graph=main] .b-dot[aria-label*="lielākā"]'),4);
    await action('retry');assert.match(await status(),/apskatīts/);
    assert.equal(await count('[data-dot]'),0);await action('new');assert.doesNotMatch(await status(),/apskatīts/);
  });
  await run('First error, valid limits, decimals, answer change and independent success',2,async({p,click,action,status,feedback,count,choice,panel})=>{
    await action('check');assert.match(await feedback(),/Ievadi/);
    await p.fill('#bread-da','2..0');await action('check');assert.match(await feedback(),/pierakstu/);
    await p.fill('#bread-da','2');await action('check');assert.equal(await feedback(),'Vai skatījies uz B? Pārbaudi abas malējās A formas aizmugurē.');
    assert.match(await p.innerText('.b-bound'),/218.*222/s);
    await p.fill('#bread-da','4,0');assert.equal(await p.textContent('#bread-feedback'),'');
    await action('check');assert.match(await p.innerText('.b-bound'),/216.*224/s);
    assert.equal(await count('[data-dot]'),0);
    assert.match(await p.innerText('[data-field=A]'),/Pareizi/);
    await p.fill('#bread-db','2.0');await choice('best','B');await action('check');
    assert.match(await status(),/patstāvīgi/);await panel('hint');assert.match(await status(),/patstāvīgi/);
  });
  await run('One stationary view for B, two ten-minute views for the same A tin',3,async({p,click,count})=>{
    const cells=()=>p.locator('#bread-tray .b-lit').evaluateAll(nodes=>nodes.map(el=>Number(el.dataset.cell)));
    const mini=sel=>p.locator(sel+' .b-time-tray rect').evaluateAll(nodes=>
      nodes.flatMap((rect,i)=>rect.getAttribute('opacity')==='1'?[i]:[]));
    const pick=i=>click('#bread-tray [data-piece="'+i+'"]');
    const half=h=>'[data-half="'+h+'"]';
    const oven=()=>p.locator('#bread-tray [data-cell] text').allTextContents();
    const initial=await oven();
    for(let i=0;i<5;i++){
      await click('[data-series="B"]');
      await pick(i);
      assert.equal(await count('[data-half]'),0);
      assert.match(await p.innerText('.b-still'),/0–20 min/);
      assert.match(await p.innerText('.b-still'),new RegExp('B'+(i+1)+' visu laiku'));
      assert.deepEqual(await cells(),await mini('.b-still'));
      await click('[data-series="A"]');
      assert.equal(await count('[data-half]'),2);
      await click(half(0));
      const before=await cells();
      assert.equal(before.length,6);
      assert.deepEqual(before,await mini(half(0)));
      assert.match(await p.innerText(half(0)),/0–10 min/);
      await click(half(1));
      assert.match(await p.innerText(half(1)),/10–20 min/);
      assert.match(await p.innerText('#bread-selection'),new RegExp('A'+(i+1)+' · Pēc pagrieziena'));
      assert.deepEqual(await cells(),before.map(c=>29-c).reverse());
      assert.deepEqual(await cells(),await mini(half(1)));
      assert.deepEqual(await oven(),initial);
    }
  });
  await run('A1 in both halves, coincident points, rejected 3 and practical decision',3,async({p,click,action,status,feedback,count,choice})=>{
    await click('[data-half="1"]');
    assert.match(await p.innerText('#bread-selection'),/A1 · Pēc pagrieziena/);
    assert.equal(await count('#bread-tray [data-cell="29"].b-lit'),1);
    await p.fill('#bread-da','3');await action('check');assert.match(await feedback(),/pirms un pēc pagrieziena/);
    await p.fill('#bread-da','2');await choice('best','equal');await choice('plan','A');await action('check');
    assert.equal(await feedback(),'Cik reižu Jānim jāgriež plāts katrā plānā?');
    assert.match(await p.innerText('[data-field=best]'),/Pareizi/);
    await choice('plan','B');await action('check');assert.match(await status(),/patstāvīgi/);
    for(const k of ['A','B'])assert.equal(await p.getAttribute('[data-dot='+k+'0r]','transform'),'translate(76 95)');
    await click('[data-dot=A0r]');await click('[data-series=B]');await click('[data-dot=B0r]');
    await click('[data-pick=B0]');assert.match(await p.innerText('.b-map'),/B1 · 228/);
    await click('[data-pick=A0]');assert.match(await p.innerText('#bread-steps'),/224 °C.*220 °C.*222 °C/s);
    await click('[data-half="0"]');assert.equal(await count('#bread-tray [data-cell="0"].b-lit'),1);
    await click('[data-half="1"]');assert.equal(await count('#bread-tray [data-cell="29"].b-lit'),1);
  });
  for (const level of [1,2,3]) await run('Latvian help, spoilers, modal tab order, retry and new round '+level,level,async({p,l,click,action,status,count,panel,key})=>{
    await panel('hint');await panel('symbols');await panel('formula');await panel('example');
    await click('[data-example="2"]');
    const example=await l('[data-detail=example]').innerText();
    assert.match(example,[null,/4 × 1/,/1338.*223.*1314.*219/s,/220,5.*218,5.*4,5.*0,5/s][level]);
    assert.match(await status(),/Izmantots mājiens/);
    if(level>1) {
      assert.doesNotMatch(await l('[data-graph=own]').ariaSnapshot(),/224 °C|lielākā novirze/);
      assert.equal(await count('[data-graph=example] .b-dot'),2);
    }
    const focus=()=>p.evaluate(()=>document.activeElement.id || document.activeElement.dataset.action);
    await action('reveal');assert.equal(await focus(),'bread-cancel');
    assert.equal(await p.innerText('#bread-question'),'Vai parādīt risinājumu?');
    await key('Escape');assert.equal(await focus(),'reveal');
    await action('reveal');await click('#bread-cancel');assert.equal(await focus(),'reveal');
    await action('reveal');await key('Tab');assert.equal(await focus(),'bread-accept');
    await key('Tab');assert.equal(await focus(),'bread-cancel');
    await key('Shift+Tab');assert.equal(await focus(),'bread-accept');
    await key('Enter');assert.equal(await count('[data-detail=solution]'),1);
    assert.match(await status(),/apskatīts/);
    await action('retry');assert.match(await status(),/apskatīts/);
    await action('new');assert.doesNotMatch(await status(),/apskatīts/);
    assert.equal(await count('[data-detail=solution]'),0);
  });
  for(const level of [2,3]) await run('Every visual aid and grid memory '+level,level,async({p,l,action,status,option,panel,piece,click,count})=>{
    await piece(2);await p.fill('#bread-mean','221,5');await p.fill('#bread-da','0,6');
    await panel('visual');
    const initial=await status();
    for(const k of ['numbers','color','steps','band','plot',...(level===3?['animate']:[])]) {
      await option(k);await option(k);
      assert.equal(await p.inputValue('#bread-mean'),'221,5');
      assert.equal(await p.inputValue('#bread-da'),'0,6');assert.equal(await status(),initial);
    }
    await panel('hint');await panel('example');await click('[data-example="2"]');
    for(const prefix of ['main','own','example']) {
      const fine='[data-option='+prefix+'Fine]';
      await option(prefix+'Fine');await option(prefix+'Grid');
      assert.ok(await p.isDisabled(fine));assert.ok(await p.isChecked(fine));
      await option(prefix+'Grid');assert.ok(await p.isChecked(fine));
      await option(prefix+'Fine');assert.ok(!await p.isChecked(fine));
    }
    assert.equal(await count('#bread-tray [data-cell]'),30);
    assert.equal(await p.inputValue('#bread-mean'),'221,5');
    await action('games');await click('[data-start="'+level+'"]');
    assert.match(await p.innerText('#bread-selection'),/A3/);
    assert.equal(await p.inputValue('#bread-da'),'0,6');
  });
  for (const level of [2,3]) await run('24 transitions, C(3), assisted success and all-220 '+level,level,async({p,action,l,click,count,choice,reveal,panel,status})=>{
    const history=[];
    for(let i=0;i<25;i++){
      const values=await l('#bread-tray [data-cell] text').allTextContents();
      assert.equal(values.length,30);
      const signature=values.join(',');
      assert.ok(!history.slice(-10).includes(signature));history.push(signature);
      if(i===4) {
        assert.equal(values[0],'223');await reveal();
        const text=await p.innerText('[data-detail=solution]');
        assert.match(text,level===2?/D\(A\).*2 °C.*D\(B\).*0 °C/s:/D\(A\).*1 °C.*D\(B\).*0 °C/s);
        await action('retry');await p.fill('#bread-da',level===2?'2':'1');
        if(level===2)await p.fill('#bread-db','0');else await choice('plan','B');
        await choice('best','B');await action('check');assert.match(await status(),/apskatīts/);
      }
      if(i===12) {
        assert.ok(values.every(t=>t==='220'));await panel('hint');
        await p.fill('#bread-da','0');
        if(level===2)await p.fill('#bread-db','0');else await choice('plan','B');
        await choice('best',level===2?'A':'equal');await action('check');
        assert.match(await status(),/ar mājienu/);
        assert.equal(await count('[data-dot][aria-label*="220 °C"]'),10);
        for(let n=0;n<5;n++)for(const k of ['A','B']) {
          await click('[data-pick='+k+n+']');assert.ok((await p.innerText('#bread-selection')).includes(k+(n+1)));
        }
      }
      await action('new');assert.equal(await count('[data-dot]'),0);
    }
  });
  await run('Mobile touch, hidden graph, reduced motion, theme, level & focus restoration',0,async({p,l,click,action,count})=>{
    await p.tap('#open-games');await p.tap('[data-start="3"]');await p.tap('[data-mood="2"]');
    await p.tap('[data-action="turnView"]');await p.tap('[data-tab="tray"]');await p.tap('[data-half="1"]');
    assert.equal(await p.evaluate(()=>document.querySelector('.b-pans').getAnimations().length),0);
    await p.tap('[data-piece="2"]');await p.fill('#bread-mean','219');
    await p.tap('[data-tab=plot]');assert.ok(await p.isVisible('[data-dot=A2p]'));
    await p.tap('#exercise-theme');await p.tap('[data-tab=tray]');assert.equal(await p.inputValue('#bread-mean'),'219');
    await action('games');await p.waitForSelector('[data-start="3"]');assert.equal(await p.evaluate(()=>document.activeElement.dataset.start),'3');
    await action('back');await p.waitForSelector('#open-games');assert.equal(await p.evaluate(()=>document.activeElement.id),'open-games');
    await p.tap('#open-games');await p.tap('[data-start="3"]');assert.equal(await p.inputValue('#bread-mean'),'219');
    await p.reload();await p.waitForSelector('[data-mood="2"][aria-pressed=true]');
    assert.equal(await p.inputValue('#bread-mean'),'219'); // P4 restores the worksheet and the selected tin.
  },{viewport:{width:375,height:812},hasTouch:true,reducedMotion:'reduce'});
  await run('Help history after winning, frozen oven, animation & comparison protections',3,async({p,l,panel,action,click,choice,status,count})=>{
    const temp=()=>l('#bread-tray [data-cell] text').allTextContents();
    const before=await temp();
    await click('[data-half="1"]');
    assert.equal(await p.evaluate(()=>document.querySelector('.b-pans').getAnimations().length),1);
    assert.deepEqual(await temp(),before);
    await panel('hint');await action('retry');assert.match(await status(),/mājiens/);
    await p.fill('#bread-da','2,0');await choice('best','equal');await choice('plan','B');await action('check');
    assert.match(await status(),/ar mājienu/);
    await panel('solution');assert.match(await p.innerText('[data-detail=solution]'),/\/ 12 = 222 °C/);
    await action('return');assert.equal(await count('[data-detail=solution][open]'),0);
  },{reducedMotion:'no-preference'});
  await run('First-level hint, confirmation, ids and restored independent win',1,async({p,panel,action,place,piece,status,count,reveal})=>{
    await panel('hint');assert.match(await p.innerText('[data-detail=hint]'),/Brīvas sešas/);
    for(const i of [2,3]){await piece(i);await action('table')}
    for(const i of [2,3,4]){await piece(i);await action('turn');await place(2*(i-2),2)}
    assert.match(await status(),/ar mājienu/);
    await reveal();assert.match(await status(),/ar mājienu.*Atrasts 1 no 2/);
    assert.equal(await count('[data-detail=solution] svg'),2);
    await action('new');assert.equal(await count('[data-detail=solution]'),0);
  });
  await run('5 families and original #05 #06; collapsed menu, motion off and session erase',0,async({p,click,action,start,count})=>{
    for(const key of ['hyperbola','polynomial','rational','linear','parabola']) {
      await click('.family-picker [value='+key+']');
      assert.equal(await p.getAttribute('main','data-family'),key);
    }
    for (const key of ['guess','basket']) {
      await p.goto(url+'#prasme=quadratic.'+key);
      await p.waitForSelector('#'+key+'-title');
    }
    await p.goto(url+'#prasme=rational.trip');await p.waitForSelector('main.story-compact');
    await click('#open-games');await start(3);await click('[data-mood="2"]');await action('turnView');await click('#exercise-menu');
    await p.selectOption('#motion','off');await click('[data-half="1"]');
    assert.equal(await p.evaluate(()=>document.querySelector('.b-pans').getAnimations().length),0);
    await action('games');await action('back');await p.waitForSelector('#open-games');assert.equal(await p.getAttribute('#exercise-menu','aria-expanded'),'false');
    p.once('dialog',d=>d.accept());await p.evaluate(()=>clearLearningData());
    await click('#open-games');assert.equal(await p.innerText('[data-start="3"]'),'Sākt');
  });
 }finally {await browser.close()}
 assert.deepEqual(failures,[]);
})().catch(e=>{console.error(e);process.exitCode=1});
