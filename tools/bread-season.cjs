// Browser walkthrough with an independent fixture, not a bypass of game state.
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const path=require('node:path'),fs=require('node:fs');
const out=path.resolve(process.argv[2]||'checks/season');
const url=require('node:url').pathToFileURL(path.resolve(__dirname,'../index.html')).href;
fs.mkdirSync(out,{recursive:true});
const errors=[];
const dragBasket=require('./bread-basket-drag.cjs');
const fixture=[[1,[224,216,218,220,222],4,null,null],[2,[218,220,222,220,220],0,null,null],[3,[221,219,219,220,221],0,null,null],[4,[216,224,222,220,218],4,null,2],[5,[224,216,218,220,222],4,1,null],[3,[224,216,216,220,224],4,null,null],[4,[222,220,218,216,224],3,null,2],[2,[216,224,224,220,216],3,null,null],[5,[218,220,222,224,216],3,0,null],[6,[224,220,216,216,224],0,1,3]];
async function run(browser,w,theme,mode,retryCase=false){
 const p=await browser.newPage({offline:true,colorScheme:theme,viewport:{width:w,height:w===375?812:920},hasTouch:mode==='touch',reducedMotion:theme==='dark'?'reduce':'no-preference'});
 p.on('pageerror',e=>{errors.push(String(e));console.log(e.message)});
 p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())});
 p.setDefaultTimeout(5000);
 const q=sel=>p.locator('#rausu-lieta '+sel);
 const c=(k,i)=>q('[data-case="'+k+'"]'+(i!==undefined?'[data-i="'+i+'"]':''));
 const hit=async(k,i)=>{
  const button=c(k,i);
  if(mode==='touch')return button.tap();
  if(mode==='keyboard')return button.press('Enter');
  return button.click();
 };
 const adjust=async(sel,n)=>{
  const a=q(sel);
  if(mode==='keyboard'){
   const prev=Number(await a.inputValue());
   for(let j=0;j<Math.abs(n-prev);j++)await a.press(n<prev?'ArrowLeft':'ArrowRight');
  }else if(sel==='#mk-basket'&&await q('.leveler.two').count()){
   const active=Number(await c('basket',1).getAttribute('aria-pressed')==='true');
   await dragBasket(p,mode==='touch',active,n-Number(await a.inputValue()));
  }else{
   await a.scrollIntoViewIfNeeded();
   const box=await a.boundingBox(),handle=sel==='#mk-adjust'?24:box.width/9;
   const x=box.x+handle/2+(n-Number(await a.getAttribute('min')))*(box.width-handle)/8;
   if(mode==='touch')await p.touchscreen.tap(x,box.y+box.height/2);
   else await p.mouse.click(x,box.y+box.height/2);
  }
  assert.equal(await a.inputValue(),String(n));
 };
 const shot=async tag=>{
  const issues=await q('.mk').evaluate(root=>[...root.querySelectorAll('button,.case-person,.case-talk,.slip,.mc-clue,.case-new,.leveler,.stamp')].filter(n=>n.offsetWidth&&n.scrollWidth>n.clientWidth+2).map(n=>n.className));
  assert.deepEqual(issues,[],w+' '+tag+' '+issues.join(','));
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await p.screenshot({path:path.join(out,w+'-'+theme+'-'+tag+'.png'),fullPage:true});
 };
 await p.goto(url+'?skats=klaips');
 const book=p.locator('#bread-book');
 const pages=async n=>{
  assert.equal(await book.locator('[data-open=true]').count(),n);
  assert.equal(await book.locator('[data-open=false] p').count(),0);
  const badge=book.locator('.detective-medal');
  assert.equal(await badge.count(),Number(n>=4));
  if(n>=4)assert.match(await badge.textContent(),n===8?/Galvenais detektīvs/:/Ceptuves detektīva zīme/);
 };
 // Same ten fixtures, now reached through the four investigations and five archive files.
 const sequence=[0,2,3,4,1,5,6,7,8,9];
 const ask=w===375;
 const merit=name=>p.evaluate(name=>JSON.parse(sessionStorage.getItem('klaips.tools.v1'))?.[name],name);
 for(const [j,index] of sequence.entries()){
  const [kind,v,first,second,liar]=fixture[index];
  await pages(Math.min(j,5));
  if(j>=4){
   assert.equal(await q('[data-case=file]').count(),5);
   if(j===4&&w===1200&&theme==='light')await p.locator('#rausu-lieta').screenshot({path:'short/04-arhivs.png'});
   await hit('file',kind);
  }
  const x=v[first],y=second===null?null:v[second];
  assert.ok((await q('.cap .tag').textContent()).includes(j<4?'Lieta '+(j+1)+' no 4':'Arhīvs · Nr. '+(index+1)));
  if(kind===1){
   for(const i of [3,0,1,2]){await adjust('#mk-adjust',220-v[i]);await hit('mark',i)}
   await hit('continue');
   if(mode==='mouse')await c('undo',4).dragTo(q('.drop'));else await hit('undo',4);
   await hit('undo',-4);
  }
  if(kind===3){
   await adjust('#mk-adjust',2);await hit('probe');
   if(await c('probe').count()){
    assert.match(await q('.mc-feedback').innerText(),/divi varianti/i);
    await adjust('#mk-adjust',1);await hit('probe');
   }
   await shot('degree'+index);
   for(const i of [0,1,2,3,4])if(i!==first)await hit('guess',i*1000+v[i]);
   await hit('door');assert.equal(await q('#mk-basket').count(),0);
   await hit('solve',x);

  }
  if(j===2&&retryCase)for(let k=0;k<4;k++)await hit('hint');
  if(liar!==null){
   await adjust('#mk-adjust',4);await shot('liar'+index);
   await hit('suspect',[0,1,2,3,4].find(i=>![first,second,liar].includes(i)));
   assert.match(await q('.mc-feedback').textContent(),/godīgi/);await hit('suspect',liar);
   if(kind===4){await hit('solve',220);await hit('solve',x)}
  }
  if(index&&![3,4].includes(kind)){
   assert.notEqual(await q('#mk-basket').inputValue(),String(x));
   if(kind===2)assert.equal(await q('.weights svg').count(),4);
   if(index===1)await shot('locked');
   if(mode==='keyboard'){
    // A blind player sweeps the entire slider and drops at the end.
    for(let n=216;n<=224;n++){
     await adjust('#mk-basket',n);
     assert.equal(await q('.beam').evaluate(a=>a.style.transform),'rotate(0deg)');
     assert.match(await q('.scale-label').textContent(),/noķīlēts/);
     assert.equal(await c('check').textContent(),'Atlaid dēli!');
    }
    if(second===null)await hit('check');
    if(x===224&&y===null){assert.ok(await c('next').isVisible());await hit('next');continue}
    assert.ok(await c('check').isVisible());
   }
  }
  if(second!==null){
    await adjust('#mk-basket',y);await hit('basket',1);await adjust('#mk-basket',x);
    // Swapping the answers preserves their sum but reverses the required gap.
    assert.ok(await c('check').isDisabled());
    assert.ok(await c('tie').isDisabled());
    await adjust('#mk-basket',y);await hit('basket',0);
  }
  if(![3,4].includes(kind)){
    await adjust('#mk-basket',x);
    if(second!==null){
      assert.deepEqual(await c('basket').allTextContents(),[first,second].map(i=>['Pipars','Poga','Magone','Ūsa','Rūdis'][i]+' · '+v[i]+'°'));
      assert.ok(await c('check').isEnabled());
      assert.ok(await c('tie').isEnabled());
      await shot('double'+index);
    }
    if(j===3)assert.equal(await p.locator('.jauns').count(),0);
    if(j===3)assert.equal(await p.locator('[data-mood="0"][data-done]').count(),0);
    await hit('check');
    if(j===3){
      assert.deepEqual(await p.locator('.jauns span').allTextContents(),['Jauns darbarīks: Veltnis']);
      assert.equal(await merit('Veltnis'),retryCase?'ar palīdzību':'patstāvīgi');
      assert.equal(await p.locator('[data-mood="0"][data-done]').count(),1);
      assert.equal(await p.evaluate(()=>JSON.parse(sessionStorage.getItem('klaips.parts.v1'))[2]),true);
    }
  }
  assert.match(await q('.tag').first().textContent(),new RegExp('atrisināta · '+x+(second===null?'':' un '+y)));
  await pages(Math.min(j+1,5));
  if(j===3&&retryCase){
    await p.tap('#bread-book summary');
    await p.tap('[data-case=practice][data-i="4"]');await adjust('#mk-adjust',4);
    await hit('suspect',2);await hit('solve',216);
    assert.equal(await merit('Veltnis'),'patstāvīgi');
    assert.equal(await p.locator('.jauns').count(),0);
    // Practice changes the archive queue. Keep the original walkthrough in its own tab.
    await p.tap('[data-case=next]');
    await p.tap('[data-case=file][data-i="4"]');await hit('hint');
    // Archive cards rotate after practice. Read the selected plate instead of assuming card 7.
    const next=await p.evaluate(()=>{
      const index=JSON.parse(sessionStorage.getItem('bread.detective.session.v1')).num;
      return breadSeason.cases()[index];
    });
    await adjust('#mk-adjust',4);await hit('suspect',next.liar);await hit('solve',next.answer);
    assert.equal(await merit('Veltnis'),'patstāvīgi');
    assert.equal(await p.locator('.jauns').count(),0);
    await p.close();console.log('PASS notebook upgrade and later hint');return;
  }
  if(index===9)await shot('finale');
  await hit('next');
 }
 assert.equal(await q('[data-case=file]').count(),5);
 // Finish the bakery in the same profile to earn the eighth seal.
 const press=async sel=>mode==='touch'?p.tap(sel):mode==='keyboard'?p.press(sel,'Enter'):p.click(sel);
 const act=k=>press('[data-five="'+k+'"]');
 await press('[data-mood="1"]');
 await p.clock.install();

  for(let i=0;i<6;i++)await p.press('.rd-scale',i<2?'ArrowLeft':'ArrowRight');
  await pages(5);
  await p.click('[data-rd=change][data-proof-choice="2"]');await p.click('[data-rd=enough][data-proof-choice="2"]');await pages(6);
  await press('[data-rd=continue]');await act('wind2');await act('showSteam');
 for(let i=0;i<4;i++)await p.press('[data-pin=vent]','ArrowLeft');
 await act('steamRun');await act('steamEnd');await act('showLevers');await press('.lv-guide summary');await act('key0');
 await act('bake');await pages(6);
 for(let i=0;i<2;i++)await p.press('[data-dial=all]','ArrowRight');
 await p.press('[data-dial=pair]','Home');
 await act('bake');await pages(7);await act('zero');
 await act('rotate');await act('offer');await act('serve');
 await press('[data-loaf="2"]');await act('sliceTurn');await press('[data-loaf="0"]');
 if(ask)await act('hint');
 await act('same');await pages(7);assert.equal(await p.locator('.jauns').count(),0);
 await act('ends');await pages(8);
 assert.deepEqual(await p.locator('.jauns span').allTextContents(),['Jauns darbarīks: Siets']);
 assert.equal(await merit('Siets'),ask?'ar palīdzību':'patstāvīgi');
 await press('#bread-book summary');
 const examples=await book.locator('li p').allTextContents();
 const expected=[/Ūsa pie 220/,/0 \+ \(−2\) \+ 0 \+ 0 = −2\. Pipars · 220 \+ \(−2\) = 218 °C/,/Poga.*219 °C/,/Magone.*222/,/438.*222.*216/,/224 − 216 = 8/,/Pipars un Rūdis.*222, 218, 220, 222, 220/,/Pipars.*13 līdz 3/];
 expected.forEach((re,i)=>assert.match(examples[i],re));
 assert.equal(await book.locator('td.na').count(),1);
 assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await book.screenshot({path:path.join(out,w+'-'+theme+'-book.png')});
 await p.reload();await pages(8);
 assert.deepEqual(await book.locator('li p').allTextContents(),examples);
 assert.equal(await q('[data-case=file]').count(),5);
 if(ask){
   // Replay the actual alternate plates through the notebook. The award must not repeat.
   assert.equal(await merit('Veltnis'),'patstāvīgi');
   if(!await book.evaluate(el=>el.open))await press('#bread-book summary');
   await press('[data-case=practice][data-i="8"]');
   await act('choose');await press('[data-loaf="2"]');await press('[data-loaf="0"]');
   await act('sliceTurn');await act('ends');
   assert.equal(await merit('Siets'),'patstāvīgi');
   assert.equal(await p.locator('.jauns').count(),0);
 }
 console.log('PASS',w,theme,mode,'4 cases, 6 archive cases, 8 actual notebook examples, both badges and reload');
 await p.close();
}
(async()=>{const browser=await chromium.launch();
try{for(const theme of (process.argv[3]?[process.argv[3]]:['light','dark'])){
 if(theme==='light')await run(browser,375,theme,'touch',true);
 await Promise.all([[375,'touch'],[1200,'mouse'],[768,'keyboard'],[320,'touch']].map(([w,mode])=>run(browser,w,theme,mode)));
}
assert.deepEqual(errors,[])}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
