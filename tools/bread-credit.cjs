// P9. Work entirely from visible readings. Never seed the game journal.
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const url=require('node:url').pathToFileURL(require('node:path').resolve('index.html')).href+'?skats=';
async function test(browser,turn){
 const p=await browser.newPage({offline:true,viewport:{width:375,height:812},hasTouch:true,colorScheme:'dark',reducedMotion:'reduce'});
 p.setDefaultTimeout(4800);
 const start=async()=>{if(turn&&p.url().startsWith('file:'))await p.evaluate(()=>sessionStorage.removeItem('klaips.ovens.v1'));await p.goto(url+(turn?'plats':'vienmeriba'));await p.waitForSelector('.mean-goal')};
 const c=q=>p.locator(q).first().click(),num=n=>c('#klaips-lab [data-num="'+n+'"]');
 const tally=async (a,b)=>assert.deepEqual(await p.locator('.goal-count b').allTextContents(),[a+' / 5',b+' / 3']);
 async function solve(i,hint=false){
   if(turn){
    await c('[data-series="'+(i<5?'B':'A')+'"]');
    await c('#bread-tray [data-piece="'+i%5+'"]');
    if(i===5)await c('[data-half="0"]');
   }else if(i)await c('[data-cmd=next]');
   async function divide(){
     if(!i){await num(0);await c('[data-cmd=rest]')}
     if(hint)await c('[data-action=division]');
     const m=parseInt(await p.innerText('#klaips-lab .sum'),10)/6;
     return m;
   }
   if(turn){
    async function half(use){
     const n=await p.locator('.turn-sources button').allTextContents();
     const m=n.map(Number).reduce((a,b)=>a+b)/6;
     if(await p.locator('[data-cmd=rest]').count())await c('[data-cmd=rest]');else for(let k=0;k<6;k++)await num(k);
     if(use)await c('[data-action=division]');
     await num(m);return m;
    }
    const a=await half(hint);
    if(i>=5){await c('[data-action=otherHalf]');const b=await half(false);await num((a+b)/2)}
   }else await num(await divide());
 }
 await start();
 for(let i=0;i<3;i++){await solve(i,true);await tally(0,0)}
 assert.equal(await p.locator('.mean-log li',{hasText:'Ar mājienu'}).count(),3);
 if(!turn){await c('.mean-history summary');await p.locator('.b-card').screenshot({path:'ekranatteli/07-majiens.png'})}
 await start();
 for(let i=0;i<5;i++)await solve(i,i===2);
 await tally(4,2);await solve(5);assert.match(await p.innerText('.mean-award'),/atklāja/);
 await start();
 await c('[data-detail=hint] summary');
 for(let i=0;i<3;i++)await solve(i);
 await tally(0,0);
 await start();await c('[data-action=reveal]');await c('#bread-accept');
 if(turn)await c('[data-detail=more]>summary');
 await c('[data-action=retry]');
 for(let i=0;i<3;i++)await solve(i);await tally(0,0);
 console.log('PASS P9',turn?'turn':'tiles','hint x3, mixed sequence, open hint, solution retry');
 await p.close();
}
(async()=>{const b=await chromium.launch();try{await Promise.all([test(b,true),test(b,false)])}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
