// Standalone browser regression. Use a disposable offline profile.
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const path=require('node:path'),fs=require('node:fs');
const out=path.resolve(process.argv[2]||'checks/board');
const url=require('node:url').pathToFileURL(path.resolve(__dirname,'../index.html')).href;
fs.mkdirSync(out,{recursive:true});
const errors=[];
async function run(browser,w,theme){
 const p=await browser.newPage({offline:true,colorScheme:theme,viewport:{width:w,height:812},hasTouch:w<=375,reducedMotion:theme==='dark'?'reduce':'no-preference'});
 p.on('pageerror',e=>errors.push(String(e)));
 p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())});
 p.setDefaultTimeout(4500);
 const q=sel=>p.locator('#rausu-lieta '+sel);
 const c=(k,i)=>q('[data-case="'+k+'"]'+(i!==undefined?'[data-i="'+i+'"]':''));
 const hit=async(k,i)=>w<=375?c(k,i).tap():c(k,i).click();
 const adjust=async(sel,n)=>{const a=q(sel);await a.press('Home');for(let i=Number(await a.getAttribute('min'));i<n;i++)await a.press('ArrowRight')};
 const shot=tag=>p.screenshot({path:path.join(out,w+'-'+theme+'-'+tag+'.png'),fullPage:true});
 await p.goto(url+'?skats=klaips');
  assert.equal(await p.locator('[data-mood]').count(),4);
 await shot('hunt');
 if(w===375){
   const top=(await q('.pan').boundingBox()).y,b=await q('.slider').boundingBox();
   assert.ok(b.y+b.height<=812&&b.y+b.height-top<=667,'tray and dial '+JSON.stringify([top,b]));
 }
 const hunt=async()=>{
   for(const n of [0,-4,4,2,-2,-1,1,-3,3]){
     await adjust('#mk-adjust',n);
     for(const button of await q('.loaf').all())if((await button.innerText()).includes('Nevienu'))await button.click();
     if(await c('continue').isVisible())break;
   }
   await hit('continue');
 };
 await hunt();
 await hit('undo',4);await hit('undo',-4);await adjust('#mk-basket',219);await hit('check');
 assert.match(await q('.scale-label').textContent(),/Kreisā puse/);
 await adjust('#mk-basket',222);await hit('check');
 // The removed quote step is replaced by a direct, final scale check.
 assert.equal(await q('.quotes').count(),0);
 assert.equal(await q('.golden').count(),0);assert.equal(await q('.revealed').count(),1);
 assert.match(await q('.sub').innerText(),/Svaru pārbaudes · 2/);
 // The same back view and mirrored face belong in both copies of the picture.
 for(const scene of ['.found-scene .picture','.postcard.revealed']){
   assert.equal(await q(scene+' .mirror-back use[href="#rg-cut"]').count(),3);
   assert.equal(await q(scene+' .mirror-reflection > g[transform*="scale(-"]').count(),1);
   assert.match(await q(scene+' svg').getAttribute('aria-label'),/Spogulī.*piemiedz/);
 }
 const album=await q('.stamps').innerHTML();
 await p.reload();assert.equal(await q('.stamps').innerHTML(),album);
 // Load the prior version's second case. Its locked board now lives in the archive.
 await p.evaluate(()=>{const key='bread.detective.session.v1',s=JSON.parse(sessionStorage.getItem(key));
   delete s.version;Object.assign(s,{num:1,stage:'balance',basket:223,released:false,tries:0});sessionStorage.setItem(key,JSON.stringify(s))});
 await p.reload();assert.match(await q('.cap .tag').innerText(),/Arhīvs/i);
 assert.notEqual(await q('#mk-basket').inputValue(),'218');
 for(let n=216;n<=224;n++){
   if(n===216)await q('#mk-basket').press('Home');else await q('#mk-basket').press('ArrowRight');
   assert.equal(await q('.beam').evaluate(n=>n.style.transform),'rotate(0deg)');
   assert.equal(await c('check').textContent(),'Atlaid dēli!');
   for(const t of [await q('.mk').innerText(),await q('.mk').ariaSnapshot()])assert.doesNotMatch(t,/līdzsvars!|puse zemāk|smagāk|Izvēlēties teikumu/i);
 }
 await hit('check');assert.match(await q('.scale-label').textContent(),/Labā puse/);
 await adjust('#mk-basket',218);await shot('locked');
 const saved=await q('.materials summary').textContent();await p.reload();
 assert.equal(await q('.materials summary').textContent(),saved);
 assert.equal(await q('#mk-basket').inputValue(),'218');
 assert.match(await q('.scale-label').textContent(),/noķīlēts/);
 await hit('check');
 assert.equal(await q('.golden').count(),0);
 assert.equal(await q('.revealed').count(),2);
 console.log('PASS',w,theme,'locked archive scale, direct first answer, wrong release, reload and gold');
 await p.close();
}
(async()=>{const browser=await chromium.launch();
try{for(const width of [375,1200,320,768])await Promise.all(['light','dark'].map(theme=>run(browser,width,theme)));
assert.deepEqual(errors,[])}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
