// Pass BREAD_BASE pointing to the signed short-season preview.
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const link=n=>require('node:url').pathToFileURL(require('node:path').resolve(n)).href;
const key='bread.detective.session.v1';
(async()=>{
 const b=await chromium.launch();
 try{
  for(const linked of [true,false])for(const numeric of [true,false]){
   const p=await b.newPage({offline:true,reducedMotion:'reduce'}),errors=[];
   p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(12000);
   const c=q=>p.click(q),read=()=>p.evaluate(key=>JSON.parse(sessionStorage.getItem(key)),key);
   const suffix=linked?'?skats=rudis':'';
   await p.goto(link(process.env.BREAD_BASE)+suffix);
   if(linked){
    await c('[data-deg="222"]');await c('[data-case=rd-transfer]');await c('[data-rd=no]');
    await c(numeric?'[data-rd=numbers]':'[data-rd=rope]');
   }else{
    await c('[data-mood="1"]');
    if(numeric)await c('[data-five=numbers]');
    else{
     for(let i=0;i<2;i++){await c('[data-step="1"]');await p.waitForTimeout(1200)}
     await c('[data-five=prove]');
    }
   }
   if(numeric)await p.fill('#rd-length','8');
   else{await c('[data-rd=plus]');await c('[data-rd=plus]')}
   const original=await read();
   Object.assign(original,{pages:223,gold:19,stamps:31,seenPlaces:127,helpPages:3});
   await p.evaluate(([k,s])=>sessionStorage.setItem(k,JSON.stringify(s)),[key,original]);
   await p.reload();
   const saved=await read();
   assert.equal(saved.gold,19);
   await p.goto(link('index.html')+(suffix||'?skats=klaips'));
   await p.evaluate(([k,s])=>sessionStorage.setItem(k,JSON.stringify(s)),[key,saved]);
   await p.reload();
   if(!linked)await c('[data-mood="1"]');
   assert.ok(await p.isVisible('.rd-scale'));
   if(numeric)assert.equal(await p.inputValue('#rd-length'),'8');
   else assert.equal(await p.inputValue('#rd-heat'),'2');
   const now=await read();
   for(const name of ['gold','pages','stamps','seenPlaces','helpPages','stage','num','work'])assert.deepEqual(now[name],saved[name]);
   assert.deepEqual(errors,[]);await p.close();console.log('PASS',linked?'linked':'solo',numeric?'fields':'rope');
  }
 }finally{await b.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
