// Use a clean, offline profile. No saved pupil work is needed for these checks.
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const url=require('node:url').pathToFileURL(require('node:path').resolve(__dirname,'../index.html')).href+'?analytics=off#speles';
const errors=[];
async function exercise(browser,width,height,colorScheme){
  const ctx=await browser.newContext({viewport:{width,height},colorScheme,hasTouch:true,offline:true,reducedMotion:'reduce'});
  const p=await ctx.newPage();
  p.setDefaultTimeout(7500);
  p.on('pageerror',e=>errors.push(e.message));
  if(process.env.AXE_FILE)await p.addInitScript({path:process.env.AXE_FILE});
  const tap=q=>p.tap(q),part=id=>tap('[data-bd-part="bd-'+id+'"]'),cmd=c=>tap('[data-bd="'+c+'"]');
  const read=q=>p.innerText(q);
  const key=name=>p.locator('.bd-keys').getByRole('button',{name,exact:true}).tap();
  async function scan(){
    assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth),0);
    if(process.env.AXE_FILE){
      const issues=await p.evaluate(async()=>(await axe.run(document.querySelector('#bd-panel'))).violations.map(v=>[v.id,v.nodes.map(n=>n.target[0])]));
      assert.deepEqual(issues,[]);
    }
  }
  await p.goto(url);await tap('[data-start="3"]');await tap('[data-case=ledger]');
  await p.evaluate(()=>scrollBy(0,600));
  const y=await p.evaluate(()=>scrollY);
  await tap('.bd-toggle');await tap('.mc-more');
  const box=await p.locator('#bd-panel').boundingBox();
  assert.ok(box.y>0&&box.y<150);
  await tap('.bd-toggle');
  assert.ok(Math.abs((await p.evaluate(()=>scrollY))-y)<2);
  await tap('.bd-toggle');await tap('.mc-more');
  assert.ok(await p.isVisible('#bd-calc')&&await p.isHidden('#bd-paper'));
  await part('paper');await p.fill('#bd-work','Četru summa');
  await part('paper');
  assert.ok(await p.isHidden('#bd-paper'));
  await p.fill('#bd-expression','5÷0');await key('=');
  assert.match(await read('#bd-output'),/nulli/);
  await key('Notīrīt kalkulatoru');
  for(const n of '224+216+218+220=')await key(n);
  assert.equal(await read('#bd-output'),'= 878');
  await cmd('copy');
  assert.match(await p.inputValue('#bd-work'),/^Četru summa\n224\+216\+218\+220 = 878/);
  assert.equal(await p.inputValue('#bd-value'),'878');
  await cmd('save');await part('saved');
  assert.ok(await p.isChecked('#bd-all'));
  assert.equal(await read('#bd-count'),'(1)');
  await scan();
  await tap('#bd-all');assert.equal(await p.locator('.bd-grid>section:visible').count(),0);
  await tap('#bd-all');assert.equal(await p.locator('.bd-grid>section:visible').count(),3);
  await p.press('#bd-expression','Escape');
  assert.ok(await p.isHidden('#bd-panel'));
  await tap('[data-mood="2"]');await tap('.bd-toggle');await tap('.mc-more');
  assert.equal(await p.inputValue('#bd-value'),'878');
  assert.equal(await read('#bd-output'),'= 878');
  await cmd('fresh');await p.fill('#bd-value','222 °C');
  await p.fill('#bd-work','<em>pieraksts</em>');
  await cmd('fresh');await cmd('cancel');
  assert.equal(await p.inputValue('#bd-value'),'222 °C');
  await cmd('save');
  await p.reload();
  await p.waitForSelector('.maja,.bd-toggle');
  if(await p.isVisible('.maja'))await tap('[data-start="3"]');
  await tap('.bd-toggle');await tap('.mc-more');await part('calc');await part('saved');
  assert.equal(await read('#bd-count'),'(2)');
  assert.ok(await p.isHidden('#bd-calc'));
  const entry=p.locator('#bd-list details');
  await entry.first().locator('summary').tap();
  assert.equal(await entry.first().locator('p').innerText(),'<em>pieraksts</em>');
  assert.equal(await entry.locator('em').count(),0);
  await entry.first().getByText('Dzēst',{exact:true}).tap();
  await entry.first().getByText('Atcelt',{exact:true}).tap();
  await entry.first().getByText('Dzēst',{exact:true}).tap();
  await entry.first().getByText('Jā, dzēst',{exact:true}).tap();
  assert.equal(await read('#bd-count'),'(1)');
  await part('calc');
  await p.fill('#bd-expression','1100−');
  await tap('#bd-list summary');
  await p.getByText('Lietot skaitli',{exact:true}).tap();
  await p.press('#bd-expression','Enter');
  assert.equal(await read('#bd-output'),'= 222');
  await cmd('keep');
  assert.equal(await read('#bd-count'),'(2)');
  await scan();
  await ctx.close();
  console.log('PASS',width,height,colorScheme);
}
(async()=>{
  const b=await chromium.launch();
  try{
    for(const dims of [[390,664,'light'],[320,568,'dark'],[1200,900,'light']])await exercise(b,...dims);
    const p=await b.newPage();
    await p.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw new DOMException('Denied','SecurityError')}}));
    await p.goto(url);await p.click('[data-start="2"]');await p.click('.bd-toggle');await p.click('.mc-more');
    await p.click('[data-bd-part=bd-paper]');await p.fill('#bd-value','224');await p.click('[data-bd=save]');
    assert.match(await p.innerText('#bd-status'),/Neizdevās/);
    assert.equal(await p.inputValue('#bd-value'),'224');
    assert.deepEqual(errors,[]);
    console.log('PASS blocked storage');
  }finally{await b.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
