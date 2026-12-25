// End-to-end tests use an isolated offline browser with no real player data.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const url=require('node:url').pathToFileURL(require('node:path').resolve('index.html')).href+'?skats=lab';
const errors=[];
async function run(browser,w,theme){
  const touch=w<600;
  const p=await browser.newPage({offline:true,colorScheme:theme,viewport:{width:w,height:850},hasTouch:touch,
    reducedMotion:theme==='dark'?'reduce':'no-preference'});
  p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
  p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())});
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  p.setDefaultTimeout(4500);
  await p.goto(url);
  const hit=sel=>touch?p.tap(sel):w===768?p.press(sel,'Enter'):p.click(sel);
  const act=s=>hit('[data-bt='+s+']'),topic=n=>hit('[data-topic="'+n+'"]'),roll=n=>hit('[data-roll="'+n+'"]');
  const move=async(j,n)=>{for(let a=0;a<Math.abs(n);a++)await p.press('#bl-range-'+j,n<0?'ArrowLeft':'ArrowRight')};
  const text=sel=>p.innerText(sel);
  const check=async stage=>{
    const issues=await p.evaluate(()=>{
      const bad=[];
      if(document.documentElement.scrollWidth>innerWidth+1)bad.push('page');
      for(const e of document.querySelectorAll('.bt, .bt button,.bl-top,.bl-plot,.bl-voice,.bl-paper,.bl-speech,.bl-compare,.bl-gap,.bl-predict,.bl-readout')){
        if(e.clientWidth>0&&e.scrollWidth>e.clientWidth+2)bad.push([e.className,e.textContent.slice(0,27),e.scrollWidth,e.clientWidth]);
      }
      return bad;
    });
    if(theme==='dark'&&[375,1200].includes(w)||w===320&&theme==='light')await p.locator('.bt').screenshot({path:'checks/lab-'+w+'-'+stage+'.png',animations:'disabled'});
    assert.deepEqual(issues,[],[w,stage,JSON.stringify(issues)].join(' '));
  };
  await p.waitForSelector('.bl-plot svg');await check('open');
  assert.equal(await p.locator('[data-roll]').count(),5);
  assert.equal(await p.locator('.bl-plot circle').count(),20);
  assert.doesNotMatch(await text('.bl'),/100 p\.|punkti/);
  await roll(1);assert.match(await text('.bl-speech'),/Poga/);
  if(w===1200){
    await p.locator('.bl-plot').scrollIntoViewIfNeeded();
    const box=await p.locator('.bl-plot').boundingBox();
    await p.mouse.move(box.x+35,box.y+55);await p.mouse.down();await p.mouse.move(box.x+box.width-22,box.y+56,{steps:8});await p.mouse.up();
    assert.equal(await p.inputValue('#bl-range-0'),'3');await move(0,-3);
  }
  await move(0,2);await move(1,-2);await roll(0);
  assert.match(await text('.bl-readout'),/226 °C → 222 °C/);
  await topic(1);assert.equal(await p.locator('.bl-plot circle').count(),45);
  await topic(2);await move(1,-4);assert.match(await text('.bl-readout'),/16 min → 12 min/);
  await topic(3);assert.match(await text('.bl-readout'),/4 → 12/);
  await hit('.bl-tools details:first-child summary');await hit('.bl-tools details:last-child summary');await check('crust');
  await hit('[data-bl=back]');assert.equal(await p.inputValue('#bt-speed'),'0');
  await check('plan');
  await hit('[data-talk="1"]');assert.match(await text('.bl-voice'),/Poga/);
  await p.press('#bt-shift','ArrowLeft');assert.match(await text('.bt-chosen .bl-quote span'),/siltuma/);await p.press('#bt-shift','ArrowRight');
  await act('bake');await act('finish');assert.match(await text('.bt-score'),/42 \/ 100/);await check('first');
  await act('lab');await move(0,2);await move(1,-2);await topic(3);await move(0,-4);await topic(0);
  await hit('[data-pred="5"]');await hit('[data-bl=apply]');assert.match(await text('.bl-note'),/5 no 5/);
  assert.equal(await p.inputValue('#bt-shift'),'-2');
  await p.reload();await p.waitForSelector('.bl');await hit('[data-bl=back]');assert.match(await text('.bl-note'),/5 no 5/);
  await act('bake');await act('finish');assert.match(await text('.bl-match'),/precīzi/);assert.match(await text('.bt-score'),/100 \/ 100/);
  await act('lab');await topic(2);await move(1,-8);
  assert.equal(await p.inputValue('#bl-range-1'),'4');assert.equal(await p.locator('.bl-plot circle').count(),1);
  assert.equal(await p.locator('.bl-plot [d*="NaN"]').count(),0);
  await move(1,8);await topic(3);await hit('[data-pred="1"]');await hit('[data-bl=apply]');
  await p.press('#bt-speed','ArrowRight');assert.match(await text('.bl-note'),/mainījās/);
  await act('bake');await act('finish');assert.match(await text('.bl-match'),/citu plānu/);
  await hit('[data-rank="2"]');assert.match(await text('.bl-explain'),/Pareizi/);await check('comparison');
  await act('lab');assert.equal(await p.locator('[data-bl=apply]').count(),0);
  await hit('[data-bl=back]');await hit('[data-bake="1"]');assert.match(await text('.bl-match'),/precīzi/);
  await act('return');await act('other');await act('lab');assert.match(await text('.bl-top'),/Piena/);
  await p.close();console.log('PASS',w,theme,'questions, chart, forecasts, persistence, changed plan, comparison, new order');
}
(async()=>{
  const browser=await chromium.launch();
  try{
    for(const theme of ['dark','light'])await Promise.all([375,1200,320,768].map(w=>run(browser,w,theme)));
    assert.deepEqual(errors,[]);
  }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1;});
