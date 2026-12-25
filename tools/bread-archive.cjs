// Migrate real session records and solve each notebook retry through its UI.
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const path=require('node:path');
const link=file=>require('node:url').pathToFileURL(path.resolve(file)).href;
const url=link('index.html');
const key='bread.detective.session.v1';
(async()=>{
 const b=await chromium.launch();
 try{
 const p=await b.newPage({offline:true,colorScheme:'dark',viewport:{width:375,height:667},reducedMotion:'reduce'});
 p.setDefaultTimeout(5000);
 const errors=[];p.on('pageerror',e=>{errors.push(e.message);console.log(e.message)});
 const read=()=>p.evaluate(key=>JSON.parse(sessionStorage.getItem(key)),key);
 const seed=async data=>{await p.evaluate(([key,value])=>sessionStorage.setItem(key,JSON.stringify(value)),[key,data]);await p.reload()};
 const c=(k,i)=>p.click('[data-case="'+k+'"]'+(i===undefined?'':'[data-i="'+i+'"]'));
 const five=k=>p.click('[data-five="'+k+'"]');
 const move=async(q,n)=>{let a=+await p.inputValue(q);for(let i=0;i<Math.abs(n-a);i++)await p.press(q,n<a?'ArrowLeft':'ArrowRight')};
 const heat=n=>move('#mk-adjust',n),basket=n=>move('#mk-basket',n);
 if(process.env.BREAD_BASE){
   const old=await b.newPage({offline:true,reducedMotion:'reduce'});
   old.on('pageerror',e=>errors.push(e.message));await old.goto(link(process.env.BREAD_BASE));
   const initial=await old.evaluate(key=>JSON.parse(sessionStorage.getItem(key)),key);
   assert.ok(initial&&!initial.version&&initial.work);
   await p.goto(url+'?skats=klaips');let total=0;
   for(const [num,steps] of [[0,'hunt calc balance choose won'],[1,'balance choose won'],[2,'probe balance won'],[3,'liar truth balance won'],[4,'balance won'],[9,'liar truth balance won'],[10,'balance won'],[438,'won']]){
     for(const stage of steps.split(' ')){
       const data={...initial,num,stage,tries:1,turn:1,shift:1,solved:31,pages:255,stamps:31,gold:19,seenPlaces:127,helpPages:3,
         found:num===0&&stage!=='hunt'?15:0,calc:num===0&&stage!=='hunt'&&stage!=='calc'?2:0,
         basket:num===0?222:218,second:217,work:{case0:'done',case1:'gold'},caseHelp:true};
       await old.evaluate(([key,d])=>sessionStorage.setItem(key,JSON.stringify(d)),[key,data]);await old.reload();
       const saved=await old.evaluate(key=>JSON.parse(sessionStorage.getItem(key)),key);
       assert.equal(saved.num,num);assert.equal(saved.stage,stage);
       await seed(saved);
       const s=await read();
       for(const k of ['num','gold','pages','stamps','seenPlaces','helpPages','found','work','turn','solved','basket','second'])assert.deepEqual(s[k],saved[k],[num,stage,k].join(' '));
       assert.match(await p.innerText('#bread-book summary'),/Galvenais detektīvs/);
       if(num===1&&stage==='balance')assert.match(await p.innerText('.cap .tag'),/Arhīvs/i);
       assert.ok(await p.isVisible('#rausu-lieta h3'));total++;
     }
   }
   await old.close();console.log('PASS migrated',total,'original rendered steps');
 }
 await p.goto(url+'?skats=klaips');
 for(let n=1;n<=8;n++){
   console.log('Retry',n);
   await seed({version:2,num:3,stage:'won',pages:255,helpPages:255,finished:7,work:{case0:'done',case3:'done'},helpCards:1,probeStep:1});
   await p.click('#bread-book summary');await c('practice',n);
   if(n===1){
     assert.equal((await read()).alternate,true);
     for(const [i,x] of [[3,0],[0,-4],[1,4],[2,4]]){await heat(x);await c('mark',i)}
     await c('continue');await c('undo',4);await c('undo',-4);await c('rd-chart');
     await p.click('[data-deg="224"]');assert.equal((await read()).gold,0);
   }
   if(n===2){await basket(220);await c('check')}
   if(n===3){
     await heat(-1);await c('probe');
     for(const [i,t] of [224,216,216,220].entries())await c('guess',i*1000+t);
     await c('door');await c('solve',224);
   }
   if(n===4){await heat(4);await c('suspect',2);await p.reload();await c('solve',216)}
   if(n===5){await basket(224);await c('basket',1);await basket(218);await c('tie');await p.reload();assert.equal((await read()).tied,true);await c('check')}
   if(n===6){
     await p.click('[data-rd=formula]');await p.fill('#rd-length','8');await p.fill('#rd-band','4');
     await p.click('[data-rd=change][data-proof-choice="2"]');await p.click('[data-rd=enough][data-proof-choice="2"]');
   }
   if(n===7){await five('key2');await move('[data-dial=all]',-2);await move('[data-dial=pair]',4);await five('bake')}
   if(n===8){await five('choose');await p.click('[data-loaf="2"]');await p.click('[data-loaf="0"]');await five('sliceTurn');await five('ends')}
   assert.equal((await read()).helpPages,255^(1<<(n-1)));
   assert.match(await p.innerText('#gradi-rausi'),/Tagad jau patstāvīgi!/);
   await p.reload();assert.equal(await p.locator('#bread-book [data-page="'+n+'"] .page-retry').count(),0);
   if(n===4){await c('next');assert.equal((await read()).num,4)}
 }
 assert.deepEqual(errors,[]);console.log('PASS 8 independent upgrades and return');
 }finally{await b.close()}
})();
