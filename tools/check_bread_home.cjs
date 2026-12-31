// The logo leads to the start of the laboratory from every task, graph and game. Back returns.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const url=pathToFileURL(path.resolve(__dirname,'..','index.html')).href+'?analytics=off';
const errors=[];

async function visit(browser,width,height){
  const touch=width<900;
  const ctx=await browser.newContext({viewport:{width,height},hasTouch:touch,isMobile:touch,offline:true,reducedMotion:'reduce'});
  const p=await ctx.newPage();
  p.setDefaultTimeout(6500);
  p.on('pageerror',e=>errors.push(e.message));
  const hit=q=>touch?p.locator(q).first().tap():p.locator(q).first().click();
  const settle=()=>p.waitForTimeout(200);
  const logo=async()=>{await p.evaluate(()=>scrollTo(0,0));await hit('#workshop-home');await settle()};
  const state=()=>p.evaluate(()=>{
    const seen=q=>[...document.querySelectorAll(q)].filter(el=>el.getClientRects().length).map(el=>el.textContent.trim())[0];
    return {address:location.href.split('analytics=off')[1],top:scrollY,menu:document.getElementById('exercise-menu').getAttribute('aria-expanded'),
      family:document.querySelector('main').dataset.family,mode:document.getElementById('skill-picker').dataset.mode,
      catalogue:document.getElementById('skill-picker').open,title:seen('h1'),task:seen('#practice-title'),
      game:!document.getElementById('bread-game').hidden};
  });
  await p.goto(url);await settle();
  const start={...await state(),top:0};
  assert.deepEqual([start.address,start.menu,start.family,start.game],['','true','parabola',false]);
  const size=await p.locator('#workshop-home').boundingBox();
  assert.ok(size.width>=44&&size.height>=44);
  // One task of every kind, the catalogue, an own equation, a graph and the games.
  const places=await p.evaluate(()=>practiceSkills.filter((s,i,all)=>all.findIndex(t=>t.family===s.family&&t.target===s.target)===i).map(s=>s.href));
  let count=0;
  for(const place of [...places,'#katalogs','#f=x%5E2%3D2x%2B3','#izpete=hyperbola','#speles']){
    await p.goto(url+'#lab');await p.goto(url+place);await settle();
    // A dialog covers the logo on purpose.
    if(await p.locator('dialog[open]').count())continue;
    await logo();assert.deepEqual(await state(),start,place);
    await p.goBack();await settle();
    assert.equal((await state()).address.split('&')[0],place.split('&')[0],'Back from '+place);
    count++;
  }
  assert.ok(count>=10);
  // Deep in the game: the place is kept, and only the laboratory's own calculator remains.
  await p.goto(url+'#speles');await settle();await hit('[data-start="2"]');await settle();
  const progress=await p.innerText('.pg-bar');
  await logo();assert.deepEqual(await state(),start,'level 2');
  assert.ok(await p.isVisible('#lab-calculator'));
  await p.goBack();await settle();assert.equal(await p.innerText('.pg-bar'),progress);
  // An unfinished answer in another task is still there.
  await p.goto(url+'#prasme=hyperbola.coefficient');await settle();
  await p.fill('#practice-answer','7');await logo();
  await p.goBack();await settle();assert.equal(await p.inputValue('#practice-answer'),'7');
  if(!touch){
    await p.goto(url+'#speles');await settle();await p.focus('#workshop-home');await p.keyboard.press('Enter');
    await settle();assert.equal((await state()).game,false);
  }
  await ctx.close();console.log('PASS start from',count,'places',width,height);
}

(async()=>{
  const browser=await chromium.launch();
  try{
    for(const [w,h] of [[320,568],[440,772],[1366,768]])await visit(browser,w,h);
    assert.deepEqual(errors,[]);
  }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
