// Count actual control activations from each plan's blank first form.
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const url=require('node:url').pathToFileURL(require('node:path').resolve('index.html')).href+'?skats=plats';
require('fs').mkdirSync('clarity',{recursive:true});
(async()=>{
 const b=await chromium.launch(),errors=[];
 try{
 for(const theme of ['light','dark'])for(const [w,h] of [[1200,900],[375,667],[375,812],[320,640],[768,900]]){
  const p=await b.newPage({offline:true,colorScheme:theme,viewport:{width:w,height:h},reducedMotion:'reduce'});
  p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(12000);
  if(process.env.AXE_FILE)await p.addInitScript({path:process.env.AXE_FILE});
  await p.goto(url);
  const c=q=>p.click(q);
  for(const [round,plan,a,d,best] of [[1,'A',2,2,'equal'],[3,'B',2,4,'A'],[5,'B',1,0,'B']]){
   if(round!==1)await c('[data-action=nextOven]');
   await c('[data-series='+plan+']');
   const clicks=await p.evaluate(plan=>{
    let clicks=0;
    const press=q=>{const el=document.querySelector(q);if(!el)throw Error(q);el.click();clicks++};
    const num=n=>press('#klaips-lab [data-num="'+n+'"]');
    function average(){
     const v=[...document.querySelectorAll('.turn-sources button')].map(e=>Number(e.textContent));
     if(v.length!==6)throw Error('missing readings');
     if(!clicks)for(let i=0;i<6;i++)num(i);
     else press('#klaips-lab [data-cmd=rest]');
     const n=v.reduce((x,y)=>x+y)/6;num(n);return n;
    }
    for(let i=0;i<3;i++){
     if(i)press('[data-action=nextTin]');
     const a=average();
     if(plan==='A'){press('[data-action=otherHalf]');num((a+average())/2)}
    }
    return clicks;
   },plan);
   assert.ok(clicks<=(plan==='A'?25:13));
   await c('#klaips-lab [data-action=turnView]');
   const check=async k=>{
    const rect=await p.locator('.turn-decision').boundingBox();
    if(rect.y< -1||rect.y+rect.height>h+1||await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1))errors.push([w,h,round,k,rect]);
   };
   await check('start');
   if(round===1&&theme==='light'){
    if(w===1200)await p.locator('.turn-decision').screenshot({path:'clarity/03-grafiks.png'});
    if(w===375&&h===667)await p.screenshot({path:'clarity/05-telefons.png'});
   }
   if(round===1&&process.env.AXE_FILE){
    const bad=await p.evaluate(async()=> (await axe.run()).violations.map(v=>[v.id,v.nodes[0].target]));
    if(bad.length)errors.push([w,bad]);
   }
   for(const n of [a,d]){
    await p.fill('#turn-distance','9');await c('[data-action=judge]');
    await check('wrong');assert.match(await p.innerText('#bread-feedback'),/Ņem lielāko/);
    await p.fill('#turn-distance',String(n));await p.press('#turn-distance','Enter');
   }
   await check('best');await c('[data-action=judge][value='+best+']');
   if(best==='equal'){await c('[data-action=judge][value=A]');assert.match(await p.innerText('#bread-feedback'),/mazāk darba/)}
   await check('plan');await c('[data-action=judge][value='+(best==='A'?'A':'B')+']');
   assert.match(await p.innerText('#bread-feedback'),/Pareizi/);
   console.log(w,h,theme,round,plan,clicks,a,d,best);
  }
  await p.close();
 }
 }finally{await b.close()}
 assert.deepEqual(errors,[]);
})().catch(err=>{console.error(err);process.exitCode=1});
