// Inject the external audit engine only in an isolated offline test page. Never bundle it.
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const path=require('node:path');
const url=file=>require('node:url').pathToFileURL(path.resolve(file)).href;
const test=url('index.html'),old=url(process.env.BREAD_BASE);
const errors=[],issues=[];
async function run(b,w,theme){
 const p=await b.newPage({offline:true,colorScheme:theme,viewport:{width:w,height:w===375?667:900},hasTouch:w<=375,reducedMotion:'reduce'});
 p.on('pageerror',err=>errors.push(err.message));
 p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())});
 p.setDefaultTimeout(7500);
 await p.addInitScript({path:process.env.AXE_FILE});
 const original=new Map();
 const scan=async (label,baseline=false)=>{
  const v=await p.evaluate(async()=>{
    const result=await axe.run();
    return result.violations.map(v=>[v.id,v.nodes.length,v.nodes.slice(0,3).map(n=>n.target[0]),v.nodes[0].failureSummary.slice(0,180)]);
  });
  const wide=await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1);
  if(wide)v.push(['overflow']);
  if(v.length){
   console.log(w,theme,baseline?'base':'current',label,JSON.stringify(v));
   if(baseline)original.set(label,v);
   else{
     const added=v.filter(row=>!original.get(label)?.some(prior=>JSON.stringify(prior)===JSON.stringify(row)));
     if(added.length)issues.push([w,theme,label,added]);
   }
  }
 };
 const hit=q=>w<500?p.tap(q):w===768?p.press(q,'Enter'):p.click(q);
 const rd=k=>hit('[data-rd='+k+']');
 await p.goto(old+'?skats=vienmeriba');await scan('tiles',true);
 await p.goto(old+'?skats=plats');await scan('turn',true);
 await p.goto(old+'?skats=rudis');
 await scan('case',true);
 await hit('[data-deg="218"]');
 const previous=await p.evaluate(()=>sessionStorage.getItem('bread.detective.session.v1'));
 assert.ok(previous);
 await p.goto(test+'?skats=rudis');
 await p.evaluate(s=>sessionStorage.setItem('bread.detective.session.v1',s),previous);
 await p.reload();
 assert.match(await p.innerText('.rd-slot'),/218/);
 await rd('formula');await scan('case');
 if(await p.isVisible('.rd-blocks summary')){await hit('.rd-blocks summary');await scan('blocks')}
 await hit('[data-deg="222"]');await scan('mirror');
 await hit('[data-case=rd-transfer]');await scan('rope');
 await rd('formula');await p.fill('#rd-length','8');await p.fill('#rd-band','4');
 await scan('numbers');await p.click('[data-rd=change][data-proof-choice="2"]');await p.click('[data-rd=enough][data-proof-choice="2"]');
 if(await p.isVisible('.rd-extra summary')){await hit('.rd-extra summary');await scan('decimal')}
 await rd('continue');await rd('plan');await scan('wind');
 await rd('try');await hit('[data-speed="1"]');await p.press('#rd-heat','ArrowRight');await p.reload();
 assert.equal(await p.inputValue('#rd-heat'),'1');assert.equal(await p.getAttribute('[data-speed="1"]','aria-pressed'),'true');
 await p.press('#rd-heat','ArrowLeft');await hit('[data-speed="2"]');
 if(await p.isVisible('.rd-lines summary')){await hit('.rd-lines summary');await p.selectOption('.rd-lines select','2');await rd('plot');await scan('lines')}
 await scan('finish');await rd('continue');await scan('dragon');
 await p.goto(test+'?skats=vienmeriba');await scan('tiles');
 await p.goto(test+'?skats=plats');await scan('turn');
 await p.goto(test+'?skats=tris');await p.selectOption('.bt-order select','4');
 await scan('clock');await hit('[data-bt=lab]');await scan('lab');await hit('[data-bl=formulas]');
 await scan('steps');await hit('[data-method="1"]');await scan('cards');
 await p.close();console.log('PASS controls, migration and reload',w,theme);
}
(async()=>{
 const b=await chromium.launch();
 try{
  for(const theme of ['light','dark'])for(const pair of [[375,1200],[320,768]])
   await Promise.all(pair.map(w=>run(b,w,theme)));
 }finally{await b.close()}
 console.log('Issues',issues.length,'navigation or network errors',errors.length);
 assert.deepEqual(errors,[]);assert.equal(issues.length,0);
})().catch(err=>{console.error(err);process.exitCode=1});
