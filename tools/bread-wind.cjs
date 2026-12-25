// Run from the local preview directory. Use an isolated, offline browser context.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
const url=require('node:url').pathToFileURL(path.resolve('index.html')).href+'?skats=vejs';
const errors=[];
async function run(browser,w,theme){
  const reduced=theme==='dark';
  const p=await browser.newPage({offline:true,colorScheme:theme,viewport:{width:w,height:w<600?812:950},
    hasTouch:w<600,reducedMotion:reduced?'reduce':'no-preference'});
  p.on('pageerror',e=>errors.push(e.message));
  p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())});
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  p.setDefaultTimeout(5000);
  const act=sel=>w<600?p.tap(sel):w===768?p.press(sel,'Enter'):p.click(sel);
  const speed=i=>act('[data-five=wind'+i+']');
  const next=p.locator('[data-five=showSteam]');
  const check=async stage=>{
    await p.waitForTimeout(430);
    const issues=await p.evaluate(()=>{
      const issues=[];
      if(document.documentElement.scrollWidth>innerWidth+1)issues.push('page');
      for(const el of document.querySelectorAll('.bw,.bw-top,.bw-dial,.bw-bun,.bw-bun b,.bw button,.bw-dash,.bw-label,.bw-response')){
        if(el.offsetWidth&&el.scrollWidth>el.clientWidth+1)issues.push(el.className+' overflow '+el.outerHTML.slice(0,100));
      }
      const cells=[...document.querySelectorAll('.bw-top>div,.bw-dial button')].map(e=>e.getBoundingClientRect()).sort((a,b)=>a.left-b.left);
      if(cells.length!==5||cells.some((c,i)=>i>0&&cells[i-1].right>c.left))issues.push('fan controls overlap');
      return issues;
    });
    if(w===375||w===1200||w===320)await p.locator('.b-tasting').screenshot({path:'checks/wind-'+w+'-'+theme+'-'+stage+'.png'});
    assert.deepEqual(issues,[],w+' '+stage+' '+issues.join(' '));
  };
  await p.goto(url);
  assert.equal(await p.innerText('.bf h3'),'Vēja burvestība');
  assert.equal(await p.innerText('[data-action=new]'),'Cits pasūtījums');
  assert.equal(await p.innerText('#bw-gap'),'8 °C');
  await act('.bw-fan');
  assert.equal(await p.innerText('#bw-gap'),'6 °C');
  await check('weak');
  const status=await p.evaluate(()=>[document.documentElement.dataset.motion,getComputedStyle(document.querySelector('.bw-rotor')).animationName]);
  console.log(w,theme,'motion',status);
  assert.equal(status[1],reduced||status[0]!=='on'?'none':'bw-turn');
  const decrease='[data-wind-step="-1"]',increase='[data-wind-step="1"]';
  async function expectSpeed(n){
    assert.equal(await p.getAttribute('[data-five=wind'+n+']','aria-pressed'),'true');
    assert.equal(await p.innerText('#bw-gap'),(8-2*n)+' °C');
    assert.equal(await p.getAttribute(decrease,'aria-disabled'),String(n===0));
    assert.equal(await p.getAttribute(increase,'aria-disabled'),String(n===3));
    assert.equal(await p.innerText('#bw-mean'),'220 °C');
  }
  for(const n of [2,3,2,1,0]){await act('.bw-fan');await expectSpeed(n);}
  for(const n of [1,2,3]){await act(increase);await expectSpeed(n);}
  await p.press('.bw-fan','ArrowRight');await expectSpeed(3);
  for(const n of [2,1,0]){await act(decrease);await expectSpeed(n);}
  await p.press('.bw-fan','ArrowLeft');await expectSpeed(0);
  await p.press('.bw-fan','ArrowUp');await expectSpeed(1);
  await p.press('.bw-fan','ArrowDown');await expectSpeed(0);
  await speed(3);await act('.bw-fan');await expectSpeed(2);
  await speed(3);
  assert.equal(await p.innerText('#bw-count'),'Smaida 5 no 5');
  assert.equal(await next.isVisible(),false);
  assert.match(await p.innerText('.bw-response'),/izžūst/);
  await check('strong');
  await act(decrease);await expectSpeed(2);
  assert.equal(await next.isVisible(),true);
  await check('won');
  assert.deepEqual(await p.locator('.bw-bun b').allTextContents(),['✓ 222°','✓ 218°','✓ 219°','✓ 220°','✓ 221°']);
  await act('.bw-foot summary');
  assert.match(await p.innerText('.bw-math'),/220 \+ 2 = 222/);
  await act('[data-warm="1"]');
  assert.equal(await next.isVisible(),false);
  await act('[data-action=resetExperiment]');
  assert.equal(await p.innerText('#bw-gap'),'8 °C');
  await act('[data-action=new]');
  assert.match(await p.innerText('.bf-intro'),/Lauku/);
  await speed(3);
  assert.equal(await next.isVisible(),false);
  await act('[data-warm="-1"]');
  await p.press('#bw-heat','ArrowLeft');
  assert.equal(await p.innerText('#bw-mean'),'220 °C');
  assert.equal(await next.isVisible(),true);
  await check('rustic');
  await act('[data-five=windBack]');
  assert.equal(await p.getAttribute('.bf','data-phase'),'rope');
  assert.equal(await p.innerText('[data-action=new]'),'Jauna kārta');
  await p.close();console.log('PASS',w,theme);
}
(async()=>{
  const browser=await chromium.launch();
  try{
    for(const theme of ['light','dark'])await Promise.all([375,1200,320,768].map(w=>run(browser,w,theme)));
    assert.deepEqual(errors,[]);
  }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1;});
