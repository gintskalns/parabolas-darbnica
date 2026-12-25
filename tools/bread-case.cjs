// First case acceptance tests. The saved journal is read only after UI actions.
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const url=require('node:url').pathToFileURL(require('node:path').resolve('index.html')).href;
const fast=url+'?skats=rudis';
async function run(browser){
 const p=await browser.newPage({offline:true,reducedMotion:'reduce',viewport:{width:375,height:667},hasTouch:true});
 const errors=[];p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(4800);
 const journal=()=>p.evaluate(()=>JSON.parse(sessionStorage.getItem('bread.detective.session.v1')));
 const c=(k,i)=>p.tap('[data-case="'+k+'"]'+(i===undefined?'':'[data-i="'+i+'"]'));
 const adjust=async(q,n)=>{const a=Number(await p.inputValue(q));for(let i=0;i<Math.abs(n-a);i++)await p.press(q,n<a?'ArrowLeft':'ArrowRight')};
 const pick=n=>p.tap('[data-deg="'+n+'"]');
 await p.goto(fast);
 await pick(222);
 let s=await journal();
 assert.equal(s.pages,0);assert.ok(s.gold&&s.stamps);assert.equal(s.tries,0);
 assert.match(await p.innerText('.rd-recap'),/Atrasts ar pirmo mēģinājumu.*Svaru pārbaudes · 0/);
 await p.click('.rd-more summary');await c('rd-restart');await p.reload();
 assert.ok(await p.isVisible('[data-case=ledger]'));assert.equal((await journal()).gold,s.gold);
 await c('ledger');
 assert.equal(await p.innerText('#rd-ledger'),'5 × 220 − (▢ + ▢ + ▢ + ▢) = ▢');
 assert.equal(await p.locator('[data-case=rd-chart]').count(),0);
 await p.locator('.materials summary').tap();
 for(const text of [await p.innerText('#rausu-lieta'),await p.locator('#rausu-lieta').ariaSnapshot()]){
   assert.doesNotMatch(text,/224|216|218/);
 }
 for(const i of [3,0,1,2]){await adjust('#mk-adjust',[-4,4,2,0][i]);await c('mark',i)}
 await c('continue');assert.equal(await p.locator('[data-case=rd-chart]').count(),0);
 await c('undo',4);assert.match(await p.innerText('#rd-ledger'),/224 \+ ▢ \+ ▢ \+ ▢/);
 await c('undo',-4);assert.match(await p.innerText('#rd-ledger'),/224 \+ 216 \+ 218 \+ 220/);
 await c('rd-chart');await pick(218);await c('rd-classic');await adjust('#mk-basket',222);await c('check');
 s=await journal();
 assert.equal(s.pages,1);assert.equal(s.tries,1);assert.equal(s.rdFirst,false);assert.equal(s.seenPlaces,1<<23);
 await p.click('.rd-more summary');await c('rd-restart');s=await journal();assert.ok(s.pages&&s.stamps&&s.gold);
 assert.deepEqual(errors,[]);await p.close();
 console.log('PASS P2 P4 ledger, accessibility, replay, mixed tools and album');
}
async function nine(b){
 for(let n=216;n<=224;n++){
  const p=await b.newPage({offline:true,reducedMotion:'reduce'});p.setDefaultTimeout(4200);
  await p.goto(fast);await p.press('[data-deg="'+n+'"]','Enter');await p.reload();
  const saved=()=>p.evaluate(()=>JSON.parse(sessionStorage.getItem('bread.detective.session.v1')));
  assert.equal((await saved()).rdGuess,n);
  if(n!==222){
   assert.match(await p.innerText('.rd-reply'),/^Noviržu summa ir [−+]?\d+ °C\.$/);
   await p.click('[data-deg="223"]');assert.match(await p.innerText('.rd-reply'),/mazāku/);
   await p.click('[data-deg="222"]');assert.equal((await saved()).gold,0);
  }
  await p.close();
 }
 console.log('PASS P4 P5 nine guesses, graduated hints and first-try checks');
}
(async()=>{const b=await chromium.launch();try{await Promise.all([run(b),nine(b)])}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
