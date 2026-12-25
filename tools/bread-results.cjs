// Complete the last two result panels, check routing, and replay for a lower score.
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const url=require('node:url').pathToFileURL(require('node:path').resolve('index.html')).href;
async function test(browser,w,h,theme,grade){
 const p=await browser.newPage({offline:true,colorScheme:theme,viewport:{width:w,height:h},reducedMotion:'reduce'});
 const errors=[];p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(11000);
 if(process.env.AXE_FILE)await p.addInitScript({path:process.env.AXE_FILE});
 await p.goto(url+'?skats=klaips');
 const c=q=>p.click(q),f=k=>c('[data-five="'+k+'"]'),bt=k=>c('[data-bt="'+k+'"]'),tab=i=>c('[data-mood="'+i+'"]');
 const done=async i=>assert.match(await p.innerText('[data-mood="'+i+'"]'),/✓/);
 const visible=async label=>{
   const r=await p.locator('.ov-result').boundingBox();
   assert.ok(r.y>=-1&&r.y+r.height<=h+1&&await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),JSON.stringify({label,w,r}));
   assert.equal(await p.locator('[data-primary]:visible').count(),1);
   if(process.env.AXE_FILE){
     const violations=await p.evaluate(async()=> (await axe.run()).violations.map(v=>[v.id,v.nodes[0].target]));
     assert.deepEqual(violations,[],label+' '+JSON.stringify(violations));
   }
 };
 await tab(1);
 if(grade===1)await f('hint');
 await c('[data-rd=formula]');await p.fill('#rd-length','8');await p.fill('#rd-band','4');
 if(grade===2)await c('[data-rd=change][data-proof-choice="1"]');
 for(const k of ['change','enough'])await c('[data-rd='+k+'][data-proof-choice="2"]');
 await c('[data-rd=continue]');await f('wind1');await f('wind2');await f('showSteam');
 // Deliberately test the wrong duration. This experiment must not cost a star.
 await f('steamRun');await f('steamEnd');
 for(let i=0;i<4;i++)await p.press('[data-pin=vent]','ArrowLeft');
 await f('steamRun');await f('steamEnd');await f('showLevers');
 const [i,a,b,hidden]=await p.evaluate(()=>{
   const card=breadFive.deck[0],lv=breadLevers.create(0,card.start);
   return [lv.menu.indexOf(lv.good),lv.k,lv.s,card.hidden];
 });
 await f('key'+i);
 for(const [dial,n] of [['all',a],['pair',b]])for(let j=0;j<Math.abs(n);j++)await p.press('[data-dial='+dial+']',n<0?'ArrowLeft':'ArrowRight');
 for(const k of ['bake','zero','rotate','offer','choose'])await f(k);
 for(const i of hidden)await c('[data-loaf="'+i+'"]');
 await f('sliceTurn');await f('ends');
 await done(1);await visible('five');
 const stars=()=>p.getAttribute('.bf-finish .ov-stars','aria-label');
 assert.equal(await stars(),grade+' no 3 zvaigznēm');
 if(w===375&&h===667&&theme==='dark')await p.screenshot({path:'checks/five-final.png'});
 await p.reload();await tab(1);await done(1);assert.equal(await stars(),grade+' no 3 zvaigznēm');
 await c('[data-primary]');assert.equal(await p.getAttribute('[data-mood="2"]','aria-pressed'),'true');
 await tab(3);
 for(let i=0;i<3;i++){if(i)await bt('next');await bt('bake');await bt('finish')}
 await done(3);await visible('trio');
 assert.match(await p.innerText('.ov-result'),/42 p.*Izcepti 1 no 6.*Piena maizītes/s);
 if(w===375&&h===667&&theme==='dark')await p.screenshot({path:'checks/trio-final.png'});
 await bt('again');await p.reload();await tab(3);await done(3);
 const option=()=>p.innerText('.bt-order option[value="0"]');
 assert.match(await option(),/42 p.*✓/);assert.equal(await p.locator('.bt-slots button[disabled]').count(),3);
 for(let i=0;i<3;i++){if(i)await bt('next');await p.press('#bt-shift','End');await bt('bake');await bt('finish')}
 assert.match(await option(),/42 p.*✓/);
 await c('[data-primary]');assert.equal(await p.inputValue('.bt-order select'),'1');
 assert.deepEqual(errors,[]);await p.close();console.log('PASS',w,h,theme,grade,'stars, next destinations, 42 retained');
}
(async()=>{
 const b=await chromium.launch();
 try{
  for(const [w,h] of [[375,667],[1200,900],[320,640],[768,900],[375,812]])for(const t of ['dark','light'])
    await test(b,w,h,t,w===1200?1:w===768?2:3);
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
