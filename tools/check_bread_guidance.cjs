// Run from the repository root with Playwright. Only seed the starting step.
// All mistakes, disclosures and submissions go through the visible game controls.
const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium}=require('playwright');
const errors=[];
const url='http://127.0.0.1/index.html';
const storage='klaips.five.steps.v1';

async function open(b,width,height,colorScheme,seed,view='klaips'){
  const touch=width<500;
  const p=await b.newPage({offline:true,colorScheme,viewport:{width,height},hasTouch:touch,isMobile:touch,reducedMotion:'reduce'});
  p.on('pageerror',e=>errors.push(e.message));
  p.setDefaultTimeout(5000);
  // Give sessionStorage one stable origin. Playwright serves the built file offline.
  await p.route(url+'*',route=>route.fulfill({path:path.resolve(__dirname,'../index.html'),contentType:'text/html'}));
  if(seed){
    await p.goto(url);
    // Seed this tab once. Reloads must use only the game's own saved data.
    await p.evaluate(([key,data])=>sessionStorage.setItem(key,JSON.stringify({
      index:0,cut:[],selected:null,question:null,...data
    })),[storage,seed]);
  }
  const q=sel=>p.locator(sel),press=sel=>touch?p.tap(sel):p.click(sel);
  const btn=k=>'[data-five="'+k+'"]',act=k=>press(btn(k));
  const read=(key=storage)=>p.evaluate(key=>JSON.parse(sessionStorage.getItem(key)),key);
  const check=async()=>{
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    const small=await q('.bf :is(button,input,summary,[role=slider]):visible').evaluateAll(nodes=>nodes.filter(el=>{
      const r=el.getBoundingClientRect();return r.width<44||r.height<44;
    }).map(el=>el.outerHTML.slice(0,100)));
    assert.deepEqual(small,[]);
    assert.ok(await q('.bf-primary:visible').count()<=1);
  };
  async function shot(tag){
    if(!process.env.GUIDE_SHOTS)return;
    await p.evaluate(()=>scrollTo({top:0,behavior:'instant'}));
    await p.screenshot({fullPage:true,path:path.join(process.env.GUIDE_SHOTS,width+'-'+colorScheme+'-'+tag+'.png')});
  }
  async function enter(){
    if(!await q('.bf').isVisible())await press('[data-mood="1"]');
    await q('.bf').waitFor();
  }
  await p.goto(url+'?skats='+view);
  if(view!=='rudis')await enter();
  const reload=async()=>{await p.reload();await enter()};
  return {p,q,press,btn,act,read,check,shot,reload};
}

const levers=hints=>({step:'lever',lv:{i:-1,guide:false,hints}});
async function verifyLevers(b,w,h,theme){
  const {p,q,press,btn,act,read,check,shot,reload}=await open(b,w,h,theme,levers(0));
  const positions=()=>q('.lv-keys button,[data-five=bake]').evaluateAll(nodes=>nodes.map(el=>{
    const {x,y,width,height}=el.getBoundingClientRect();return [x,y+scrollY,width,height];
  }));
  async function miss(){
    const before=await positions();assert.equal(before.length,4);
    await act('bake');await check();
    assert.deepEqual(await positions(),before,'Lever and bake positions at '+w+' '+theme);
  }
  const plan=async()=>{
    assert.equal(await q('.lv-cover').count(),5);
    assert.deepEqual(await q('[data-dial]').evaluateAll(els=>els.map(el=>el.valueAsNumber)),[2,-4]);
    assert.equal(await q(btn('key0')).getAttribute('aria-pressed'),'true');
    assert.equal(await q('.lv-steps li').count(),3);
    assert.match(await q('.lv-steps').innerText(),/Skaitļi jau iestatīti. Spied «Cep!»./);
    assert.equal(await q('.pg-now span').first().innerText(),'Spied «Cep!».');
    await check();
  };
  await act('key1');await miss();
  assert.match(await q('.lv-note').innerText(),/Ar Zvaigzni neizdosies.*Pipars un Poga.*8 °C/);
  assert.ok(!await q(btn('lvsolve')).isVisible());
  assert.deepEqual((await read()).lv.misses,[0,1,0],'Saved before first reload');
  await reload();assert.deepEqual((await read()).lv.misses,[0,1,0],'Restored first mistake');
  assert.match(await q('.lv-note').innerText(),/Ar Zvaigzni neizdosies/);
  await act('key0');await p.press('[data-dial=pair]','Home');await miss();
  assert.match(await q('.lv-note').innerText(),/Mēness der! Vispirms/);
  assert.deepEqual((await read()).lv.misses,[1,1,0],'Saved both levers');
  await reload();assert.deepEqual((await read()).lv.misses,[1,1,0],'Restored both levers');
  assert.match(await q('.pg-now').innerText(),/Mēģini vēlreiz vai spied «Parādīt risinājumu»./);
  await shot('mistakes');await press('.pg-now');assert.ok(await q(btn('lvsolve')+'.pg-focus').isVisible());
  await act('lvsolve');await plan();await reload();await plan();await shot('solution');
  await press('.pg-now');assert.ok(await q(btn('bake')+'.pg-focus').isVisible());
  await act('bake');assert.match(await q('.lv-note').innerText(),/Visi pieci smaida/);
  assert.equal(await q('#bread-book [data-page="7"] .merit-help').textContent(),'Ar palīdzību');
  assert.equal((await read('bread.detective.session.v1')).leverGold,false);
  await act('zero');await act('rotate');await act('offer');await act('serve');
  const hidden=await p.evaluate(()=>breadFive.deck[0].hidden);
  await press('[data-loaf="'+hidden[1]+'"]');await act('sliceTurn');
  await press('[data-loaf="'+hidden[0]+'"]');await act('ends');
  assert.equal(await q('.bf-finish .ov-stars').textContent(),'★');
  await p.close();console.log('PASS lever feedback, positions, reload, assisted completion',w,h,theme);
}

