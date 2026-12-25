// Complete the four cases through their visible controls. No game state is seeded here.
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const url=require('node:url').pathToFileURL(require('node:path').resolve('index.html')).href;
const fs=require('node:fs');fs.mkdirSync('short',{recursive:true});
const errors=[],layout=[];
async function play(b,w,h,theme,mode){
 const p=await b.newPage({offline:true,colorScheme:theme,viewport:{width:w,height:h},hasTouch:mode==='touch',reducedMotion:'reduce'});
 p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
 p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())});
 p.setDefaultTimeout(4500);
 if(process.env.AXE_FILE)await p.addInitScript({path:process.env.AXE_FILE});
 const scan=async stage=>{
   if(!process.env.AXE_FILE)return;
   const bad=await p.evaluate(async()=> (await axe.run()).violations.map(v=>[v.id,v.nodes.map(n=>n.target[0]),v.nodes[0].failureSummary]));
   if(bad.length){console.log('axe',w,theme,stage,JSON.stringify(bad));errors.push([stage,bad])}
 };
 const hit=q=>mode==='touch'?p.tap(q):mode==='keys'?p.press(q,'Enter'):p.click(q);
 const c=(k,i)=>hit('[data-case="'+k+'"]'+(i===undefined?'':'[data-i="'+i+'"]'));
 const read=()=>p.evaluate(()=>JSON.parse(sessionStorage.getItem('bread.detective.session.v1')));
 const adjust=async(q,n)=>{let a=Number(await p.inputValue(q));for(let i=0;i<Math.abs(n-a);i++)await p.press(q,n<a?'ArrowLeft':'ArrowRight');assert.equal(+await p.inputValue(q),n)};
 const basket=n=>adjust('#mk-basket',n),heat=n=>adjust('#mk-adjust',n);
 const title=async n=>assert.match(await p.innerText('.cap .tag'),new RegExp('Lieta '+n+' no 4','i'));
 const shot=async n=>{if(w===1200&&theme==='light')await p.locator('#rausu-lieta').screenshot({path:'short/'+n+'.png'})};
 const watch=async stage=>{
   assert.equal(await p.getAttribute('#rausu-lieta','data-stage'),stage);await scan(stage);
   if(stage==='probe'||stage==='door'){
     const wraps=await p.locator('[data-case=guess],[data-case=solve]').evaluateAll(nodes=>nodes.filter(n=>{
       const range=document.createRange();range.selectNodeContents(n);
       return range.getClientRects().length>1||n.scrollWidth>n.clientWidth+1;
     }).map(n=>n.textContent));
     assert.deepEqual(wraps,[]);
   }
   if(stage!=='won'){
     await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))));
     const rects=await p.locator('#rausu-lieta').evaluate(el=>[...el.querySelectorAll('.case-instruction,.pan,.slider,.witnesses,.suspects,.leveler,.mc-answers,.mc-clue:not(:empty),.mc-feedback:not(:empty),[data-case=check],[data-case=probe],[data-case=door],[data-case=continue]:not([hidden])')].filter(v=>v.offsetHeight).map(v=>{
       const {top,bottom}=v.getBoundingClientRect();return [v.className,Math.round(top),Math.round(bottom)]
     }));
     if(rects.some(([,a,z])=>a<0||z>h+1)){layout.push([w,h,stage,rects]);console.log('outside',JSON.stringify(layout.at(-1)))}
     if(w===320&&theme==='light')await p.screenshot({path:'checks/'+stage+'.png'});
   }
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),stage+' overflow');
 };
 console.log('RUN',w,h,theme,mode);
 await p.goto(url+'?skats=klaips');await title(1);await watch('hunt');
 for(const [i,x] of [[3,0],[0,-4],[1,4],[2,2]]){await heat(x);await c('mark',i)}
 await c('continue');await watch('calc');await c('undo',4);await c('undo',-4);await watch('balance');
 if(mode==='touch'){await c('equation');await scan('equation');await p.fill('[data-answer-key=hotField]','222');await c('calculate')}
 else {await basket(222);await c('check')}
 await watch('won');assert.equal(await p.locator('.quotes').count(),0);
 assert.equal(await p.locator('#rausu-lieta button.main:visible').count(),1);
 await c('next');await title(2);await watch('probe');
 const turn=mode==='keys'?-1:1;
 await heat(turn);await c('probe');await watch('probe');
 for(const [i,t] of [221,219,219,220,221].entries())if(i)await c('guess',i*1000+t);
 await c('door');await watch('door');await shot('01-pipars');
 assert.equal(await p.locator('#mk-basket').count(),0);
 const words=await p.innerText('.spoken');assert.match(words,/Brūnāks/);
 assert.equal(words.includes('Nevienu'),turn===-1);await c('solve',221);await watch('won');
 await c('next');await title(3);await watch('liar');await heat(4);await watch('liar');await c('suspect',2);await watch('mirror');await shot('02-spogulis');
 assert.equal(await p.innerText('.reflected'),'222');assert.equal(await p.locator('#mk-basket').count(),0);
 await c('solve',218);await watch('won');assert.match(await p.innerText('.location'),/skatlog/i);
 await c('next');await title(4);await watch('balance');assert.equal(await p.locator('.weights svg').count(),3);
 if(mode==='keys'){
   await c('equation');await scan('pair formula');
   for(const [key,n] of Object.entries({sumField:432,coldField:216,hotField:222}))await p.fill('[data-answer-key='+key+']',String(n));
   await c('calculate');
 }else{
   await basket(222);await c('basket',1);await basket(223);
   assert.ok(await p.isDisabled('[data-case=tie]'));
   for(let i=0;i<3;i++)await c('check');
   await watch('balance');
   assert.equal(await p.locator('.two-goals [data-met=false]').count(),2);
   assert.match(await p.innerText('.mc-feedback'),/Florence/);assert.equal((await read()).caseHelp,false);
   await basket(217);await c('basket',0);await basket(223);await c('tie');await c('check');
   await watch('balance');await shot('03-virve');
   if(w===375&&h===667&&theme==='light')await p.screenshot({path:'short/05-telefons.png'});
   await basket(224);assert.equal((await read()).second,218);await c('tie');await c('tie');
   await basket(222);assert.equal((await read()).second,216);
   await c('check');
 }
 await watch('won');const s=await read();assert.equal(s.helpPages,0);assert.equal(s.caseFirst,mode==='keys');
 assert.match(await p.innerText('[data-mood="0"]'),/✓/); // Only after the fourth case.
 assert.equal(await p.locator('#rausu-lieta button.main:visible').count(),1);
 assert.ok(await p.isVisible('button.main[data-action=toFive]'));
 if(w===1200&&theme==='light')await shot('last');
 await hit('[data-action=pauseCases]');assert.match(await p.innerText('#bread-game'),/Vieta saglabāsies/);
 // Continue past a completed investigation. The original result must still be there.
 assert.match(await p.innerText('.stavs:first-of-type'),/1 no 4 daļām/);
 await hit('[data-start="3"]');
 assert.equal(await p.getAttribute('[data-mood="1"]','aria-pressed'),'true');
 await hit('[data-mood="0"]');await watch('won');
 await hit('[data-action=toFive]');assert.equal(await p.getAttribute('[data-mood="1"]','aria-pressed'),'true');
 await hit('[data-mood="0"]');await c('next');await scan('archive');assert.equal(await p.locator('[data-case=file]').count(),5);
 if(w===1200&&theme==='light')await p.locator('#rausu-lieta').screenshot({path:'short/04-arhivs.png'});
 await c('file',2);await c('hint');await scan('marks');
 assert.match(await p.innerText('.mc-clue'),/nav nulle.*Magone −2/);
 await p.close();console.log('PASS',w,h,theme,mode);
}
(async()=>{
 const b=await chromium.launch();
 try{
  for(const t of ['light','dark'])for(const [w,h,m] of [[1200,900,'mouse'],[375,667,'touch'],[375,812,'touch'],[320,640,'touch'],[768,900,'keys']]){
    if(process.argv[2]==='axe'&&!((w===375&&h===667&&t==='light')||(w===768&&t==='dark')))continue;
    if(process.argv[2]==='small'&&(w!==320||t==='dark'))continue;
    if(process.argv[2]==='fast'&&(t==='dark'||![1200,375,768].includes(w)||h===812))continue;
    await play(b,w,h,t,m);
  }
  assert.deepEqual(errors,[]);assert.deepEqual(layout,[]);
 }finally{await b.close()}
})();
