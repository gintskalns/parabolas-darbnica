// Run with BREAD_BASE pointing to the signed three-oven HTML.
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const path=f=>require('node:url').pathToFileURL(require('node:path').resolve(f)).href;
const url=path('index.html'),key='klaips.ovens.v1';
require('fs').mkdirSync('fixes',{recursive:true});
(async()=>{
 const b=await chromium.launch(),errors=[];
 try{
 for(const [width,height] of [[375,667],[375,812],[320,640]])for(const colorScheme of ['light','dark']){
   const p=await b.newPage({offline:true,colorScheme,viewport:{width,height},reducedMotion:'reduce'});
   p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(7500);
   const hit=q=>p.press(q,'Enter'),act=k=>hit('[data-action='+k+']');
   await p.goto(url+'?skats=klaips');await hit('[data-mood="2"]');
   const fit=async()=>{
     const rects=await p.evaluate(()=>[...document.querySelectorAll('#turn-question,.turn-sources button')].map(e=>{
       const {top,bottom}=e.getBoundingClientRect();return [Math.round(top),Math.round(bottom)]
     }));
     console.log(width,height,colorScheme,JSON.stringify(rects));
     assert.equal(rects.length,7);assert.ok(rects.every(([t,y])=>t>=0&&y<=height));
   };
   await fit();
   if(width===375&&height===667&&colorScheme==='light')await p.screenshot({path:'fixes/phone.png'});
   await hit('[data-half="1"]');await fit();
   await hit('[data-half="0"]');await hit('.turn-head [data-action=turnView]');
   const step=async()=>{assert.match(await p.innerText('.ov-path [aria-current]'),/1 Aprēķini/);await fit()};
   const other=async()=>{await hit('[data-detail=more]>summary');await act('new');await hit('#bread-accept');await step()};
   await other();
   if(width!==375||height!==667||colorScheme!=='light'){await p.close();continue}
   await p.goto(url+'?skats=rudis');await hit('[data-deg="222"]');
   assert.equal(await p.locator('.rd-actions .rd-next:visible').count(),1);
   assert.ok(await p.isVisible('.rd-next[data-case=rd-next]'));await hit('[data-case=rd-next]');
   assert.equal(await p.getAttribute('#rausu-lieta','data-stage'),'probe');
   await p.close();
 }
 const p=await b.newPage({offline:true,viewport:{width:1200,height:900}});
 p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(6000);
 const c=q=>p.click(q),act=k=>c('[data-action='+k+']'),read=()=>p.evaluate(k=>JSON.parse(sessionStorage.getItem(k)),key);
 const solve=async()=>{
   const v=(await p.locator('.turn-sources button').allTextContents()).map(Number);
   assert.equal(v.length,6);
   const num=n=>c('#klaips-lab [data-num="'+n+'"]');
   if(await p.locator('[data-cmd=rest]').count())await c('[data-cmd=rest]');else for(let i=0;i<6;i++)await num(i);
   await num(v.reduce((a,b)=>a+b)/6);
 };
 await p.goto(path(process.env.BREAD_BASE||'checks/review/preview/klaips-sezona/index.html')+'?skats=plats');await solve();
 const old=await read();await p.goto(url+'?skats=plats');
 await p.evaluate(([k,o])=>sessionStorage.setItem(k,JSON.stringify(o)),[key,old]);await p.reload();
 assert.equal((await read()).turn.clean,1);
 for(let i=0;i<2;i++){await act('nextTin');await solve()}
 const before=await read();
 const compare=()=>c('#klaips-lab [data-action=turnView]');
 const start=async()=>{assert.match(await p.innerText('.ov-path [aria-current]'),/1 Aprēķini/);assert.equal((await read()).turn.streak,3);await c('[data-series=B]');await solve();assert.equal((await read()).turn.auto,9)};
 const reset=async()=>{await p.evaluate(([k,o])=>sessionStorage.setItem(k,JSON.stringify(o)),[key,before]);await p.reload();await compare()};
 const answer=async n=>{await p.fill('#turn-distance',n);await act('judge')};
 await compare();await c('[data-detail=more]>summary');await act('new');await c('#bread-accept');await start();
 await reset();await answer('');assert.match(await p.innerText('#bread-feedback'),/Vispirms ieraksti/);
 assert.equal((await read()).turn.streak,3);
 for(const [i,[a,d,best,plan]] of [['2 °C','2°','equal','B'],['2','4','A','A'],['1','0','B','B']].entries()){
   if(i){await act('nextOven');await start();await compare()}
   await answer(a);await answer(d);
   for(const v of [best,plan])await c('[data-action=judge][value='+v+']');
   assert.equal((await read()).oven.score,3);
 }
 await act('extraOven');await p.screenshot({path:'fixes/extra.png'});await start();
 await reset();await answer('9');assert.equal((await read()).turn.streak,0);
 await answer('2');await answer('2');for(const v of ['equal','B'])await c('[data-action=judge][value='+v+']');
 assert.equal((await read()).oven.score,2);
 // A previously corrected tin followed by three clean ones qualifies for carry-over.
 await reset();await p.evaluate(([k,o])=>{o.turn.errors=1;sessionStorage.setItem(k,JSON.stringify(o))},[key,before]);
 await p.reload();await compare();await answer('2');await answer('2');for(const v of ['equal','B'])await c('[data-action=judge][value='+v+']');
 await act('improve');await start();
 assert.deepEqual(errors,[]);console.log('PASS L1-L5 tray, navigation and parent state');
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
