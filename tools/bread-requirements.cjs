// Compare the visible scores and the graph topic with the stated order.
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const url=require('node:url').pathToFileURL(require('node:path').resolve('index.html')).href;
const errors=[],fs=require('fs');fs.mkdirSync('clarity',{recursive:true});
async function walk(b,w,h,theme){
 const p=await b.newPage({offline:true,colorScheme:theme,viewport:{width:w,height:h},hasTouch:w<=375,reducedMotion:'reduce'});
 p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(15000);
 if(process.env.AXE_FILE)await p.addInitScript({path:process.env.AXE_FILE});
 const press=q=>w<=375?p.tap(q):p.click(q);
 const bt=n=>press('[data-bt='+n+']'),five=n=>press('[data-five='+n+']');
 async function check(stage,q){
   await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
   const rects=await p.locator(q).evaluateAll(els=>els.filter(e=>e.offsetWidth).map(e=>{
     const {top,bottom}=e.getBoundingClientRect();return [e.className,Math.round(top),Math.round(bottom)]
   }));
   if(!rects.length||rects.some(x=>x[1]<-1||x[2]>h+1)||await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1))errors.push([stage,w,theme,rects]);
   if(process.env.AXE_FILE){
    const bad=await p.evaluate(async()=> (await axe.run()).violations.map(v=>[v.id,v.nodes[0].target]));
    if(bad.length)errors.push([stage,w,theme,bad]);
   }
 }
 await p.goto(url+'?skats=tris');
 for(const [j,score] of [42,53,61].entries()){
   if(j)await bt('next');
   if(j===1){await p.press('#bt-speed','ArrowRight');await p.press('#bt-speed','ArrowRight')}
   if(j===2)await p.press('#bt-shift','ArrowLeft');
   if(j)assert.match(await p.innerText('.bt-active'),/Apžūšana 4 × 1,5 = 6/);
   await bt('bake');await bt('finish');
   const result=await p.innerText('.bt-marks');
   assert.ok((await p.innerText('.bt-score')).includes(score+' / 100'));
   assert.ok(result.includes('Tvaikā 16 min, vajag 11–13')&&result.includes('Apžūšana '+(j?6:4)+', vajag 11–13'));
   if(!j){
    assert.match(result,/Starpība 8 °C.*4 °C.*stiprāku vēju/);
    await check('score','.bt-marks,.bl-letter');
    if(w===1200&&theme==='light')await p.locator('.bt').screenshot({path:'clarity/04-cepiens.png'});
   }
   assert.equal(await p.locator('.bt-feedback').count(),0);
   const name=await p.innerText('.bl-letter b');
   await bt('investigate');
   assert.equal(await p.innerText('.bl-speech b'),name);
   assert.equal(await p.getAttribute('[data-topic][aria-pressed=true]','data-topic'),j?'1':'0');
   if(!j)await check('invitation','.bl-speech,.bl-plot');
   await press('[data-bl=back]');
 }
 await p.goto(url+'?skats=tvaiks');
 for(let i=0;i<4;i++)await p.press('[data-pin=vent]','ArrowLeft');
 await five('steamRun');await five('steamEnd');await five('showLevers');
 if(await p.locator('.lv-guide[open]').count())await press('.lv-guide summary');
 await five('key1');await five('bake');await five('bake');
 assert.match(await p.innerText('.lv-note'),/Pipars un Poga.*8 °C/);
 await check('lever','.lv-tray,.lv-dial,[data-five=bake]');
 await five('key0');
 for(let i=0;i<2;i++)await p.press('[data-dial=all]','ArrowRight');
 await p.press('[data-dial=pair]','Home');
 for(const k of ['bake','zero','rotate','offer','serve'])await five(k);
 await press('[data-loaf="2"]');await press('[data-loaf="4"]');await five('sliceTurn');
 await check('cut','.bf-cut,.bf-quiz');
 await p.close();console.log('PASS',w,h,theme,42,53,61);
}
(async()=>{
 const b=await chromium.launch();
 try{for(const t of ['light','dark'])for(const [w,h] of [[1200,900],[375,667],[375,812],[320,640],[768,900]])await walk(b,w,h,t)}
 finally{await b.close()}
 if(errors.length)console.log(JSON.stringify(errors));
 assert.deepEqual(errors,[]);
})().catch(e=>{console.error(e);process.exitCode=1});
