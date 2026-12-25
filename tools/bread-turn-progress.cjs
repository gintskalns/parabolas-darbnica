// Recompute each answer from six visible tiles. No access to game state is required.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const url=require('node:url').pathToFileURL(require('node:path').resolve('index.html')).href+'?skats=';
const errors=[];
async function run(browser,width){
  const p=await browser.newPage({offline:true,colorScheme:width===375?'dark':'light',viewport:{width,height:900},hasTouch:true,reducedMotion:'reduce'});
  p.on('pageerror',err=>errors.push(err.message));
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  p.setDefaultTimeout(4500);
  const c=q=>p.click(q);
  const shot=async(tag,q='.turn-card')=>p.locator(q).screenshot({path:'checks/turn-'+width+'-'+tag+'.png',animations:'disabled'});
  const check=async()=>{
    const problems=await p.evaluate(()=>{
      const bad=[...document.querySelectorAll('.mean-log,.turn-guesses,.mean-goal,.mean-award,.goal-count,.mean-history,.bt-labels div,.bl-notes,.bl-quote,.bl-topics button')].filter(e=>e.clientWidth&&e.clientWidth+2<e.scrollWidth).map(e=>[e.className,e.textContent.slice(0,40),e.clientWidth,e.scrollWidth]);
      if(document.documentElement.scrollWidth>innerWidth)bad.push('page');
      return bad;
    });
    assert.deepEqual(problems,[]);
  };
  await p.goto(url+'plats');
  await p.waitForSelector('.mean-goal');
  await shot('start');await check();
  // Preserve a prior prediction for an unfinished form when the rest unlock.
  await c('.turn-head [data-action=turnView]');await p.fill('#bread-mean','215');
  await p.fill('#bread-notes','Mani pieraksti');await c('.turn-back [data-action=turnView]');
  const play=async mode=>p.evaluate(mode=>{
    const one=q=>document.querySelector(q),all=q=>[...document.querySelectorAll(q)];
    const expect=(ok,what)=>{if(!ok)throw Error(what+' '+one('#turn-question')?.innerText)};
    const click=q=>{const el=one(q);expect(el,q);el.dispatchEvent(new MouseEvent('click',{bubbles:true}))};
    const num=n=>click('#klaips-lab [data-num="'+n+'"]');
    const select=id=>{
      click('[data-series="'+id[0]+'"]');
      click('#bread-tray [data-piece="'+(Number(id[1])-1)+'"]');
      if(id[0]==='A')click('[data-half="0"]');
      expect(one('#turn-question .tag').textContent===id,'selected '+id);
    };
    const tally=(a,b)=>{
      const got=all('.goal-count b').map(e=>parseInt(e.textContent,10)).join();
      expect(got===[a,b].join(),'expected '+[a,b]+' got '+got);
    };
    const wrong=n=>all('#klaips-lab [data-num]').find(el=>+el.dataset.num!==n).click();
    const half=(miss=false,finish=true)=>{
      const vals=all('.turn-sources button').map(e=>Number(e.textContent));
      expect(vals.length===6,'readings');
      const mean=vals.reduce((a,b)=>a+b)/6;
      if(one('[data-cmd=rest]'))click('[data-cmd=rest]');else for(let k=0;k<6;k++)num(k);
      if(miss)wrong(mean);
      if(finish)num(mean);
      return mean;
    };
    const solve=(id,miss=-1)=>{
      select(id);
      const a=half(miss===0);
      if(id.startsWith('A')){
        click('[data-action=otherHalf]');
        const b=half(miss===1);
        if(miss===2)wrong((a+b)/2);
        num((a+b)/2);
      }
    };
    if(mode==='known'){solve('B1');solve('B2');solve('B3');tally(0,0);return}
    if(mode==='streak'){
      tally(0,0);
      select('B1');half(true,false);tally(0,0);
      solve('A1');tally(1,1);
      solve('A2');tally(2,2);
      solve('A3');
      expect(one('.mean-award')?.innerText.includes('3 formas pēc kārtas'),'3 in a row');
      expect(one('.mean-history summary').textContent.includes('Spēle 7'),'7 auto');
    }else if(mode==='total'){
      tally(0,0);
      solve('B1');solve('B2');tally(2,2);
      select('A3');half();tally(2,2);
      click('[data-action=otherHalf]');half(true);tally(2,0);
      const a=all('.turn-work b').map(e=>Number(e.textContent.split('= ')[1].split(' ')[0]));
      num((a[0]+a[1])/2);tally(2,0);
      solve('B3');solve('A1');tally(4,2);
      solve('A2',2);tally(4,0);
      solve('B4');
      expect(one('.mean-award')?.innerText.includes('5 formas kopā'),'five total');
      const summary=one('.mean-history summary').textContent;
      expect(summary.includes('Uzreiz 5')&&summary.includes('labojuma 2')&&summary.includes('Spēle 3'),'statistics '+summary);
    }else{
      solve('A1',0);tally(0,0);solve('A2',1);tally(0,0);
      solve('A3',2);tally(0,0);solve('B3',0);tally(0,0);
      expect(one('.mean-history summary').textContent.includes('labojuma 4'),'corrected');
    }
  },mode);
  await play('streak');
  await c('.mean-history>summary');await check();
  assert.equal(await p.locator('.mean-log li').count(),10);
  assert.match(await p.innerText('.mean-log'),/→ ◆/);
  await shot('streak');
  await c('#klaips-lab [data-action=turnView]');
  await check();
  assert.equal(await p.inputValue('#bread-notes'),'Mani pieraksti');
  assert.ok(await p.isHidden('#bread-mean'));
  await c('[data-detail=mywork] summary');
  assert.equal(await p.innerText('[data-pick="B0p"]'),'215');
  assert.equal(await p.locator('[data-graph=main] [data-pick]:not([data-pick$=p])').count(),10);
  assert.equal(await p.locator('[data-graph=main] [data-dot$=r]').count(),10);
  assert.match(await p.innerText('#bread-status'),/Uzvaras 0/);
  assert.equal(await p.inputValue('[data-field=A] input'),'');
  // The earned means do not choose a plan or credit a solution.
  for(const a of ['A','B']){await p.fill('[data-field='+a+'] input','2');await c('[data-action=judge]')}
  await c('[data-action=judge][value=equal]');await c('[data-action=judge][value=B]');
  assert.match(await p.innerText('#bread-feedback'),/Pareizi! Atrisināts patstāvīgi/);
  assert.match(await p.innerText('#bread-status'),/Uzvaras 1/);
  assert.equal(await p.locator('[data-action=judge]').count(),0);assert.match(await p.innerText('#bread-status'),/Uzvaras 1/);
  await c('.turn-back [data-action=turnView]');await c('[data-series=B]');
  assert.match(await p.innerText('#turn-question'),/Spēle atklāja/);
  await c('[data-detail=more]>summary');
  await c('[data-action=retry]');
  await play('known'); // Previously displayed forms must not unlock this retry.
  await c('[data-detail=more]>summary');await c('[data-action=new]');await c('#bread-accept');await play('total');
  await c('.mean-history>summary');await check();
  assert.equal(await p.locator('.mean-log-body>details').count(),2);
  assert.match(await p.innerText('.mean-log-body>strong'),/2$/);
  await shot('total');
  await c('[data-detail=more]>summary');await c('[data-action=new]');await c('#bread-accept');await play('corrections');
  assert.equal(await p.locator('.mean-log-body>details').count(),3);
  await p.goto(url+'vienmeriba');await p.waitForSelector('.mean-goal');await check();
  await p.goto(url+'lab');await p.waitForSelector('.bl-plot');
  assert.equal(await p.locator('[data-roll] .bl-quote:visible').count(),5);
  const initial=await p.locator('.bl-quote').allTextContents();
  for(const [j,key] of ['speed','shift','steam','vent'].entries()){
    await c('[data-topic="'+j+'"]');
    assert.equal(await p.locator('[data-note='+key+'] p').count(),2);
    await check();
    if(j===0){
      await p.press('#bl-range-0','End');
      assert.notDeepEqual(await p.locator('.bl-quote').allTextContents(),initial);
      assert.match(await p.innerText('.bl-notes'),/2 °C/);
      await p.press('#bl-range-0','Home');
    }
    if(j===2){
      await p.press('#bl-range-0','End');
      assert.match(await p.innerText('.bl-notes'),/4 min.*par īsu.*par vēlu/);
      await p.press('#bl-range-0','Home');
      assert.match(await p.innerText('.bl-notes'),/16 min.*par ilgu/);
    }
    if(j===3){
      await p.press('#bl-range-0','Home');assert.match(await p.innerText('.bl-notes'),/16 min.*sausa/);
      await p.press('#bl-range-0','End');assert.match(await p.innerText('.bl-notes'),/0 min.*mīksta/);
    }
  }
  await c('[data-bl=back]');await c('.bt-notes summary');await shot('notes','.bt');await check();
  assert.equal(await p.locator('.bt-notes .bl-notes p:visible').count(),6);
  assert.equal(await p.locator('.bt-labels .bl-quote:visible').count(),5);
  await p.close();console.log('PASS '+width+'px: 3 consecutive, 5 total, corrections, auto graph, history, levels 2/3, notes and quotes');
}
(async()=>{
  const browser=await chromium.launch();
  try{for(const width of [1200,375,320,768])await run(browser,width);assert.deepEqual(errors,[])}
  finally{await browser.close()}
})().catch(err=>{console.error(err,errors);process.exitCode=1});
