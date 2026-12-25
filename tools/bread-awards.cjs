// Run from the project root. Fixtures only select the starting case.
// All answers, helps, retries and changes of page go through real controls.
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const url=require('node:url').pathToFileURL(require('node:path').resolve('index.html')).href;
require('node:fs').mkdirSync('balvas',{recursive:true});
const errors=[];
async function run(b,mode,num=0,h=0,formula=false){
 const p=await b.newPage({offline:true,colorScheme:'light',reducedMotion:'reduce',
   viewport:{width:h?375:1200,height:h||900},hasTouch:!!h});
 p.setDefaultTimeout(4500);
 p.on('pageerror',e=>errors.push(e.message));
 const hit=q=>h?p.tap(q):p.click(q);
 const c=(k,i)=>hit('[data-case="'+k+'"]'+(i===undefined?'':'[data-i="'+i+'"]'));
 const rd=k=>hit('[data-rd='+k+']'), act=k=>hit('[data-five='+k+']');
 const pick=n=>hit('[data-deg="'+n+'"]');
 const journal=()=>p.evaluate(()=>JSON.parse(sessionStorage.getItem('bread.detective.session.v1')));
 const adjust=async(q,n)=>{const a=Number(await p.inputValue(q));for(let i=0;i<Math.abs(n-a);i++)await p.press(q,n<a?'ArrowLeft':'ArrowRight')};
 const basket=n=>adjust('#mk-basket',n),heat=n=>adjust('#mk-adjust',n);
 const help=mode==='help',early=mode==='early',wrong=mode==='wrong',tools=mode==='tools',again=mode==='again';
 const hints=async()=>{if(help)for(let i=0;i<4;i++)await c('hint')};
 const label=n=>p.locator('#bread-book [data-page="'+n+'"] .merit-help');
 const check=async(n,a,g)=>{
   const s=await journal();
   assert.ok(s.pages&1<<(n-1));assert.equal(!!(s.helpPages&1<<(n-1)),a);
   assert.equal(await label(n).count(),Number(a));
   assert.equal(n===7?s.leverGold:s.caseFirst,g);
   if(n<6)assert.equal(!!s.gold,g);
 };
 console.log('RUN',mode,num,h,formula);
 await p.goto(url+(h||again?'?skats=rudis':'?skats=klaips'));
 if(h){
   if(formula)await rd('formula');
   await pick(222);await c('rd-transfer');await rd('formula');
   await p.fill('#rd-length','8');await p.fill('#rd-band','4');
   for(const q of ['.rd-test','.rd-reply']){
     const rect=await p.locator(q).boundingBox();
     assert.ok(rect&&rect.y>=0&&rect.y+rect.height<=h+1,JSON.stringify([q,rect]));
   }
   if(h===667&&formula)await p.screenshot({path:'balvas/03-telefons.png'});
   await p.click('[data-rd=change][data-proof-choice="2"]');await p.click('[data-rd=enough][data-proof-choice="2"]');
   await hit('.rd-extra summary');
   for(const [i,t] of ['+1,5','217,5','225,5','8'].entries())await p.locator('.rd-extra input').nth(i).fill(t);
   await rd('half-check');assert.equal(await p.locator('#bread-book .rd-master').count(),1);
   await rd('continue');await rd('plan');await hit('[data-speed="2"]');
   await p.fill('#rd-factor','0,5');await p.fill('#rd-gap','6');await rd('check');
   await p.fill('#rd-gap','4');await rd('check');
   assert.doesNotMatch(await p.innerText('.rd-finish'),/Aprēķināts pirms/);
 }else if(num===7){
   await hit('[data-mood="1"]');
   if(early){await act('hint');await p.reload();await hit('[data-mood="1"]')}
   await rd('formula');await p.fill('#rd-length','8');await p.fill('#rd-band','4');
   await p.click('[data-rd=change][data-proof-choice="2"]');await p.click('[data-rd=enough][data-proof-choice="2"]');
   if(await p.isVisible('[data-rd=continue]'))await rd('continue');
   await act('wind2');await act('showSteam');
   for(let i=0;i<4;i++)await p.press('[data-pin=vent]','ArrowLeft');
   await act('steamRun');await act('steamEnd');await act('showLevers');await act('key0');
   if(help)for(let i=0;i<5;i++)await act('lvhint');
   if(wrong)await act('bake');
   for(let i=0;i<2;i++)await p.press('[data-dial=all]','ArrowRight');
   await p.press('[data-dial=pair]','Home');await act('bake');
   await check(7,help||early,mode==='clean');
   await p.reload();await check(7,help||early,mode==='clean');
 }else{
   if(num>1)await p.evaluate(n=>sessionStorage.setItem('bread.detective.session.v1',
     JSON.stringify({num:n-1,stage:n===4?'liar':'balance',basket:220,second:220,work:{}})),num);
   if(process.env.AXE_FILE&&num===4&&help)await p.addInitScript({path:process.env.AXE_FILE});
   if(num>1)await p.reload();
   if(num===4&&mode==='clean'){
     await hit('.materials summary');await c('repair');await c('back');
   }
   const liar=async()=>{await heat(4);await c('suspect',2)};
   const pair=async()=>{await basket(222);await c('basket',1);await basket(216);await c('check')};
   if(again){await pick(218);await pick(222);await p.click('.rd-more summary');await c('rd-restart');await p.reload()}
   if(early||help)await c('hint');
   if(num===1){
     if(tools){await c('ledger');await hit('.materials summary')}
     for(const [i,x] of [[3,0],[0,-4],[1,4],[2,2]]){await heat(x);await c('mark',i)}
     await c('continue');await hints();await c('undo',4);await c('undo',-4);
   }else if(num===4)await liar();
   if(early)await p.reload();
   if(again||tools){
     await c('rd-chart');await hit('.rd-blocks summary');await rd('formula');await pick(222);
   }else{
     await hints();
     if(wrong){if(num===4)await c('solve',223);else await c('check')}
     if(num===5)await pair();
     else if(num===4)await c('solve',218);
     else{await basket(222);await c('check')}
   }
   await check(num,early||help,tools||mode==='clean');
   if(help&&num===1){
     await p.click('.rd-more summary');await c('rd-restart');
     for(const [i,x] of [[3,0],[0,-4],[1,4],[2,2]]){await heat(x);await c('mark',i)}
     await c('continue');await c('undo',4);await c('undo',-4);await c('rd-chart');await pick(222);
     await check(1,false,false);
     assert.match(await p.innerText('.rd-recap'),/Tagad jau patstāvīgi!/);
   }
   if(help&&num===4){
     await hit('#bread-book summary');
     if(process.env.AXE_FILE){
       const violations=await p.evaluate(async()=> (await axe.run(document.querySelector('#bread-book'))).violations.map(v=>v.id));
       assert.deepEqual(violations,[]);
     }
     await p.locator('#bread-book').screenshot({path:'balvas/01-palidziba.png'});
     await c('practice',4);
     assert.equal((await journal()).num,6);
     await liar();await c('solve',216);
     assert.match(await p.innerText('#rausu-lieta'),/Tagad jau patstāvīgi!/);
     await p.locator('#rausu-lieta').screenshot({path:'balvas/02-patstavigi.png'});
     await p.reload();assert.equal(await label(4).count(),0);
     assert.equal((await journal()).helpPages&8,0);
   }
 }
 await p.close();console.log('PASS',mode,num,h,formula);
}
(async()=>{
 const b=await chromium.launch();
 try{
   for(const n of [1,4,5,7])for(const mode of ['clean','wrong','early','help']){
     if(!process.argv[2]||process.argv[2]===String(n))await run(b,mode,n);
   }
   if(!process.argv[2]||process.argv[2]==='tools')for(const mode of ['again','tools'])await run(b,mode,1);
   if(!process.argv[2]||process.argv[2]==='phone')for(const h of [667,812])for(const f of [true,false])await run(b,'phone',0,h,f);
   assert.deepEqual(errors,[]);
 }finally{await b.close()}
})();
