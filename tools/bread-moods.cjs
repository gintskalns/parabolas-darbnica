// Run with node tools/bread-moods.cjs and Playwright installed.
// Keep this separate from the learner's profile and from the original preview.
const assert=require('node:assert/strict');
const path=require('node:path');
const url=require('node:url').pathToFileURL(path.resolve(__dirname,'../index.html')).href;
const {chromium}=require('playwright');
const errors=[];
const mode=i=>'[data-mood="'+i+'"]';
const action=k=>'#bread-game [data-action="'+k+'"]';

async function open(browser,width=1200,theme='light',font=100){
  const p=await browser.newPage({offline:true,colorScheme:theme,viewport:{width,height:960},hasTouch:true,reducedMotion:'reduce'});
  p.on('pageerror',err=>errors.push(String(err)));
  p.on('request',req=>{if(/^https?:/.test(req.url()))errors.push(req.url())});
  p.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text().slice(0,200))});
  p.setDefaultTimeout(4000);
  await p.goto(url+'?skats=klaips');
  await p.click(mode(1));
  await p.evaluate(size=>document.documentElement.style.fontSize=size+'%',font);
  assert.equal(await p.innerText('#bread-title'),'Lēmums');
  assert.equal(await p.getAttribute(mode(1),'aria-pressed'),'true');
  return p;
}

async function checkRounds(browser){
  const p=await open(browser);
  // Fixed expectations for A before turning, A after both halves and stationary B.
  const a=[224,216,218,220,222],b=[222,220,218,220,220];
  const c=[222,218,218,220,222],d=[221,219,219,220,221];
  const e=[224,216,216,220,224],flat=[220,220,220,220,220];
  const flip=([a,b,c,d,e])=>[b,a,e,d,c];
  const reverse=v=>v.slice().reverse();
  const maps=[];
  for(const [x,y,z] of [[a,c,b],[c,d,flat],[e,c,flat]]){
    maps.push([x,y,z],[flip(x),flip(y),reverse(flip(reverse(z)))],
      [flip(reverse(z)),flip(y),reverse(flip(x))],[reverse(z),y,reverse(x)]);
  }
  maps.push([flat,flat,flat]);
  let tests=0;
  for(const [round,rows] of maps.entries()){
    if(round)await p.click(action('new'));
    for(const [i,row] of rows.entries()){
      // The former three plan buttons have been retired. Check the same 351
      // combinations via the original model and test the eight new UI cards separately.
      const observed=await p.evaluate(({round,i})=>{
        const base=breadMoods.temperatures(breadMath.compare(breadMath.maps[round],3),i);
        return Array.from({length:9},(_,j)=>{
          const values=base.map(t=>t+j-4);
          const zones=values.map(breadMoods.zone);
          const count=zones.filter(z=>z==='in').length;
          return {values,zones,count,distance:Math.max(...values.map(t=>Math.abs(t-220))),
            success:count===5,low:Math.min(...values),high:Math.max(...values)};
        });
      },{round,i});
      for(const [j,out] of observed.entries()){
        const values=row.map(t=>t+j-4);
        const zones=values.map(t=>t<218?'cold':t>222?'hot':'in');
        const count=zones.filter(z=>z==='in').length;
        assert.deepEqual(out,{values,zones,count,distance:Math.max(...values.map(t=>Math.abs(t-220))),
          success:count===5,low:Math.min(...values),high:Math.max(...values)},[round,i,j].join('/'));
        tests++;
      }
    }
  }
  await p.close();
  console.log('PASS',tests,'round, plan and regulator combinations');
}

async function controls(browser){
  const p=await open(browser);
  await p.click(mode(0));
  const select=async(a,i)=>p.click('[data-case="'+a+'"]'+(i===undefined?'':'[data-i="'+i+'"]'));
  assert.equal(await p.locator('#rg-knob').count(),0);
  await select('mark',3);
  await p.press('#mk-adjust','Home');await select('mark',0);
  await p.press('#mk-adjust','End');await select('mark',1);
  await select('minus');await select('minus');await select('mark',2);
  await select('continue');await select('undo',4);await select('undo',-4);
  await select('right');await select('right');await select('check');
  await select('repair');
  const knob=p.locator('#rg-knob');
  await knob.press('Home');
  for(const [i,k] of [0,0,1,1,2,2,3,3,4,5,5,6,6,7,7,8,8].entries()){
    assert.equal(await knob.inputValue(),String(212+i));
    assert.equal(await p.getAttribute('#rg-big','data-face'),String(k));
    assert.equal(await p.getAttribute('[data-k="'+k+'"]','aria-pressed'),'true');
    await knob.press('ArrowRight');
  }
  assert.equal(await p.locator('[data-step="1"]').isDisabled(),true);
  await p.tap('[data-k="2"]');
  await p.tap('[data-step="1"]');
  assert.equal(await knob.inputValue(),'217');
  await p.click(mode(1));
  const heat=p.locator('#rd-heat');
  await heat.press('Home');
  await p.click('[data-five=hint]');
  assert.match(await p.innerText('#bf-tip'),/Savieto kreiso mezglu/);
  await p.click(mode(2));
  await p.click(action('turnView'));
  // A hint in step 1 stays on that card. It cannot lower another tab's score.
  assert.doesNotMatch(await p.innerText('#bread-status'),/Izmantots/);
  await p.fill('#bread-mean','223');
  await p.click(mode(1));
  assert.equal(await heat.inputValue(),'-4');
  await p.click(action('games'));await p.click('[data-start="3"]');
  assert.equal(await heat.inputValue(),'-4');
  assert.equal(await p.getAttribute('[data-five=hint]','aria-expanded'),'true');
  await p.click(mode(0));await p.click('.materials summary');await p.click('.materials [data-case=repair]');assert.equal(await knob.inputValue(),'217');
  await p.click(mode(1));await p.click(action('resetExperiment'));
  assert.equal(await heat.inputValue(),'0');
  await p.click(mode(2));
  assert.equal(await p.inputValue('#bread-mean'),'223');
  await p.fill('#bread-da','2');
  await p.click('[data-choice="best"][value="equal"]');
  await p.click('[data-choice="plan"][value="B"]');
  await p.click(action('check'));
  assert.match(await p.innerText('#bread-status'),/patstāvīgi/);
  assert.equal(await p.getAttribute('.ov-result .ov-stars','aria-label'),'3 no 3 zvaigznēm');
  await p.close();
  console.log('PASS 17 temperatures, touch, keyboard, hints, view switching, reset and original grading');
}

async function layout(browser){
  for(const w of [320,375,500,680,768,1280])for(const zoom of [100,150]){
    const p=await open(browser,w,zoom===100?'light':'dark',zoom);
    for(const view of [1,0]){
      await p.tap(mode(view));
      const issues=await p.evaluate(()=>{
        const nodes=[...document.querySelectorAll('#bread-game,#gradi-rausi,.rg-gallery,.rg-loaf,.rg-slide,.rg-brief, #bread-game button')];
        const issues=nodes.filter(n=>n.scrollWidth>n.clientWidth+1).map(n=>n.className||n.textContent);
        if(document.documentElement.scrollWidth>innerWidth)issues.push('page');
        return issues;
      });
      assert.deepEqual(issues,[],[w,zoom,view,...issues].join(','));
    }
    await p.close();
  }
  console.log('PASS both views, 12 viewport, theme and text-size combinations');
}

(async()=>{
  const browser=await chromium.launch();
  try{
    await checkRounds(browser);
    await controls(browser);
    await layout(browser);
    assert.deepEqual(errors,[]);
  }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
