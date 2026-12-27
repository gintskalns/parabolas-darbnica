const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const {url,errors,setup}=require('./bread-steam-input.cjs');

async function verify(browser,width,theme){
  const {p,q,btn,hit,press,mode,minute,marker,at,vent,wait,snap,result,saved}=await setup(browser,width,theme);
  if(process.env.AXE_FILE)await p.addInitScript({path:process.env.AXE_FILE});
  const audit=async()=>{
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    if(process.env.AXE_FILE)assert.deepEqual(await p.evaluate(async()=>(await axe.run(document)).violations.map(v=>[v.id,v.nodes[0].target])),[]);
  };
  const restore=async()=>{
    await p.reload();await q('.bs').waitFor();
    assert.ok(await p.evaluate(()=>!document.documentElement.hasAttribute('data-oven-loading')));
  };
  const step=(key,n)=>press(q('[data-time="'+key+'"][data-delta="'+n+'"]'));
  const checkPlan=async n=>{
    assert.equal((await saved()).vent,n);
    await restore();assert.equal(await at(),n);
    assert.equal(await mode(),'ready');
  };
  await p.goto(url+'?skats=tvaiks');
  assert.ok(await p.evaluate(()=>document.querySelector('.bf h3').getBoundingClientRect().top>=document.querySelector('.bd-strip').getBoundingClientRect().bottom-1));
  await snap('start');await audit();
  await step('vent',-1);await checkPlan(15);
  await marker.press('ArrowLeft');await checkPlan(14);
  await step('vent',1);await checkPlan(15);
  await vent(12);await checkPlan(12);
  await step('steam',1);await restore();assert.equal((await saved()).steam,1);
  await step('steam',-1);await restore();assert.equal((await saved()).steam,0);

  await hit('steamRun');await wait(2);await hit('steamWipe');await hit('steamRun');
  assert.equal(await mode(),'paused');
  const frozen=()=>p.evaluate(()=>[document.querySelector('.bs-display strong').textContent,
    document.querySelector('.bs-needle').style.left,document.querySelector('.bs-glass').style.opacity,
    document.querySelector('.bs-crust').getAttribute('fill'),document.querySelector('.bs-crust').getAttribute('d')]);
  const freeze=await frozen();
  assert.equal(await q('.bs-puff').first().evaluate(e=>getComputedStyle(e).animationPlayState),'paused');
  await p.waitForTimeout(1000);assert.deepEqual(await frozen(),freeze);
  await restore();assert.equal(await mode(),'paused');assert.deepEqual(await frozen(),freeze);
  await snap('paused');await audit();
  await hit('steamRun');await wait(4);await restore();
  assert.equal(await mode(),'paused');assert.ok(await minute()>=4);
  assert.equal(await btn('steamRun').textContent(),'Turpināt');
  await hit('steamRun');await hit('steamEnd');await result();
  await restore();await result();await audit();await snap('completed');
  await hit('steamRun');assert.equal(await mode(),'running');
  assert.equal((await saved()).mode,'running');assert.equal(await at(),12);
  await restore();assert.equal(await mode(),'paused');assert.ok(!await btn('showLevers').isVisible());
  await step('vent',1);await restore();assert.equal(await at(),13);
  await hit('steamEnd');await restore();assert.equal(await mode(),'done');
  assert.ok(!await btn('showLevers').isVisible());assert.match(await q('.bs-response').innerText(),/par vēlu/);
  assert.ok(await btn('steamRun').evaluate(b=>b.classList.contains('bf-primary')));
  await step('vent',-1);await checkPlan(12);
  await btn('steamRun').press('Enter');await btn('steamEnd').press('Enter');
  await restore();await result();
  await btn('showLevers').press('Enter');assert.equal(await q('.bf').getAttribute('data-phase'),'lever');
  await p.close();console.log('PASS',width,theme,'reload after every input, pause, replay, success, failure, levers',process.env.AXE_FILE?'axe 0':'');
}
async function linked(browser){
  const {p,q,press,hit,vent,result,saved}=await setup(browser,1366,'light');
  await p.goto(url+'?skats=tvaiks');
  await vent(15);const standalone=await saved();
  await p.goto(url+'?skats=rudis');
  const rd=k=>press(q('[data-rd='+k+']')),fan=i=>press(q('.rd-speeds [data-speed="'+i+'"]'));
  await press(q('[data-deg="222"]'));await press(q('[data-case=rd-transfer]'));
  await p.press('.rd-scale','ArrowRight');await rd('plus');await rd('formula');
  await p.fill('#rd-length','8');await p.fill('#rd-band','4');
  await press(q('[data-rd=change][data-proof-choice="2"]'));await press(q('[data-rd=enough][data-proof-choice="2"]'));
  await rd('formula');await rd('continue');await fan(2);await rd('minus');await rd('minus');await fan(2);
  await rd('continue');await q('.bs').waitFor();
  const awards=()=>p.evaluate(()=>{
    const s=JSON.parse(sessionStorage.getItem('bread.detective.session.v1'));
    return [s.pages,s.gold,s.work,sessionStorage.getItem('klaips.tools.v1')];
  });
  const prizes=await awards();
  await vent(12);await hit('steamRun');await hit('steamEnd');await result();
  await p.reload();await result();assert.deepEqual(await saved(),standalone);
  await hit('steamRun');await hit('steamEnd');await result();
  assert.deepEqual(await awards(),prizes);
  await hit('steamBack');assert.equal(await q('.rd').getAttribute('data-part'),'3');
  await p.close();console.log('PASS linked tray, separate saved plans, earned awards and return');
}
(async()=>{
  const b=await chromium.launch();
  try{
    await linked(b);
    for(const theme of ['light','dark'])await Promise.all([390,1366].map(w=>verify(b,w,theme)));
    assert.deepEqual(errors,[]);
  }finally{await b.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
