// Drive the actual controls. Derive averages from the six displayed readings.
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const url=require('node:url').pathToFileURL(require('node:path').resolve('index.html')).href+'?skats=plats';
require('fs').mkdirSync('ovens',{recursive:true});
async function play(browser,kind,w,h,theme,scenario='clean'){
 const touch=kind==='touch',key=kind==='keys',p=await browser.newPage({offline:true,colorScheme:theme,viewport:{width:w,height:h},hasTouch:touch,reducedMotion:'reduce'});
 const errors=[];p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(4500);
 if(process.env.AXE_FILE)await p.addInitScript({path:process.env.AXE_FILE});
 await p.goto(url);
 const reference=await p.evaluate(()=>breadMath.maps.map(m=>{
   const {A,B,best,plan}=breadMath.compare(m,3);return [A.D,B.D,best,plan];
 }));
 assert.deepEqual(reference,[[2,2,"equal","B"],[2,2,"equal","B"],[2,4,"A","A"],[2,4,"A","A"],[1,0,"B","B"],[1,0,"B","B"],[1,2,"A","A"],[1,2,"A","A"],[2,0,"B","B"],[2,0,"B","B"],[2,4,"A","A"],[2,4,"A","A"],[0,0,"equal","B"]]);

 async function reach(q){
   for(let i=0;i<115;i++){
     if(await p.evaluate(q=>document.activeElement?.matches(q),q))return;
     await p.keyboard.press('Tab');
   }
   throw Error('Tab could not reach '+q);
 }
 async function hit(q){
   if(key){await reach(q);await p.keyboard.press('Enter')}
   else if(touch)await p.tap(q);
   else await p.click(q);
 }
 const act=k=>hit('[data-action="'+k+'"]'),num=n=>hit('#klaips-lab [data-num="'+n+'"]');
 const shot=n=>p.screenshot({path:'ovens/'+n+'.png'});
 const good=async n=>assert.equal(await p.locator('.ov-dots [data-filled=true]').count(),n);
 const snap=w===1200&&theme==='light'&&scenario==='clean';
 const expected=[[2,2,'equal','B','vienlīdz labi'],[2,4,'A','A','no 4 °C uz 2 °C'],[1,0,'B','B','no 0 °C uz 1 °C']];
 const counts=[];
 if(scenario==='help'){
   await hit('[data-detail=more]>summary');await act('new');assert.match(await p.innerText('#bread-dialog'),/Tiešām sākt citu/);
   await hit('#bread-cancel');await act('reveal');await hit('#bread-accept');
   assert.match(await p.innerText('.ov-result'),/Ar palīdzību/);await act('improve');
   assert.equal(await p.locator('.ov-result').count(),0);
   await hit('[data-detail=hint]>summary');await hit('[data-detail=hint]>summary');
 }
 for(let i=0;i<3;i++){
   await hit('[data-series=A]');
   assert.match(await p.innerText('.ov-path'),new RegExp('Krāsns '+(i+1)+' no 3'));
   const [a,b,best,plan,msg]=expected[i];
   let count=0;
   const wrong=scenario==='error'&&i===1;
   if(i)assert.match(await p.innerText('.goal-bars'),/3 \/ 3/);
   for(let j=0;j<10;j++){
     if(j)await act('nextTin');
     await good(0);
     if(!i&&!j)await hit('[data-half="1"]');
     async function half(n){
       const v=await p.locator('.turn-sources button').allTextContents();
       const m=v.map(Number).reduce((x,y)=>x+y)/6;
       if(await p.locator('#klaips-lab [data-cmd=rest]').count())await hit('#klaips-lab [data-cmd=rest]');
       else for(let k=0;k<6;k++)await num(k);
       if(wrong&&!j&&n===1){
         const other=await p.locator('#klaips-lab [data-num]:not([data-num="'+m+'"])').first().getAttribute('data-num');
         await num(other);assert.match(await p.innerText('.goal-bars'),/0 \/ 3/);
       }
       await num(m);count++;await good(n);return m;
     }
     const x=await half(1);
     if(!i&&!j){
       assert.match(await p.innerText('.ov-dots'),/● Pēc/);
       if(!key){await p.reload();await good(1)}
       if(snap)await shot('01-progress');
     }
     await act('otherHalf');const y=await half(2);
     await num((x+y)/2);count++;await good(3);
     if(!await p.locator('[data-action=nextTin]').count())break;
   }
   counts.push(count);
   await hit('#klaips-lab [data-action=turnView]');
   for(const v of [a,b]){
     if(key){await reach('#turn-distance');await p.keyboard.type(String(v));await p.keyboard.press('Enter')}
     else{await p.fill('#turn-distance',String(v));await act('judge')}
   }
   await hit('[data-action=judge][value='+best+']');await hit('[data-action=judge][value='+plan+']');
   const box=p.locator('.ov-result');
   assert.ok((await box.innerText()).includes(msg));
   assert.equal(await box.locator('[data-primary]').count(),1);
   const stars=wrong?2:scenario==='help'?1:3;
   assert.equal(await box.locator('h2 [role=img]').getAttribute('aria-label'),stars+' no 3 zvaigznēm');
   const r=await box.boundingBox();
   assert.ok(r.y>=-1&&r.y+r.height<=h+1&&await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),JSON.stringify({w,h,r}));
   if(snap&&i!==1)await shot(i?'03-kopsavilkums':'02-rezultats');
   if(i===2&&w===375&&h===667&&theme==='dark')await shot('04-telefons');
   if(i===2&&process.env.AXE_FILE)assert.deepEqual(await p.evaluate(async()=> (await axe.run()).violations.map(v=>[v.id,v.nodes[0].target])),[]);
   if(scenario!=='clean'&&stars<3){
     await act('improve');await act('reveal');await hit('#bread-accept');
     assert.match(await box.innerText(),/Labākais rezultāts/);break;
   }
   if(!key){const before=await box.innerText();await p.reload();assert.equal(await box.innerText(),before)}
   if(i<2)await act('nextOven');
   else{assert.match(await p.innerText('[data-mood="2"]'),/✓/);assert.equal(await box.locator('.ov-total [role=img]').count(),3);await act('toTrio');assert.equal(await p.getAttribute('[data-mood="3"]','aria-pressed'),'true')}
 }
 assert.deepEqual(errors,[]);
 if(scenario==='clean')assert.deepEqual(counts,[9,3,3]);
 console.log('PASS',kind,w,h,theme,scenario,counts.join('+'));await p.close();
}
(async()=>{
 const b=await chromium.launch();
 try{
  for(const [w,h] of [[1200,900],[375,667],[320,640],[375,812],[768,900]])for(const t of ['light','dark'])
    await play(b,w<500?'touch':w===768&&t==='light'?'keys':'mouse',w,h,t);
  for(const s of ['error','help'])await play(b,'mouse',1200,900,'dark',s);
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
