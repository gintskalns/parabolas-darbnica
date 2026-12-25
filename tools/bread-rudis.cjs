// End-to-end trial of the first investigation, with fresh offline journals only.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const url=require('node:url').pathToFileURL(require('node:path').resolve('index.html')).href+'?skats=rudis';
async function run(browser,width,theme,font=100){
  const touch=width<=375,keys=width===768,errors=[];
  const p=await browser.newPage({offline:true,colorScheme:theme,viewport:{width,height:width===375?812:930},hasTouch:touch,reducedMotion:theme==='dark'?'reduce':'no-preference'});
  p.setDefaultTimeout(4100);
  p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())});
  const press=s=>touch?p.tap(s):keys?p.press(s,'Enter'):p.click(s);
  const rd=k=>press('[data-rd="'+k+'"]'),act=k=>press('[data-case="'+k+'"]');
  const fan=k=>press('.rd-speeds [data-speed="'+k+'"]');
  const text=s=>p.innerText(s),temps=()=>p.locator('.rd-bun strong').allTextContents();
  const journal=()=>p.evaluate(()=>JSON.parse(sessionStorage.getItem('bread.detective.session.v1')));
  const shoot=async label=>{
    if(width!==768)await p.locator('.b-tasting').screenshot({path:'checks/rd-'+width+'-'+theme+'-'+font+'-'+label+'.png',animations:'disabled'});
    const issues=await p.evaluate(()=>{
      const bad=[],all=q=>[...document.querySelectorAll(q)];
      if(document.documentElement.scrollWidth>innerWidth+1)bad.push('page');
      for(const el of all('.rd,.rd-shelf,.rd-bun,.rd button,.rd-actions,.rd-bars,.rd-scale,.rd-tiles,.rd-pair,.rd-speeds,#rd-rule,.rd-goal,.rd-adjust,.rd-reply,.rd-entry')){
        if(el.clientWidth&&el.scrollWidth>el.clientWidth+2)bad.push([el.className,el.innerText.slice(0,27),el.scrollWidth,el.clientWidth]);
      }
      for(const q of ['.rd-track b','.rd-axis span','.rd-bun strong','.rd button']){
        const boxes=all(q).filter(el=>el.offsetWidth).map(el=>el.getBoundingClientRect());
        boxes.forEach((b,i)=>{
          if(b.x<0||b.right>innerWidth+1)bad.push('outside '+q);
          for(const a of boxes.slice(0,i))if(Math.min(a.right,b.right)>Math.max(a.left,b.left)+1&&Math.min(a.bottom,b.bottom)>Math.max(a.top,b.top)+1)bad.push('overlap '+q);
        });
      }
      return bad;
    });
    assert.deepEqual(issues,[],[width,theme,font,label,JSON.stringify(issues)].join(' '));
  };
  await p.goto(url);await p.waitForSelector('.rd');
  const scale=()=>p.evaluate(n=>document.documentElement.style.fontSize=n+'%',font);
  await scale();await shoot('start');
  const first=['224°','216°','218°','220°','222°'];
  assert.deepEqual(await temps(),[...first.slice(0,4),'?']);
  assert.deepEqual(await p.locator('.rd-bars b').allTextContents(),['+4','−4','−2','0','?']);
  assert.ok(await p.isHidden('[data-case=rd-transfer]'));
  await rd('formula');assert.match(await text('#rd-rule'),/5 × 220 − \(224 \+ 216 \+ 218 \+ 220\)/);
  await press('[data-deg="218"]');assert.match(await text('.rd-reply'),/−4/);
  assert.equal((await journal()).rdTries,1);assert.equal((await journal()).pages,0);
  await shoot('wrong');
  if(width===1200&&!touch)await p.locator('[data-deg="222"]').dragTo(p.locator('.rd-bun[data-rd-slot]'));
  else await press('[data-deg="222"]');
  await shoot('found');
  assert.equal((await journal()).rdTries,2);
  assert.equal((await journal()).pages,0);assert.equal((await journal()).gold,0);
  assert.match(await text('.rd-reply'),/Rūdis pie spoguļa/);
  assert.deepEqual(await temps(),first);
  await act('rd-transfer');await shoot('rope');
  assert.equal(await p.getAttribute('[data-mood="1"]','aria-pressed'),'true');
  assert.deepEqual(await temps(),first);
  assert.doesNotMatch(await text('#rd-rule'),/= [84] °C/);
  assert.ok(await p.isHidden('[data-rd=continue]'));
  await p.press('.rd-scale','ArrowRight');await rd('plus');
  assert.match(await text('.rd-pins'),/✓ Poga pie 218/);
  await shoot('move');assert.equal((await journal()).pages,0);
  await rd('formula');await p.fill('#rd-length','8');await p.fill('#rd-band','4');
  await p.click('[data-rd=change][data-proof-choice="2"]');await p.click('[data-rd=enough][data-proof-choice="2"]');
  assert.equal((await journal()).pages,32);await rd('formula');
  await rd('continue');assert.equal(await p.inputValue('#rd-heat'),'2');
  await fan(1);await shoot('wind');assert.match(await text('#rd-rule'),/0,25\) = 6 °C/);
  assert.equal((await journal()).rdFan,1);
  await fan(2);assert.ok(await p.isHidden('[data-rd=continue]'));
  assert.match(await text('.rd-reply'),/Samazini/);
  await rd('minus');await rd('minus');
  await fan(3);assert.ok(await p.isHidden('[data-rd=continue]'));
  assert.match(await text('.rd-reply'),/bieza/);
  await fan(2);await shoot('finish');
  assert.match(await text('#rd-rule'),/0,5\) = 4 °C/);
  assert.deepEqual(await temps(),['222°','218°','219°','220°','221°']);
  assert.ok(await p.isVisible('[data-rd=continue]'));
  await rd('continue');await p.waitForSelector('.bs-oven');
  await press('[data-five=steamBack]');assert.equal(await p.getAttribute('.rd','data-part'),'3');
  await rd('back');assert.deepEqual(await temps(),first);assert.ok(await p.isVisible('[data-rd=continue]'));await rd('continue');
  assert.ok(await p.isVisible('[data-rd=continue]'));
  await press('[data-mood="2"]');await press('[data-mood="1"]');
  assert.equal(await p.getAttribute('.rd','data-part'),'3');
  await p.reload();await scale();assert.equal(await p.getAttribute('.rd','data-part'),'3');
  await rd('back');await act('rd-chart');assert.match(await text('.rd-reply'),/Rūdis/);
  await press('.rd-more summary');await act('rd-classic');await shoot('album');await act('next');
  assert.equal((await journal()).num,2);assert.match(await text('.cap .tag'),/Lieta 2 no 4/i);
  assert.deepEqual(errors,[]);
  console.log('PASS',width,theme,font,'case, formula, transfer, rope, fan, steam, return, journal');
  await p.close();
}
(async()=>{
  const browser=await chromium.launch();
  try{
    await Promise.all([375,1200,768,320].map(w=>run(browser,w,w===375||w===1200?'dark':'light')));
    await Promise.all([320,1200].map(w=>run(browser,w,w===320?'dark':'light',150)));
  }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