async function verifyGuide(b){
  for(let n=0;n<=5;n++){
    const {p,q,act,btn,reload,shot}=await open(b,390,664,'light',levers(n));
    if(!n){
      assert.ok(!await q(btn('lvsolve')).isVisible());
      await act('lvhint');await shot('guide');await reload();
    }
    assert.equal(await q('.lv-steps li').count(),3);
    if(n===5){
      assert.equal(await q('.lv-cover').count(),5);
      assert.match(await q('.lv-steps').innerText(),/Skaitļi jau iestatīti/);
      await p.press('[data-dial=all]','ArrowLeft');await reload();
      assert.equal(await q('[data-dial=all]').inputValue(),'1');
    }
    assert.match(await q('.lv-steps').innerText(),/Zvaigzne neder: Pipars 224° un Poga 216°/);
    await act('lvsolve');assert.equal(await q('.lv-cover').count(),5);
    await p.close();
  }
  console.log('PASS single guide, legacy hints 1–5, editing an applied plan');
}

const orders=[[0,12],[2,11],[1,11],[0,10],[1,13],[2,10],[0,14],[2,13]];
async function verifySteam(b,index,w,h,theme,story=false){
  const {p,q,btn,act,read,check,reload,shot}=await open(b,w,h,theme,{index,step:'steam'},story?'rudis':'tvaiks');
  const log=()=>read('bread.detective.session.v1');
  if(story){
    // Continue from the solved case without replacing the independent steam tray.
    await p.evaluate(()=>sessionStorage.setItem('bread.detective.session.v1',JSON.stringify({
      num:0,stage:'won',basket:222,lastPart:1,rdBake:{index:0,steam:0,vent:16,mode:'ready'}
    })));
    await p.reload();await q('.rd-batch').waitFor();
  }
  const state=async()=>story?(await log()).rdBake:(await read()).steam;
  const bake=async()=>{await act('steamRun');await act('steamEnd')};
  const visible=()=>q(btn('steamSolve')).isVisible();
  assert.ok(!await visible());await bake();assert.ok(!await visible());
  await reload();assert.equal((await state()).failures,1);
  await bake();await reload();assert.equal((await state()).failures,2);
  assert.ok(await visible());await check();
  if(!story)await shot('retry');
  await act('steamSolve');await reload();
  const [a,z]=orders[index],calc=a===0?'Tvaiks 0. minūtē. Lūka 20 − '+(20-z)+' = '+z:
    a===2?'Tvaiks 2. minūtē. Lūka 2 + '+(z-2)+' = '+z:'Lūka '+z+'. minūtē. Tvaiks '+z+' − '+(z-1)+' = 1';
  const s=await state();
  assert.deepEqual([s.steam,s.vent,s.mode,s.failures],[a,z,'ready',2]);
  assert.equal(await q('.bs-solution').innerText(),calc+'. minūtē. Atzīmes jau iestatītas. Spied «Sākt cepšanu».');
  assert.equal(await q(btn('steamRun')).innerText(),'Sākt cepšanu');
  assert.ok(!await q('.bs-response').isVisible());
  assert.ok((await log()).helpCards&(1<<index));await check();
  if(!story)await shot('steam');
  await bake();assert.equal(await q('.bs-window').getAttribute('data-outcome'),'gold');
  assert.ok(!await visible());assert.equal((await state()).failures,2);
  if(story){
    await act('showLevers');await act('lvhint');await act('lvsolve');await reload();
    assert.equal(await q('.lv-cover').count(),5);assert.equal((await read()).step,'steam');
  }else if(!index){
    await p.click('[data-action=new]');assert.equal((await state()).failures,0);
    assert.ok(!await visible());
  }
  await p.close();console.log('PASS steam',index,w,theme,story?'linked':'independent');
}

(async()=>{
  const b=await chromium.launch();
  try{
    for(const theme of ['light','dark'])for(const [w,h] of [[320,568],[390,664],[1366,768]])
      await verifyLevers(b,w,h,theme);
    await verifyGuide(b);
    for(const i of orders.keys()){
      const [w,h]=[[320,568],[390,664],[1366,768]][i%3];
      await verifySteam(b,i,w,h,i%2?'dark':'light');
    }
    await verifySteam(b,0,390,664,'dark',true);
    assert.deepEqual(errors,[]);
  }finally{await b.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
