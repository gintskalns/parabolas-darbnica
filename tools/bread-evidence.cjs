// End-to-end evidence for both entrances. No hidden game state is used to solve the tasks.
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const path=require('node:path');
const url=require('node:url').pathToFileURL(path.resolve('index.html')).href;
const fast=url+'?skats=rudis';
const names=['Pipars','Poga','Magone','Ūsa','Rūdis'];
const errors=[];
async function open(b,width=1200,height=900){
 const p=await b.newPage({offline:true,colorScheme:width===1200?'light':'dark',viewport:{width,height},hasTouch:width<500,reducedMotion:'reduce'});
 p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())});
 p.setDefaultTimeout(5000);
 return p;
}
async function proof(b,linked,numbers){
 const p=await open(b),c=q=>p.click(q),rd=k=>c('[data-rd='+k+']');
 const snap=name=>p.locator('.b-tasting').screenshot({path:'ekranatteli/'+name+'.png',animations:'disabled'});
 const six=async yes=>assert.equal(await p.locator('#bread-book [data-page="6"]').getAttribute('data-open'),String(yes));
 const fan=i=>c('[data-speed="'+i+'"]');
 const temp=async()=> (await p.locator('.rd-bun strong').allTextContents()).map(s=>Number(s.replace('°','').replace(',','.')));
 const set=async n=>{let old=+await p.inputValue('#rd-heat');for(let i=0;i<Math.abs(n-old);i++)await p.press('#rd-heat',n<old?'ArrowLeft':'ArrowRight')};
 await p.goto(linked?fast:url+'?skats=klaips');
 if(linked){
  await rd('formula');
  await p.locator('[data-deg="222"]').dragTo(p.locator('.rd-bars [data-rd-slot]'));
  if(!numbers)await snap('01-rudis');
  await c('[data-case=rd-transfer]');
 }else await c('[data-mood="1"]');
 if(numbers)await rd('formula');
 await six(false);
 assert.doesNotMatch(await p.innerText('#rd-rule'),/= [84]/);
 const reload=async()=>{await p.reload();if(!linked)await c('[data-mood="1"]')};
 if(numbers){
   await p.fill('#rd-length','8');await six(false);await reload();
   assert.equal(await p.inputValue('#rd-length'),'8');
   await p.fill('#rd-band','4');
   if(linked)await snap('03-skaitli');
 }else{
   await p.locator('.rd-scale').scrollIntoViewIfNeeded();
   const {x,y,width}=await p.locator('.rd-track').boundingBox();
   await p.mouse.move(x+width/2,y+50);await p.mouse.down();
   await p.mouse.move(x+width*.625,y+50,{steps:5});await p.mouse.up();
   await six(false);await reload();
   assert.equal(await p.locator('.bf-ok').count(),1);assert.equal(await p.inputValue('#rd-heat'),'2');
   assert.match(await p.innerText('.rd-pins'),/✓ Poga pie 218/);
   if(linked){await rd('formula');await rd('formula')}
   await set(-2);assert.equal(await p.locator('.bf-ok').count(),2);
   assert.match(await p.innerText('.rd-pins'),/✓ Pipars pie 222/);
   if(linked)await snap('02-virve');
 }
 await six(false);
 for(const a of [1,3]){
  await c('[data-rd=change][data-proof-choice="'+a+'"]');await six(false);
  assert.match(await p.innerText('.rd-reply'),/224 − 216 = 8.*= 8/);
 }
 await c('[data-rd=change][data-proof-choice="2"]');await c('[data-rd=enough][data-proof-choice="1"]');await six(false);
 assert.match(await p.innerText('.rd-reply'),/Poga.*218.*Pipars.*226/);
 await c('[data-rd=enough][data-proof-choice="2"]');await six(true);
 await rd('continue');
 if(!linked){await p.waitForSelector('#bw-heat');await p.close();console.log('PASS standalone proof',numbers);return}
 if(numbers){
  await rd('plan');
  const calc=async(i,v,d)=>{
   await fan(i);assert.doesNotMatch(await p.innerText('#rd-rule'),/= \d+ °C/);
   assert.ok(await p.isHidden('.rd-live'));
   await p.fill('#rd-factor',v);await p.fill('#rd-gap',String(d));await rd('check');
   assert.match(await p.innerText('.rd-reply'),/Aprēķins pareizs/);
  };
  await calc(0,'0 %',8);await calc(1,'1/4',6);await calc(3,'0,75',2);
  await set(-2);await calc(3,'3/4',2);assert.match(await p.innerText('.rd-reply'),/bieza/);
  await fan(2);await snap('04-vejs');await calc(2,'50 %',4);
  assert.match(await p.innerText('.rd-reply'),/pārbīdi/);await set(0);
  assert.match(await p.innerText('.rd-finish'),/Aprēķināts pirms vēja/);
  await snap('05-beigas');await rd('continue');
  assert.match(await p.innerText('.bf-kicker'),/Turpinājums/);
  assert.deepEqual(await p.locator('.rd-names b').allTextContents(),names);
  await snap('06-pukis');await c('[data-five=steamBack]');await c('[data-case=rd-next]');
  assert.match(await p.innerText('.cap .tag'),/Lieta 2 no 4/i);
 }else{
  for(let i=0;i<=3;i++){
   await fan(i);
   for(let h=-4;h<=4;h++){
    await set(h);
    const expected=[4,-4,-2,0,2].map(d=>220+h+d*(1-i/4));
    assert.deepEqual(await temp(),expected);
    assert.deepEqual(await p.locator('.rd-bun span').allTextContents(),names);
    assert.equal(await p.isVisible('[data-rd=continue]'),i===2&&h===0);
    assert.match(await p.innerText('#rd-rule'),new RegExp('= '+(8-2*i)+' °C'));
   }
  }
  await set(0);await rd('plan');await fan(2);
  await p.fill('#rd-factor','1/2');await p.fill('#rd-gap','4');await rd('check');
  assert.doesNotMatch(await p.innerText('.rd-finish'),/Aprēķināts pirms/);
 }
 console.log('PASS linked proof and',numbers?'covered wind, award, continuation':'36 combinations and no retroactive award');
 await p.close();
}
async function fits(b,w,h){
 for(const formula of [false,true]){
  const p=await open(b,w,h);await p.goto(fast);
  const c=q=>w<500?p.tap(q):p.click(q);
  const visible=async what=>{
   const rect=await p.locator('.rd-reply').boundingBox();
   assert.ok(rect.y>=-1&&rect.y+rect.height<=h+1,[w,h,formula,what,rect.y+rect.height].join(' '));
  };
  if(formula)await c('[data-rd=formula]');
  await c('[data-deg="218"]');await visible('miss');
  const slot=await p.locator('.rd-slot').evaluate(el=>el.clientHeight<parseFloat(getComputedStyle(el).lineHeight)*1.6);
  assert.ok(slot);await c('[data-deg="222"]');await visible('found');
  await c('[data-case=rd-transfer]');await visible('rope');
  await c('[data-rd=formula]');await p.fill('#rd-length','8');await p.fill('#rd-band','4');
  await p.click('[data-rd=change][data-proof-choice="2"]');await p.click('[data-rd=enough][data-proof-choice="2"]');await visible('proof');
  await c('[data-rd=continue]');await c('[data-speed="1"]');await visible('25');
  await c('[data-speed="2"]');await visible('50');
  await p.close();
 }
 console.log('PASS P6',w,h,'with and without formulas');
}
(async()=>{
 const b=await chromium.launch();
 try{
  for(const linked of [true,false])await Promise.all([true,false].map(n=>proof(b,linked,n)));
  await Promise.all([[375,667],[375,812],[1200,900],[1366,768]].map(([w,h])=>fits(b,w,h)));
  assert.deepEqual(errors,[]);
 }finally{await b.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
