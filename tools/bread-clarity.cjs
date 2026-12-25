// Run from the local source folder. The optional axe dependency is test-only.
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const url=require('node:url').pathToFileURL(require('node:path').resolve('index.html')).href;
const errors=[],fs=require('fs');fs.mkdirSync('clarity',{recursive:true});
const profiles=[[1200,900],[375,667],[375,812],[320,640],[768,900]];
async function play(b,w,h,theme){
 const p=await b.newPage({offline:true,colorScheme:theme,viewport:{width:w,height:h},hasTouch:w<=375,reducedMotion:'reduce'});
 p.on('pageerror',e=>errors.push(e.stack));p.setDefaultTimeout(5000);
 if(process.env.AXE_FILE)await p.addInitScript({path:process.env.AXE_FILE});
 const hit=async q=>{
  if(w!==768)return w<=375?p.tap(q):p.click(q);
  for(let i=0;i<80;i++){
   if(await p.evaluate(q=>document.activeElement.matches(q),q))return p.keyboard.press('Enter');
   await p.keyboard.press('Tab');
  }
  throw Error('Tab did not reach '+q);
 };
 async function check(stage,q){
  await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
  const rect=await p.locator(q).evaluateAll(els=>els.filter(e=>e.offsetWidth).map(e=>{
   const a=e.getBoundingClientRect();return [e.className||e.id,Math.round(a.top),Math.round(a.bottom)];
  }));
  assert.ok(rect.length>0,stage);
  const clipped=rect.filter(r=>r[1]<-1||r[2]>h+1);
  if(clipped.length||await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1))errors.push([stage,w,h,rect]);
  if(process.env.AXE_FILE){
   const bad=await p.evaluate(async()=> (await axe.run()).violations.map(v=>[v.id,v.nodes[0].target]));
   if(bad.length)errors.push([stage,w,bad]);
  }
 }
 const shot=async(name,q)=>{if(w===1200&&theme==='light')await p.locator(q).screenshot({path:'clarity/'+name+'.png'})};
 const plus='[data-rd=plus]',minus='[data-rd=minus]';
 for(const linked of [true,false]){
  await p.goto(url+(linked?'?skats=rudis':'?skats=klaips'));
  if(linked){await hit('[data-deg="222"]');await hit('[data-case=rd-transfer]')}
  else await hit('[data-mood="1"]');
  assert.equal(await p.locator('.rd-shelf strong').count(),5);
  for(let n=0;n<6;n++)await hit(n<2?minus:plus);
  assert.match(await p.innerText('.rd-math'),/226 − 218 = 8/);
  if(!linked){
   await check('rope','.rd-scale,.rd-adjust,.rd-test,.rd-reply');
   await shot('01-virve','.rd');
  }
  for(const n of [1,3,2])await hit('[data-rd=change][data-proof-choice="'+n+'"]');
  await hit('[data-rd=enough][data-proof-choice="1"]');
  assert.match(await p.innerText('.rd-reply'),/226/);
  await hit('[data-rd=enough][data-proof-choice="2"]');
  await hit('[data-rd=continue]');
  assert.ok(await p.isVisible(linked?'.rd-speeds':'#bw-heat'));
 }
 // Later phases extend this same browser walkthrough.
 await p.close();console.log('PASS',w,h,theme);
}
(async()=>{
 const b=await chromium.launch();
 try{for(const t of ['light','dark'])for(const [w,h] of profiles)await play(b,w,h,t)}
 finally{await b.close()}
 assert.deepEqual(errors,[]);
})().catch(e=>{console.error(e);process.exitCode=1});
