// Follow the same routes as the pupil. No script sets a slider's value or a score.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {checkStep}=require('./bread-step-target.cjs');
const url=require('node:url').pathToFileURL(require('node:path').resolve(__dirname,'../index.html')).href+'?analytics=off#speles';
const shots=process.env.SOLIS_SHOTS;
const errors=[];
const devices=[[320,568,'keyboard'],[390,664,'touch'],[1366,768,'mouse']];
// Independent examples: fan notch, gap, heat, hatch, steam. The last two
// orders use Tvid = 221, B = 19, Q = 399 and D = 12.25.
const plans=[[2,4,-2,12,0],[0,4,1,13,0],[3,3.75,2,10,1],[3,4,-2,12,2],[3,3.5,2,12,1],[3,2,-1,12,0]];
async function open(b,[width,height,device],colorScheme,complete=false){
  const p=await b.newPage({offline:true,viewport:{width,height},colorScheme,hasTouch:device==='touch',reducedMotion:'reduce'});
  p.on('pageerror',e=>errors.push(e.message));
  p.setDefaultTimeout(5000);
  // Only the five unrelated parts are pre-completed for the evening variant.
  if(complete)await p.addInitScript(()=>sessionStorage.setItem('klaips.parts.v1','[true,true,true,true,true,false]'));
  const q=s=>p.locator(s);
  const hit=s=>device==='touch'?p.tap(s):device==='keyboard'?p.press(s,'Enter'):p.click(s);
  const bt=k=>hit('[data-bt='+k+']'),bp=k=>hit('[data-bp='+k+']');
  const shot=async label=>{
    if(!shots)return;
    await p.evaluate(()=>scrollTo({top:0,behavior:'instant'}));
    await p.screenshot({fullPage:true,path:shots+'/'+width+'-'+colorScheme+'-'+label+'.png'});
  };
  const cdp=device==='touch'?await p.context().newCDPSession(p):null;
  async function slide(n){
    const range=q('[data-slide]');
    const {lo,hi,from}=await range.evaluate(el=>({lo:+el.min,hi:+el.max,from:el.valueAsNumber}));
    assert.ok(n>=lo&&n<=hi);
    if(device==='keyboard'){
      for(let j=0;j<Math.abs(n-from);j++)await range.press(n<from?'ArrowLeft':'ArrowRight');
    }else{
      await range.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
      const r=await range.boundingBox(),y=r.y+r.height/2;
      const x=v=>r.x+12+(r.width-24)*(v-lo)/(hi-lo);
      if(cdp){
        const touch=(type,v)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:v==null?[]:[{x:x(v),y}]});
        await touch('touchStart',from);await touch('touchMove',(from+n)/2);await touch('touchMove',n);await touch('touchEnd');
      }else{
        await p.mouse.move(x(from),y);await p.mouse.down();await p.mouse.move(x(n),y,{steps:5});await p.mouse.up();
      }
    }
    assert.equal(await range.inputValue(),String(n),device+' slider '+n);
    if(await range.getAttribute('data-slide')==='vent'){
      const a=await range.boundingBox(),m=await q('.bp-time b').boundingBox();
      assert.ok(Math.abs(a.x+12+(a.width-24)*(n-lo)/(hi-lo)-m.x-m.width/2)<1,'L marker under thumb');
    }
  }
  async function layout(){
    const problems=await p.evaluate(()=>{
      const bad=[];
      if(document.documentElement.scrollWidth>innerWidth)bad.push('horizontal overflow');
      const visible=e=>e.getClientRects().length&&e.checkVisibility({visibilityProperty:true});
      const all=sel=>[...document.querySelectorAll(sel)].filter(visible);
      const primary=all('.bt .bf-primary');
      if(primary.length!==1)bad.push('primary count '+primary.length);
      // Check the rendered green wood, including rules that could override the class.
      const green=all('.bt button:enabled').filter(e=>{
        const style=getComputedStyle(e);
        const colors=style.backgroundImage.match(/rgb\([^)]+\)/g);
        const rgb=(colors?.at(-1)??style.backgroundColor).match(/\d+/g).map(Number);
        return (colors||rgb[3]!==0)&&rgb[1]>rgb[0]&&rgb[1]<110&&rgb[1]>rgb[2];
      });
      if(green.length!==1||green[0]!==primary[0])bad.push('dark green '+green.map(e=>e.innerText));
      for(const e of all('.bt button, .bt summary, .bt input, .bt select, .pg-now')){
        const r=e.getBoundingClientRect();
        if(r.width<43.99||r.height<43.99)bad.push([e.outerHTML.slice(0,68),r.width,r.height]);
        const card=e.closest('.bp-paper')?.getBoundingClientRect();
        if(card&&(r.right>card.right+1||r.left<card.left-1))bad.push('outside paper '+e.innerText);
      }
      for(const e of all('.bp-slide,.bp-paper,.bp-terms,.bp-head,.bl-save,.bp-rail,.ov-result,.bp-grid,.pg-now')){
        if(e.scrollWidth>e.clientWidth+1)bad.push(e.className+' overflow');
      }
      for(const e of all('.bp-slide>.bp-read')){
        const slider=e.parentElement.querySelector('[data-slide]').getBoundingClientRect();
        const pic=e.parentElement.querySelector('.bp-picture').firstElementChild.getBoundingClientRect();
        if(slider.top-e.getBoundingClientRect().bottom<6||pic.top-slider.bottom<6)bad.push('focus ring touches label');
      }
      for(const e of all('.bp-time small'))if(e.offsetHeight>parseFloat(getComputedStyle(e).fontSize)*1.8)bad.push('split tick');
      // A narrow segment has no label. It must still be drawn at full height.
      for(const e of document.querySelectorAll('.bp-time span'))if(e.getBoundingClientRect().height<20)bad.push('collapsed '+e.className);
      return bad;
    });
    assert.deepEqual(problems,[],width+' '+colorScheme+' '+await q('.pg-now span').innerText()+' '+JSON.stringify(problems));
  }
  async function now(selector){
    await checkStep(p);
    const msg=await q('.pg-now span').innerText();
    assert.ok(await q(selector+'.pg-focus').isVisible(),msg+' should locate '+selector);
    await layout();
  }
  await p.goto(url);await hit('[data-start="3"]');await hit('[data-mood="3"]');
  return {p,q,hit,bt,bp,shot,slide,now,layout};
}
async function solve(t,i,record=false){
  const {p,q,hit,bp,slide,shot,now}=t;
  const [wind,gap,heat,L,P]=plans[i],timed=i>=4;
  const capture=name=>record&&shot((timed?'timed-':'')+name);
  const input=(key,n)=>p.fill(timed?'input:not([type=range])[data-number="'+key+'"]':'#bp-number',String(n).replace('.',','));
  const check=async()=>{
    assert.ok(await q('.bp-paper .bp-terms').isVisible());
    await now('[data-bp=check]');await bp('check');
    assert.ok(await q('[data-bp=next]').isVisible(),await q('#bp-message').innerText());
    await now('[data-bp=next]');
  };
  await slide(wind);
  assert.equal(await q('.bp-now circle').count(),5);
  assert.equal(await q('.bp-was circle').count(),5);
  await capture('wind');
  await input('span',gap);await check();
  if(i===0||i===4){
    await hit('[data-nudge="-1"]');
    assert.equal(await q(timed?'[data-number=span]':'#bp-number').inputValue(),'');
    assert.equal(await q('#bp-message').innerText(),'');
    assert.ok(await q('[data-bp=check]').isVisible());
    await hit('[data-nudge="1"]');await input('span',gap);await check();
  }
  await bp('next');await slide(heat);
  if(timed)await input('T',221);
  await capture('heat');
  await check();await bp('next');
  if(timed){
    await input('B',19);await input('Q',399);await check();await bp('next');
  }
  await t.layout();
  await input('L',10);assert.equal(await q('[data-slide=vent]').inputValue(),'10');
  await slide(L);assert.equal(await q(timed?'input:not([type=range])[data-number=L]':'#bp-number').inputValue(),String(L));
  if(timed)await input('dry',12.25);
  await capture('hatch');
  await check();await bp('next');
  await slide(P);await capture('steam');
  await input('wet',L-P);await check();await bp('next');
}
async function allOrders(b,device,theme){
  const t=await open(b,device,theme,theme==='dark'),{p,q,bt,bp,hit,now,shot}=t;
  try{
    for(let i=0;i<6;i++){
      assert.equal(await q('.bt-order select').inputValue(),String(i));
      await bt('formulas');
      if(i===4){
        await hit('[data-method="1"]');await now('[data-bp=check]');
        assert.equal(await q('[data-slide]').count(),0);
        assert.ok(await q('.bp-paper .bp-terms').isVisible());await hit('[data-method="0"]');
      }
      await solve(t,i,i===0||i===4&&device[0]===390);
      await now('[data-bp=use]');await bp('use');
      await bt('bake');await bt('finish');
      assert.match(await q('.bt-score').innerText(),/100 \/ 100/);
      assert.match(await q('.pg-now span').innerText(),/^Pasūtījums izpildīts! Spied «/);
      if(i===0&&theme==='light'&&device[2]==='keyboard'){
        // A 100 in the first bake still counts after two lower scores. A new
        // series keeps the record but must earn its own success message.
        const lowerScore=async()=>{
          await q('#bt-shift').press('End');
          await bt('bake');await bt('finish');
          assert.doesNotMatch(await q('.bt-score h3').innerText(),/100 \/ 100/);
        };
        for(let j=0;j<2;j++){await bt('next');await lowerScore();}
        await now('[data-bt=other]');
        assert.equal(await q('.pg-now span').innerText(),'Pasūtījums izpildīts! Spied «Tālāk: Piena maizītes».');
        await shot('perfect-earlier');
        await bt('again');
        for(let j=0;j<3;j++){
          if(j)await bt('next');
          await lowerScore();
        }
        assert.match(await q('.ov-result h3').innerText(),/100 p\./);
        assert.equal(await q('.pg-now span').innerText(),'Trīs cepieni pabeigti! Spied «Tālāk: Piena maizītes».');
        await shot('previous-record');
        console.log('PASS N4 perfect first bake, lower last bake, separate series with retained record');
      }
      if(i===0&&theme==='dark'){
        assert.match(await q('.ov-result').innerText(),/Visas 6 daļas pabeigtas! Maiznīcā jau vakars. Ja gribi, izcep arī pārējos pasūtījumus./);
        assert.ok(await q('.ov-result [data-action=games]:not(.bf-primary)').isVisible());
      }
      if(i<5){await now('[data-bt=other]');await bt('other');}
    }
    await now('.ov-result [data-action=games]');
    assert.match(await q('.ov-result').innerText(),/Visi 6 pasūtījumi izcepti!/);
    assert.ok(await q('[data-bt=again]').isVisible());await shot('end');
    await hit('.ov-result [data-action=games]');await q('.maja').waitFor();
    if(theme==='dark')assert.equal(await q('.vakara').innerText(),'Vakars. Viss izcepts!');
    else assert.equal(await q('[data-start="3"]').innerText(),'Turpināt');
    console.log('PASS',device,theme,'six 100/100 orders and bakery',theme==='dark'?'evening':'continue');
  }finally{await p.close()}
}
async function practice(b){
  const t=await open(b,devices[1],'light'),{p,q,hit,bt,bp,shot,now}=t;
  try{
    await bt('lab');await now('[data-bl=apply]');await hit('[data-bl=apply]');
    for(let i=0;i<3;i++){
      if(i)await bt('next');
      await bt('bake');
      if(!i){
        await bt('lab');await now('[data-bl=leave]');
        assert.match(await q('[data-bl=leave]').innerText(),/Atpakaļ pie cepiena/);
        await hit('[data-bl=leave]');assert.ok(await q('[data-bt=pause]').isVisible());
      }
      await bt('finish');
      if(i===1){
        await hit('[data-bake="0"]');await bt('lab');await now('[data-bl=leave]');
        assert.match(await q('[data-bl=leave]').innerText(),/Atpakaļ pie rezultāta/);
        await hit('[data-bl=leave]');await bt('return');
      }
    }
    await now('[data-bt=other]');
    assert.equal(await q('.pg-now span').innerText(),'Trīs cepieni pabeigti! Spied «Tālāk: Piena maizītes».');
    await shot('three-only');
    await bt('investigate');
    const before=await q('#bl-range-0').inputValue();
    await q('#bl-range-0').press(before==='0'?'End':'Home');
    assert.notEqual(await q('#bl-range-0').inputValue(),before);
    await now('[data-bl=leave]');await shot('practice');
    assert.equal(await q('[data-bl=leave]').innerText(),'Tālāk: Piena maizītes →');
    await hit('[data-bl=leave]');
    assert.equal(await q('.bt-order select').inputValue(),'1');
    assert.equal(await q('[data-bt=bake]').innerText(),'Sākt 1. cepienu');
    await p.selectOption('.bt-order select','0');await bt('formulas');await solve(t,0);
    await now('[data-bp=exit]');await bp('exit');
    assert.equal(await q('.bt-order select').inputValue(),'1');
    await p.selectOption('.bt-order select','0');
    assert.match(await q('.ov-result').innerText(),/42 p\./);
    // Three ordinary attempts must also terminate after six orders, even
    // without a single perfect result. The last training exit leads home.
    await bt('other');
    for(let i=1;i<6;i++){
      assert.equal(await q('.bt-order select').inputValue(),String(i));
      for(let j=0;j<3;j++){
        if(j)await q('[data-bt=next]').press('Enter');
        await q('[data-bt=bake]').press('Enter');
        await q('[data-bt=finish]').press('Enter');
      }
      if(i<5)await bt('other');
    }
    await now('.ov-result [data-action=games]');
    await bt('lab');await now('[data-bl=leave]');
    assert.equal(await q('[data-bl=leave]').innerText(),'Uz maiznīcu →');
    await hit('[data-bl=leave]');await q('.maja').waitFor();
    assert.equal(await q('[data-start="3"]').innerText(),'Turpināt');
    console.log('PASS paused bake, old result, graph and sheet exits, all 18 bakes and final training exit');
  }finally{await p.close()}
}
(async()=>{
  const b=await chromium.launch();
  try{
    await practice(b);
    for(const theme of ['light','dark'])await Promise.all(devices.map(d=>allOrders(b,d,theme)));
    assert.deepEqual(errors,[]);
  }finally{await b.close()}
})().catch(err=>{console.error(err,errors);process.exitCode=1});
