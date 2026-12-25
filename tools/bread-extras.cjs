const {chromium}=require('playwright'),assert=require('node:assert/strict');
const url=require('node:url').pathToFileURL(require('node:path').resolve('index.html')).href+'?skats=rudis';
const errors=[];
async function run(b,w){
 const p=await b.newPage({offline:true,colorScheme:w<500?'dark':'light',viewport:{width:w,height:812},hasTouch:w<=375,reducedMotion:'reduce'});
 p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(5800);
 const hit=q=>w<500?p.tap(q):w===768?p.press(q,'Enter'):p.click(q);
 const rd=k=>hit('[data-rd='+k+']'),block=i=>'[data-block="'+i+'"]';
 await p.goto(url);await hit('.rd-blocks summary');
 if(w===1200)await p.dragAndDrop(block(0),block(1));
 else{await hit(block(0));await hit(block(1))}
 assert.equal(await p.locator('[data-block]').count(),1);
 assert.match(await p.innerText('.rd-blocks [role=status]'),/4 pretēju.*−2/);
 await rd('restore');assert.equal(await p.locator('[data-block]').count(),3);
 await hit('[data-deg="222"]');await hit('[data-case=rd-transfer]');await rd('formula');
 await p.fill('#rd-length','8');await p.fill('#rd-band','4');await p.click('[data-rd=change][data-proof-choice="2"]');await p.click('[data-rd=enough][data-proof-choice="2"]');
 await hit('.rd-extra summary');
 for(const [x,a,b,len,correct] of [['+4,1','220','228','8',false],['+1,5','217,5','225,5','6',false],['+1,5','217,5','225,5','8',true],['−2.25','213.75','221.75','8',true]]){
   for(const [i,t] of [x,a,b,len].entries())await p.locator('.rd-extra input').nth(i).fill(t);
   await rd('half-check');
   assert.equal((await p.innerText('.rd-extra [role=status]')).includes('✓'),correct);
 }
 await p.reload();
 // Earlier invalid answers keep the generalization, without first-try gold.
 assert.match(await p.locator('#bread-book [data-page="6"]').textContent(),/Der jebkuram skaitlim/);
 assert.equal(await p.locator('#bread-book .rd-master').count(),0);
 await rd('continue');await hit('.rd-lines summary');
 await p.selectOption('.rd-lines select','2');await p.locator('.rd-lines input').nth(0).fill('218');
 await p.locator('.rd-lines input').nth(1).fill('222');
 await rd('plot');
 assert.match(await p.innerText('.rd-compare'),/prognozēti pareizi/);
 assert.equal(await p.locator('.rd-graph circle').count(),20);
 for(let i=0;i<5;i++){
   await hit('[data-rdline="'+i+'"]');
   assert.equal(await p.locator('.rd-graph circle[data-series="'+i+'"]').count(),4);
 }
 if(w===1200){
   await p.click('.rd-graph circle[data-series="4"]:nth-of-type(4)');
   assert.match(await p.innerText('.rd-compare'),/75 %/);
 }
 assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);
 await rd('plan');assert.equal(await p.isVisible('.rd-lines'),false);
 console.log('PASS',w,'blocks, half-degree proof, notebook, forecast, 20 graph points');await p.close();
}
(async()=>{
 const b=await chromium.launch();
 try{await Promise.all([375,1200,768,320].map(w=>run(b,w)));assert.deepEqual(errors,[])}finally{await b.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
