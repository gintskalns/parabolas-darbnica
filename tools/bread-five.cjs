// Run with Node and Playwright installed. No network or saved user profile.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs');
const url=require('node:url').pathToFileURL(path.resolve(__dirname,'../index.html')).href;
const out=path.resolve(process.argv[2]||'checks/five');
fs.mkdirSync(out,{recursive:true});fs.mkdirSync('clarity',{recursive:true});
const errors=[];
const names=['Pipars','Poga','Magone','Ūsa','Rūdis'];
const cmd=k=>'[data-five="'+k+'"]',loaf=i=>'[data-loaf="'+i+'"]';
async function run(browser,w,theme,mode){
  const reduced=theme==='dark';
  const p=await browser.newPage({offline:true,colorScheme:theme,viewport:{width:w,height:w===375?812:960},
    hasTouch:mode==='touch',reducedMotion:reduced?'reduce':'no-preference'});
  p.on('pageerror',e=>errors.push(e.message));
  p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())});
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  p.setDefaultTimeout(7500);
  await p.goto(url+'?skats=klaips');await p.click('[data-mood="1"]');
  await p.clock.install();
  assert.equal(await p.getAttribute('html','data-theme'),theme);
  const five=p.locator('.bf');
  const phase=()=>five.getAttribute('data-phase');
  const key=k=>p.keyboard.press(k);
  const hit=async sel=>{
    if(mode==='touch')return p.tap(sel);
    if(mode==='mouse')return p.click(sel);
    for(let n=0;n<45;n++){
      if(await p.evaluate(s=>document.activeElement.matches(s),sel))return key('Enter');
      await key('Tab');
    }
    throw Error('Could not tab to '+sel);
  };
  const button=k=>hit(cmd(k));
  async function check(stage){
    assert.equal(await phase(),stage);
    const issues=await five.evaluate(root=>{
      const all=s=>[...root.querySelectorAll(s)];
      const issues=[];
      if(document.documentElement.scrollWidth>innerWidth+1)issues.push('page');
      for(const s of ['.rg-loaf','.bf-piece','.bf-tin','.bf-actions button','.bf-talk']){
        const boxes=all(s).filter(a=>a.offsetWidth).map(n=>n.getBoundingClientRect());
        for(const [i,b] of boxes.entries()){
          if(b.x<0||b.right>innerWidth+1)issues.push(s+' outside page');
          for(const a of boxes.slice(0,i)){
            if(Math.min(a.right,b.right)-Math.max(a.left,b.left)>1 &&
               Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>1)issues.push(s+' overlap');
          }
        }
      }
      for(const n of all('.rg-loaf,.bf-talk,.bf-piece,.bf-actions button,.bf-slice-title,.bf-cut')){
        if(n.scrollWidth>n.clientWidth+1)issues.push(n.className+' overflow');
      }
      // Test actual text boxes as well as the surrounding grid. The fixed numbers
      // must stay readable above and below each moving character.
      for(const cell of all('.bf-grid span')){
        const text=document.createRange();
        text.selectNodeContents(cell);
        const a=text.getBoundingClientRect();
        for(const rider of all('.bf-rider')){
          const b=rider.getBoundingClientRect();
          if(a.left<b.right&&b.left<a.right&&a.top<b.bottom&&b.top<a.bottom)
            issues.push('reading '+cell.textContent+' covered by '+rider.textContent);
        }
      }
      return issues;
    });
    assert.deepEqual(issues,[],[stage,w,theme,...issues].join(' '));
    if(await p.locator('.bf .rg-loaf').count())assert.deepEqual(await p.locator('.bf .rg-loaf > span').allInnerTexts(),names);
    assert.doesNotMatch(await five.innerText(),/\b[AB][1-5]\b/);
    await p.locator('.b-tasting').screenshot({path:path.join(out,w+'-'+theme+'-'+stage+'.png')});
  }
  await check('rope');
  assert.equal(await p.locator('.rd-cord').isVisible(),true);
  if(mode==='mouse'){
    const bar=p.locator('.rd-scale');
    await bar.scrollIntoViewIfNeeded();
    const {x,y,width,height}=await p.locator('.rd-track').boundingBox();
    await p.mouse.move(x+width/2,y+height/2);
    await p.mouse.down();
    await p.mouse.move(x+width*3/8,y+height/2,{steps:5});
    await p.mouse.up();
    assert.match(await p.innerText('.rd-reply'),/4 °C/);
    await p.mouse.move(x+width*3/8,y+height/2);await p.mouse.down();
    await p.mouse.move(x+width*5/8,y+height/2,{steps:7});await p.mouse.up();
  }else if(mode==='touch'){
    for(let i=0;i<6;i++)await hit(i<2?'[data-rd=minus]':'[data-rd=plus]');
  }else{
    await p.focus('.rd-scale');
    for(let i=0;i<6;i++)await key(i<2?'ArrowLeft':'ArrowRight');
  }
  assert.equal(await p.locator('.bf-ok').count(),2);
  assert.match(await p.innerText('.rd-reply'),/4 °C/);
  await check('rope');
  await hit('[data-rd=change][data-proof-choice="1"]');
  assert.equal(await p.isVisible('[data-rd=continue]'),false);
  await hit('[data-rd=change][data-proof-choice="2"]');
  await hit('[data-rd=enough][data-proof-choice="2"]');
  assert.match(await five.innerText(),/Pierādīts/);
  await check('rope');
  await hit('[data-rd=continue]');
  await check('wind');
  await button('wind2');
  await button('showSteam');
  await check('steam');
  for(let i=0;i<4;i++)await p.press('[data-pin=vent]','ArrowLeft');
  await button('steamRun');await button('steamEnd');
  await button('showLevers');
  await check('lever');
  await hit('.lv-guide summary');
  await button('key2');
  await p.locator('.b-tasting').screenshot({path:path.join(out,w+'-'+theme+'-selection.png')});
  await button('key0');
  // Use native buttons and the two real sliders. No DOM state injection.
  async function dial(id,steps){
    const sel='[data-dial="'+id+'"]';
    if(mode==='keyboard'){
      for(let j=0;j<20&&!await p.locator(sel).evaluate(el=>el===document.activeElement);j++)await key('Tab');
      assert.ok(await p.locator(sel).evaluate(el=>el===document.activeElement));
      for(let i=0;i<Math.abs(steps);i++)await key(steps<0?'ArrowLeft':'ArrowRight');
    }else{
      const box=await p.locator(sel).boundingBox(),x=box.x+box.width/2+steps*(box.width-16)/8,y=box.y+box.height/2;
      if(mode==='touch')await p.touchscreen.tap(x,y);
      else await p.mouse.click(x,y);
    }
    assert.equal(await p.inputValue(sel),String(steps));
  }
  await dial('all',2);await dial('pair',-4);
  for(const snapshot of [await five.innerText(),await five.ariaSnapshot()]){
    // The worked help example describes a different temperature (217).
    assert.doesNotMatch(snapshot,/= (222|218|220)|Smaida|Līdzsvars|Par karstu —|Par vēsu —|222°|218°|220°/i);
  }
  assert.equal(await p.locator('.lv-tray svg').count(),0);
  assert.deepEqual(await p.locator('.lv-eq').allTextContents(),['224 + 2 − 4 = ?','216 + 2 = ?','218 + 2 = ?','220 + 2 = ?','222 + 2 − 4 = ?']);
  assert.ok(await p.locator('.lv-eq').evaluateAll(nodes=>nodes.every(el=>el.scrollWidth<=el.clientWidth+1)));
  if(w===375)for(const sel of ['.lv-tray','[data-dial=all]','[data-dial=pair]',cmd('bake')]){
    const rect=await p.locator(sel).boundingBox();assert.ok(rect.y>=0&&rect.y+rect.height<=812,sel);
  }
  await check('lever');
  await p.locator('.b-tasting').screenshot({path:path.join(out,w+'-'+theme+'-before-bake.png')});
  await button('bake');
  assert.match(await p.innerText('.lv-note'),/Visi pieci smaida/);
  await p.locator('.b-tasting').screenshot({path:path.join(out,w+'-'+theme+'-baked.png')});
  await button('zero');
  await check('turn');
  const grid=()=>p.locator('.bf-grid span').allInnerTexts();
  const fixed=await grid();
  assert.equal(fixed.length,30);
  await button('rotate');
  assert.deepEqual(await grid(),fixed);
  if(reduced)assert.equal(await p.locator('.bf-pans').evaluate(n=>n.getAnimations().length),0);
  else await p.locator('.bf-pans').evaluate(n=>Promise.all(n.getAnimations().map(a=>a.finished)));
  assert.equal(await p.locator('.bf .rg-loaf[data-region=in]').count(),5);
  await check('smiles');
  await button('offer');
  await check('offer');
  if(mode==='mouse'){
    await button('choose');await hit(loaf(1));
    assert.match(await five.innerText(),/Es taču teicu/);
    await hit(loaf(0));
  }else{
    await button('serve');
    assert.match(await five.innerText(),/Pircējs pagaršoja/);
  }
  assert.match(await five.innerText(),/Vai ir vēl kāds/);
  await check('cut');
  await hit(loaf(2));
  assert.match(await five.innerText(),/11 °C/);
  await hit(loaf(4));
  await button('sliceTurn');
  assert.equal(await p.locator('.bf-quiz').count(),1);
  assert.match(await p.innerText('.bf-slice-title'),/Magone/);
  await hit(loaf(4));assert.equal(await p.locator('.bf-quiz').count(),0);
  assert.match(await five.innerText(),/pieauga par 2 °C/);
  assert.match(await five.innerText(),/3,5 °C/);
  await button('returnHidden');
  assert.match(await five.innerText(),/Kas mainījās visvairāk/);
  await hit(loaf(0));
  assert.match(await five.innerText(),/13 °C → 3 °C/);
  assert.match(await five.innerText(),/223 °C vēl ir ārpus/);
  await check('compare');
  await button('same');
  assert.match(await five.innerText(),/10 °C/);
  await button('avg');
  assert.equal(await p.locator('[data-mood="1"][data-done]').count(),0);
  await button('ends');
  assert.equal(await p.locator('.bf-finish').count(),1);
  assert.equal(await p.locator('[data-mood="1"][data-done]').count(),1);
  assert.equal(await p.evaluate(()=>JSON.parse(sessionStorage.getItem('klaips.parts.v1'))[3]),true);
  await p.locator('.b-tasting').screenshot({path:path.join(out,w+'-'+theme+'-finish.png')});
  await p.close();
  console.log('PASS',mode,w,theme,'five rounds, gaps, layout, names, motion, bite or deliberate cut');
}
async function allCards(browser){
  const p=await browser.newPage({offline:true,reducedMotion:'reduce'});
  p.setDefaultTimeout(5000);
  p.on('pageerror',e=>errors.push(e.message));
  p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())});
  await p.goto(url+'?skats=klaips');await p.click('[data-mood="1"]');
  const act=k=>p.click(cmd(k));
  for(let n=0;n<8;n++){
    if(n)await p.click('[data-action="new"]');
    const card=await p.evaluate(i=>breadFive.deck[i],n);
    const target=card.start.tins.map(t=>t.before.avg);
    const game=p.locator('.bf');
    await p.press('#rd-heat','Home');
    for(let i=-4;i<=4;i++){
      if(i>-4)await p.press('#rd-heat','ArrowRight');
      assert.deepEqual(await p.locator('.rd-shelf strong').allInnerTexts(),target.map(v=>v+i+'°'));
      assert.ok(target.some(v=>Math.abs(v+i-220)>2));
      if(i===-2)assert.equal(await p.innerText('.rd-high'),'222°');
      if(i===2)assert.equal(await p.innerText('.rd-low'),'218°');
    }
    assert.match(await p.innerText('.rd-math'),/= 8 °C/);
    await p.click('[data-rd=change][data-proof-choice="2"]');await p.click('[data-rd=enough][data-proof-choice="2"]');
    assert.match(await game.innerText(),/Pierādīts/);
    await p.click('[data-rd=continue]');
    await act(n%2?'wind3':'wind2');
    const shift=[0,-2,1,2,-1,3,-3,0][n];
    for(let i=0;i<Math.abs(shift);i++)await p.press('#bw-heat',shift<0?'ArrowLeft':'ArrowRight');
    await act('showSteam');
    const [begin,end]=[[0,12],[2,11],[1,11],[0,10],[1,13],[2,10],[0,14],[2,13]][n];
    for(let i=0;i<begin;i++)await p.press('[data-pin=steam]','ArrowRight');
    for(let i=end;i<16;i++)await p.press('[data-pin=vent]','ArrowLeft');
    await act('steamRun');await act('steamEnd');
    await act('showLevers');
    for(let j=0;j<3;j++){
      const pair=await p.evaluate(([i,j])=>{const state=breadLevers.create(i,breadFive.deck[i].start);state.i=j;return breadLevers.blocked(state)},[n,j]);
      if(!pair)continue;
      await act('key'+j);await act('bake');await act('bake');
      const msg=await p.innerText('.lv-note');
      assert.ok(msg.includes(names[pair.i]+' un '+names[pair.j])&&msg.includes(pair.gap+' °C')&&msg.includes('Florence'));
      if(n===0&&j===1)await p.locator('.bf').screenshot({path:'clarity/02-sviras.png'});
    }
    if(n>=2)await act('skip');
    else{
      const l=await p.evaluate(i=>{const state=breadLevers.create(i,breadFive.deck[i].start);return [state.menu.indexOf(state.good),state.k,state.s]},n);
      await act('key'+l[0]);
      await act('bake');assert.match(await p.innerText('.lv-note'),/Smaida 3 no 5.*pietrūkst/);
      for(const [dial,value] of [['all',l[1]],['pair',l[2]]]){
        for(let i=0;i<Math.abs(value);i++)await p.press('[data-dial='+dial+']',value<0?'ArrowLeft':'ArrowRight');
        assert.equal(await p.locator('.lv-cover').count(),5);
      }
      await act('lvhint');
      assert.equal(await p.locator('.lv-steps li').count(),3);
      await act('lvsolve');
      assert.equal(await p.locator('.lv-cover').count(),5);
      await act('bake');await act('zero');
    }
    await act('rotate');
    await act('offer');
    assert.deepEqual(await p.locator('.bf .rg-loaf > span').allInnerTexts(),names);
    await act('serve');
    await p.click(loaf(card.hidden[1]));
    await act('sliceTurn');
    for(let j=0;j<5;j++){
      await p.click(loaf(j));
      assert.equal(await p.locator('.bf-quiz').count(),Number(card.hidden.includes(j)));
      const t=card.lazy.tins[j];
      const message=await p.innerText('.bf-note');
      if(t.before.avg===t.after.avg)assert.match(message,/palika tāds pats/);
      else assert.match(message,/par 2 °C/);
      assert.deepEqual(await p.locator('.bf-piece strong').allInnerTexts(),
        t.after.parts.map((v,k)=>(t.before.parts[k]+'° → '+v+'°').replaceAll('.',',')));
    }
    await p.click(loaf(card.hidden[0]));
    await act('ends');
  }
  await p.close();
  console.log('PASS 8 cards, 72 settings, 40 comparisons, all blocked levers, evidence plus conclusion');
}
(async()=>{
  const browser=await chromium.launch();
  try{
    for(const [w,mode] of [[1200,'mouse'],[375,'touch'],[768,'keyboard']]){
      for(const theme of ['light','dark'])await run(browser,w,theme,mode);
    }
    await allCards(browser);
    assert.deepEqual(errors,[]);
  }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
