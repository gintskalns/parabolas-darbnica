// Offline, isolated Edge playtest. No real student journal or network requests.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const url=require('node:url').pathToFileURL(require('node:path').resolve('index.html')).href+'?skats=';
const errors=[];
async function run(browser,w,font=100){
  const dark=w===375||w===1200;
  const p=await browser.newPage({offline:true,colorScheme:dark?'dark':'light',viewport:{width:w,height:850},hasTouch:w<=375,
    reducedMotion:dark?'reduce':'no-preference'});
  p.on('pageerror',e=>errors.push(e.message));
  p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())});
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  p.setDefaultTimeout(5800);
  const c=q=>w<=375?p.tap(q):w===768?p.press(q,'Enter'):p.click(q);
  const bp=key=>c('[data-bp="'+key+'"]'),bt=key=>c('[data-bt="'+key+'"]'),bl=key=>c('[data-bl="'+key+'"]');
  const set=async n=>{
    const from=Number(await p.inputValue('[data-slide]'));
    for(let i=0;i<Math.abs(n-from);i++)await c('[data-nudge="'+Math.sign(n-from)+'"]');
    assert.equal(await p.inputValue('[data-slide]'),String(n));
  },fill=n=>p.fill('#bp-number',String(n)),text=q=>p.innerText(q);
  const shot=async label=>{
    if(label)await p.locator('.bt').screenshot({path:'checks/recipe-'+w+'-'+font+'-'+label+'.png',animations:'disabled'});
    const issues=await p.evaluate(()=>{
      const bad=[];
      if(document.documentElement.scrollWidth>innerWidth+1)bad.push('page');
      for(const e of document.querySelectorAll('.bt,.bt button,.bp-rail,.bp-paper,.bp-tray,.bp-buns>div,.bp-math,.bp-line,.bp-field,.bp-end,.bp-rail button,.bp-hint,.bl-equation,.bl-top,.bl-cue,.bt-labels div,.bt-labels,.bs-oven')){
        if(e.clientWidth>0&&e.scrollWidth>e.clientWidth+2)bad.push([e.className,e.innerText.slice(0,30),e.scrollWidth,e.clientWidth]);
      }
      const oven=document.querySelector('.bs-oven');
      if(oven){
        const edge=oven.getBoundingClientRect();
        const buns=[...oven.querySelectorAll('.bs-roll')];
        [...oven.querySelectorAll('.bt-labels .bl-quote')].forEach((el,i)=>{
          const a=el.getBoundingClientRect(),b=buns[i].getBoundingClientRect();
          if(a.top<=b.bottom||a.bottom>edge.bottom||Math.abs((a.left+a.width/2)-(b.left+b.width/2))>8)bad.push('shelf '+i);
        });
      }
      return bad;
    });
    assert.deepEqual(issues,[],w+' '+font+' '+label+' '+JSON.stringify(issues));
  };
  const submit=async(success=true)=>{
    await bp('check');
    assert.equal(await p.getAttribute('#bp-message','data-correct'),String(success),await text('#bp-message'));
    if(success)await bp('next');
  };
  await p.goto(url+'formulas');await p.waitForSelector('.bp-head');
  await p.evaluate(size=>document.documentElement.style.fontSize=size+'%',font);
  await shot('direct');await bp('back');await shot('oven');
  if(w<=375){
    await c('[data-bubble="2"]');assert.match(await text('.bt-selected'),/Magone.*Nevienu/);
    await c('[data-bubble="4"]');assert.match(await text('.bt-selected'),/Rūdis/);
  }
  // Check a recipe with quarter degrees on the tightest screens.
  if(w<=375){
    await p.selectOption('.bt-order select','1');
    await p.press('#bt-speed','ArrowRight');await shot('quarters');
    await p.selectOption('.bt-order select','0');
  }
  await bt('formulas');await submit(false);await set(1);await fill(5);await submit(false);
  assert.equal(await p.locator('[data-bp=next],[data-forward]').count(),0);
  await fill(6);await p.press('#bp-number','Enter');
  assert.equal(await p.getAttribute('#bp-message','data-correct'),'true');
  assert.match(await text('#bp-message'),/Pareizi aprēķināji!.*6 °C[\s\S]*4 °C/);
  assert.equal(await p.locator('#bp-message').evaluate(e=>getComputedStyle(e).color),'rgb(7, 91, 49)');
  assert.match(await text('.bp-math'),/0,25\) = 6 °C/);
  assert.match(await text('[data-bp=next]'),/Tālāk ar 50 %/);
  assert.equal(await p.inputValue('[data-slide=speed]'),'1');
  await shot('correct6');
  await bp('back');await bt('formulas');
  assert.equal(await p.inputValue('#bp-number'),'6');
  if(w===768)await c('[data-forward]');else await bp('next');
  assert.match(await text('.bp-paper h4'),/siltumu/);
  assert.match(await text('.bp-receipt'),/50 %/);
  assert.equal(await p.getAttribute('[data-edit="1"]','aria-current'),'step');
  await shot('after6');
  await c('[data-edit="0"]');assert.equal(await p.inputValue('#bp-number'),'');
  await set(1);await fill(6);await bp('check');await set(3);
  assert.equal(await p.locator('[data-bp=next],[data-forward]').count(),0);
  await set(2);await fill('3,5');await submit(false);await fill(4);await shot('fan');
  await submit();await shot('heat');assert.match(await text('.bp-tray'),/224°/);await set(0);await submit(false);
  await set(-2);await submit();await shot('vent');
  await fill(12.5);await submit(false);await fill(14);await submit(false);
  await fill(12);await p.press('#bp-number','Enter');await bp('next');
  await shot('steam');await set(2);await fill(10);await bp('check');
  assert.equal(await p.getAttribute('#bp-message','data-correct'),'true');
  assert.match(await text('[data-bp=next]'),/Sākt 1\. minūtē/);
  await shot('correct10');await bp('next');
  assert.match(await text('.bp-paper'),/12 − 1 = 11 min/);
  await c('[data-edit="3"]');await set(0);await fill(12);await submit();await shot('solution');
  assert.equal(await p.locator('.bp-rail [data-ready]').count(),4);
  await c('[data-edit="3"]');await set(1);await fill(11);await submit();
  await bp('plot');assert.equal(await p.inputValue('#bl-range-0'),'2');
  await c('[data-topic="2"]');assert.match(await text('.bl-equation'),/12 − 1 = 11 min/);
  await bl('formulas');await bp('use');
  assert.equal(await p.inputValue('#bt-speed'),'2');assert.equal(await p.inputValue('#bt-shift'),'-2');
  assert.equal(await p.getAttribute('[data-pin=steam]','aria-valuenow'),'1');
  assert.equal(await p.getAttribute('[data-pin=vent]','aria-valuenow'),'12');
  assert.equal(await p.locator('.bt-score').count(),0);
  await bt('bake');await bt('finish');assert.match(await text('.bt-score'),/1\. cepiens · 100 \/ 100/);
  await shot('perfect');
  if(w<=375){await c('[data-bubble="1"]');assert.match(await text('.bt-selected'),/Poga/)}
  if(font===100){
    // Chart visits must not clear an already checked step in the same draft.
    await bt('formulas');await set(2);await fill(4);await bp('check');
    await bp('back');await bt('lab');await bl('formulas');
    await bp('back');await bl('formulas');await bp('next');
    assert.match(await text('.bp-paper h4'),/siltumu/);await bp('back');await bl('back');
    // Reconstruct the pupil's screenshot. The graph must show the exact substitution.
    await bt('lab');await c('[data-topic="2"]');
    await p.press('#bl-range-1','ArrowLeft');await p.press('#bl-range-0','ArrowRight');await p.press('#bl-range-0','ArrowRight');
    assert.equal(await text('.bl-equation'),'M = 11 − 3 = 8 min');
    assert.match(await text('.bl-cue'),/par vēlu/);
    await shot('plot');
    await bl('formulas');await bp('back');
    assert.equal(await text('.bl-equation'),'M = 11 − 3 = 8 min');
    await bl('back');assert.match(await text('.bt-score'),/1\. cepiens · 100/);
    await bt('next');await bt('formulas');
    assert.match(await text('.bp-paper h4'),/siltumu/);
    await c('[data-edit="0"]');await set(3);await fill(2);await submit();await bp('back');
    assert.equal(await p.inputValue('#bt-speed'),'2');
    assert.match(await text('.bt-slots'),/100 p\./);
    if(w===1200){
      // Original example: 50 + 10 + 5. All five smile even though steam and crust miss.
      await p.click('[data-bt=reset]');
      await p.click('[data-bt=confirm]');
      await p.press('#bt-speed','ArrowRight');await p.press('#bt-speed','ArrowRight');
      await p.press('#bt-shift','ArrowLeft');await p.press('#bt-shift','ArrowLeft');
      await bt('bake');await bt('finish');assert.match(await text('.bt-score'),/1\. cepiens · 65 \/ 100/);
      assert.match(await text('.bt-marks'),/50 \/ 50[\s\S]*10 \/ 25[\s\S]*5 \/ 25/);await shot('example65');
      for(const [index,speed,gap,shift,vent,steam] of [[1,0,'4',1,13,0],[2,3,'3,75',2,10,1],[3,3,'4',-2,12,2]]){
        await p.selectOption('.bt-order select',String(index));await bt('formulas');
        await set(speed);await fill(gap);await submit();
        await set(shift);await submit();
        if(index===1){await fill(11);await submit(false);assert.match(await text('#bp-message'),/ilgums būs/)}
        await fill(vent);await submit();await set(steam);await fill(vent-steam);await submit();
        await bp('use');await bt('bake');await bt('finish');assert.match(await text('.bt-score'),/1\. cepiens · 100 \/ 100/);
        await shot();
      }
    }
  }
  await p.close();console.log('PASS',w,font,'formula path, alternatives, history, oven placement, chart, first bake 100/100');
}
(async()=>{
  const browser=await chromium.launch();
  try{
    await Promise.all([375,1200,768,320].map(w=>run(browser,w)));
    await Promise.all([320,1200].map(w=>run(browser,w,150)));
    assert.deepEqual(errors,[]);
  }finally{await browser.close()}
})().catch(err=>{console.error(err,errors);process.exitCode=1});
