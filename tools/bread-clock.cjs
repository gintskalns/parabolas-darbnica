// End-to-end timed challenges. Use the same buttons, sliders and checks as the pupil.
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const url=require('node:url').pathToFileURL(require('node:path').resolve('index.html')).href+'?skats=tris';
const {checkStep}=require('./bread-step-target.cjs');
const errors=[];
async function run(b,w,order,combined,hint=false){
 const p=await b.newPage({offline:true,colorScheme:w<700?'light':'dark',viewport:{width:w,height:820},hasTouch:w<=375,reducedMotion:'reduce'});
 p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
 p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())});
 p.setDefaultTimeout(5200);
 const hit=q=>w<500?p.tap(q):w===768?p.press(q,'Enter'):p.click(q);
 const cmd=x=>hit('[data-bt='+x+']'),act=x=>hit('[data-bp='+x+']');
 const sel=k=>'[data-number="'+k+'"]',set=async(k,v)=>{
   if(combined)return p.selectOption(sel(k),String(v));
   const from=Number(await p.inputValue(sel(k)));
   for(let i=0;i<Math.abs(v-from);i++)await hit('[data-nudge="'+Math.sign(v-from)+'"]');
 },input=(k,v)=>p.fill('input:not([type=range])'+sel(k),String(v));
 const text=q=>p.innerText(q);
 const check=async mark=>{
   const bad=await p.evaluate(()=>[...document.querySelectorAll('html,.bt,.bp-tray,.bp-paper,.bh-steps,.bh-plot,.bh-clock,.bh-time,.bh-fields,.bh-rule,.bh-modes,.bh-cards,.bt-marks')].filter(e=>e.clientWidth&&e.scrollWidth>e.clientWidth+2).map(e=>[e.className,e.scrollWidth,e.clientWidth]));
   assert.deepEqual(bad,[],[w,mark,JSON.stringify(bad)].join(' '));
 };
 const step=async()=>{
   await checkStep(p);
   if(combined)assert.equal(await p.locator('[data-slide]').count(),0);
   await act('check');
   assert.equal(await p.isVisible('[data-bp=next]'),true,[w,await text('#bp-message')].join(' '));
   await checkStep(p);await check('calculation');
   await act('next');
 };
 await p.goto(url);await p.selectOption('.bt-order select',String(order));
 assert.equal(await p.inputValue('#bt-B'),'20');
 assert.equal(await p.innerText('.bs-ticks span:last-child'),'24');
 await p.press('#bt-B','End');await p.press('[data-pin=vent]','End');
 assert.equal(await p.innerText('[data-minute=vent]'),'24 min');
 await p.press('#bt-B','Home');
 assert.equal(await p.innerText('[data-minute=vent]'),'16 min');
 await p.press('#bt-B','End');await p.reload();
 assert.equal(await p.inputValue('#bt-B'),'24');
 await cmd('lab');await hit('[data-topic="3"]');assert.match(await text('.bl-equation'),/24 −/);
 if(hint==='graph'){
   await hit('.bl-tools summary');await p.reload();await cmd('lab');await hit('[data-topic="3"]');
 }
 await p.press('#bl-B','ArrowLeft');assert.match(await text('.bl-equation'),/23 −/);
 await hit('[data-bl=back]');assert.equal(await p.inputValue('#bt-B'),'24');
 await check('plan');
 await cmd('formulas');
 const shift=order===4?2:-1,P=order===4?1:0;
 if(combined){
   await hit('[data-method="1"]');
   if(hint===true)await hit('.bp-hint summary');
   // A correction still allows a full bake score. It cannot grant first-try gold.
   if(hint==='mistake'){
     await hit('[data-bh="2"]');await act('check');await hit('[data-bh=undo]');
   }
   await hit('[data-bh="2"]');await hit('[data-bh=undo]');
   for(let j=0;j<5;j++)await hit('[data-bh="'+j+'"]');
   await step();
   await act('check');assert.match(await text('#bp-message'),/izvēlies vēju/);
   await set('speed',3);await set('s',shift);
   await act('check');assert.match(await text('#bp-message'),/ieraksti skaitli/);
   for(const [k,v] of Object.entries({T:221,v:'0,75',aim:12,B:19,L:12,P}))await input(k,v);
   if(w===1200&&!hint)await p.locator('.b-tasting').screenshot({path:'ekranatteli/08-formula.png'});
   await step();await input('Q',399);await input('dry','12,25');await input('wet',12-P);await step();
 }else{
   await set('speed',1);await input('span',order===4?'10,5':6);await act('check');
   assert.match(await text('#bp-message'),/pareizs/);assert.equal(await p.isVisible('[data-bp=next]'),false);
   await set('speed',3);await input('span',order===4?'3,5':2);await step();
   await set('s',shift);await input('T',221);await step();
   await input('B',19);await input('Q',399);await step();
   await input('L',12);await input('dry','12.25');await step();
   await input('P',P);await input('wet',12-P);await step();
 }
 assert.match(await text('.bp-paper'),/100 \/ 100/);await act('use');
 assert.equal(await p.inputValue('#bt-B'),'19');await p.reload();
 assert.equal(await p.inputValue('#bt-B'),'19');
 assert.equal(await p.isVisible('.bh-gold'),combined&&!hint);
 await cmd('bake');await cmd('pause');await p.reload();
 assert.match(await text('.bs-display strong'),/19 min/);await cmd('finish');
 assert.match(await text('.bt-score h3'),/100 \/ 100/);
 if(order===5)assert.match(await text('.bt'),/Īsākais cepiens/);
 await hit('.bh-secret summary');
 for(let i=0;i<5;i++){
   await p.locator('.bh-plot input').nth(i).fill(String([396,399,400,399,396][i]));
   await hit('[data-qpoint="'+i+'"]');
 }
 assert.equal(await p.locator('.bh-chart circle').count(),5);
 assert.match(await text('.bh-secret'),/Kāpēc nekad/);
 await check('secret');
 if(order===4){
   await cmd('next');await p.press('#bt-B','ArrowRight');assert.equal(await p.isVisible('.bh-gold'),false);
   // On a phone, Next and Bake can be 18 px apart. Start an intentional
   // second bake only after the 500 ms double-tap guard expires.
   await p.waitForTimeout(550);
   await cmd('bake');await cmd('finish');assert.match(await text('.bt-marks'),/Q = .*390–410/);assert.equal(await p.locator('.bt-feedback').count(),0);
   await hit('[data-bake="0"]');assert.match(await text('.bt-recap'),/B = 19 min/);
 }
 console.log('PASS',w,order,combined?'formula':'steps',hint==='mistake'?'correction':hint==='graph'?'graph hint and reload':hint?'hint':'unassisted','100/100, reload, chart, clock, secret');
 await p.close();
}
(async()=>{
 const b=await chromium.launch();
 try{
   await Promise.all([run(b,1200,4,true),run(b,375,4,false),run(b,768,5,true,true),run(b,320,5,false)]);
   await run(b,768,4,true,'mistake');
   await run(b,768,4,true,'graph');
   assert.deepEqual(errors,[]);
 }finally{await b.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
