// Play one complete game through visible controls, without seeding progress.
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const url=require('node:url').pathToFileURL(require('node:path').resolve(__dirname,'../index.html')).href+'?analytics=off#speles';
const shots=process.env.PROGRESS_SHOTS;
const failures=[],seen=new Set();
let visits=0,commands=0;
async function play(browser){
  const p=await browser.newPage({viewport:{width:390,height:664},hasTouch:true,reducedMotion:'reduce',offline:true});
  p.on('pageerror',e=>{failures.push(e.message);console.error(e.stack.slice(0,320))});
  p.setDefaultTimeout(2400);
  const shot=async n=>{if(shots)await p.screenshot({path:shots+'/'+n+'.png'})};
  const check=async()=>{
    visits++;
    const data=await p.evaluate(()=>{
      const now=document.querySelector('.pg-now'),bar=document.querySelector('.pg-bar');
      if(!now||!bar)throw Error('Missing progress strip');
      const span=now.querySelector('span'),text=span.textContent;
      const clean=s=>s.replace(/[→←↻✓]/g,'').trim().replace(/\s+/g,' ');
      const labels=[...document.querySelectorAll('#bread-game button')].filter(b=>b.offsetHeight&&!b.disabled).map(b=>clean(b.innerText));
      const problems=[];
      if(!bar.offsetHeight||now.offsetHeight<44||!text||/undefined|NaN/.test(text+bar.innerText))problems.push('empty');
      if(span.offsetHeight>parseFloat(getComputedStyle(span).lineHeight)*2+1)problems.push('lines '+span.offsetHeight);
      if(document.documentElement.scrollWidth>innerWidth)problems.push('overflow');
      const names=[...text.matchAll(/(?:[Ss]pied|vai) «(.*?)[»](?=\.| vai|$)/g)].map(m=>m[1]);
      for(const name of names)if(!labels.includes(clean(name)))problems.push('missing '+name+' from '+labels.filter(l=>l.length>4).join('|').slice(0,300));
      return {text,problems,n:names.length,disabled:now.disabled,title:bar.getAttribute('aria-label')};
    });
    commands+=data.n;
    if(!seen.has(data.text)){
      seen.add(data.text);console.log(visits,data.title,data.text);
      if(!data.disabled){
        await p.tap('.pg-now');
        const target=await p.evaluate(()=>{
          const el=document.querySelector('#bread-game .pg-focus');
          if(!el)return 'no target';
          const r=el.getBoundingClientRect();
          if(r.bottom<50||r.top>innerHeight||!r.width)return 'outside '+el.className;
          if(el.matches('[data-answer],[data-num],[data-loaf],[data-proof-choice],[data-case=guess],[data-case=solve],[data-case=mark]'))return 'answer revealed';
        });
        if(target)data.problems.push(target);
      }
    }
    for(const issue of data.problems){
      const error=data.text+' '+issue;
      if(!failures.includes(error)){failures.push(error);console.log('FAIL',error)}
    }
  };
  const hit=async q=>{await p.tap(q);await check()};
  const act=k=>hit('[data-action='+k+']'),piece=i=>hit('[data-piece="'+i+'"]');
  const num=n=>hit('#klaips-lab [data-num="'+n+'"]');
  const c=(k,i)=>hit('[data-case="'+k+'"]'+(i===undefined?'':'[data-i="'+i+'"]'));
  const adjust=async(q,n)=>{
    const a=Number(await p.inputValue(q));
    for(let i=0;i<Math.abs(n-a);i++)await p.press(q,n<a?'ArrowLeft':'ArrowRight');
    await check();
  };
  async function panel(i,close='button'){
    await p.tap('.pg-bar');await p.waitForSelector('#pg-panel[open]');
    assert.equal(await p.locator('#pg-panel ul li').count(),6);
    const state=await p.evaluate(()=>({
      lights:JSON.parse(sessionStorage.getItem('klaips.parts.v1'))||[],
      best:JSON.parse(sessionStorage.getItem('klaips.progress.v1')),
      rows:[...document.querySelectorAll('#pg-panel ul li>b')].map(e=>Number(e.textContent.split(' ')[0]))
    }));
    assert.deepEqual(state.rows,state.best);
    assert.equal(state.lights.filter(Boolean).length,i);
    assert.match(await p.innerText('.pg-bar'),new RegExp('Daļas '+i+' no 6'));
    if(i===2)await shot('07-panelis');
    if(close==='back')await p.goBack();
    else if(close==='escape')await p.keyboard.press('Escape');
    else if(close==='outside')await p.touchscreen.tap(65,32);
    else await p.tap('#pg-panel button');
    await p.waitForSelector('#pg-panel',{state:'hidden'});
    assert.ok(await p.evaluate(()=>document.activeElement.matches('.pg-bar')));
  }
  await p.goto(url);
  await p.tap('[data-start="1"]');await shot('01-ietilpiba');await check();
  await panel(0,'escape');
  for(const i of [2,3]){await piece(i);await act('table')}
  for(const i of [2,3,4]){await piece(i);await act('turn');await hit('#bread-tray [data-cell="'+(12+2*(i-2))+'"]')}
  await panel(1,'back');
  await p.tap('[data-start="2"]');await shot('02-vienmeriba');await check();
  for(let i=0;i<6;i++)await num(i);
  for(const n of [224,216]){await num(n);await hit('[data-cmd=next]')}
  for(const n of [218,4,2])await num(n);
  await hit('[data-cmd=B]');await panel(2,'outside');
  await p.tap('[data-start="3"]');await shot('03-lietas');await check();
  const heat=n=>adjust('#mk-adjust',n),basket=n=>adjust('#mk-basket',n);
  for(const [i,x] of [[3,0],[0,-4],[1,4],[2,2]]){await heat(x);await c('mark',i)}
  await c('continue');await c('undo',4);await c('undo',-4);await basket(222);await c('check');await c('next');
  await heat(1);await c('probe');
  for(const [i,t] of [221,219,219,220,221].entries())if(i)await c('guess',i*1000+t);
  await c('door');await c('solve',221);await c('next');
  await heat(4);await c('suspect',2);await c('solve',218);await c('next');
  await c('equation');
  assert.match(await p.innerText('#rd-ledger'),/trīs redzamo rausīšu sākuma temperatūras/);
  assert.match(await p.innerText('#rd-ledger'),/No abu summas atņem 6 °C/);
  await c('equation');
  await basket(222);await c('basket',1);await basket(216);await c('tie');await c('check');
  await panel(3);
  await p.tap('[data-action=toFive]');await shot('04-pieci');await check();
  const five=k=>hit('[data-five="'+k+'"]');
  for(let i=0;i<6;i++)await hit(i<2?'[data-rd=minus]':'[data-rd=plus]');
  for(const k of ['change','enough'])await hit('[data-rd='+k+'][data-proof-choice="2"]');
  await hit('[data-rd=continue]');await five('wind2');await five('showSteam');
  for(let i=0;i<4;i++)await p.press('[data-pin=vent]','ArrowLeft');
  for(const k of ['steamRun','steamEnd','showLevers','key0'])await five(k);
  await adjust('[data-dial=all]',2);await adjust('[data-dial=pair]',-4);
  for(const k of ['bake','zero','rotate','offer','choose'])await five(k);
  for(const i of [1,0,2])await hit('[data-loaf="'+i+'"]');
  await five('sliceTurn');await five('ends');await panel(4);
  await p.tap('[data-action=toTray]');await shot('05-plats');await check();
  for(let k=0;k<3;k++){
    if(k)await act('nextOven');
    // Each oven has a different map. Check both half-times and the combined mean.
    async function half(){
      const values=(await p.locator('.turn-sources button').allTextContents()).map(Number);
      assert.equal(values.length,6);
      if(await p.isVisible('[data-cmd=rest]'))await hit('[data-cmd=rest]');
      else for(let j=0;j<6;j++)await num(j);
      const mean=values.reduce((a,x)=>a+x)/6;
      await num(mean);return mean;
    }
    const before=await half();await act('otherHalf');const after=await half();
    await num((before+after)/2);
    if(await p.isVisible('[data-action=nextTin]'))await hit('[data-series=B]');
    for(let i=0;i<10&&await p.isVisible('.turn-sources button,[data-action=nextTin]');i++){
      if(i)await act('nextTin');
      await half();
      if(!await p.locator('[data-action=nextTin]').count())break;
    }
    await hit('#klaips-lab [data-action=turnView]');
    const [a,b,best,plan]=await p.evaluate(()=>{
      const i=JSON.parse(sessionStorage.getItem('klaips.ovens.v1')).oven.card;
      const r=breadMath.compare(breadMath.maps[i],3);
      return [r.A.D,r.B.D,r.best,r.plan];
    });
    for(const n of [a,b]){await p.fill('#turn-distance',String(n));await act('judge')}
    for(const value of [best,plan])await hit('[data-action=judge][value='+value+']');
  }
  await panel(5);
  assert.deepEqual(await p.evaluate(()=>JSON.parse(sessionStorage.getItem('klaips.ovens.v1')).oven.best),[3,3,3]);
  await p.tap('[data-action=toTrio]');await shot('06-cepieni');await check();
  for(let i=0;i<3;i++){
    if(i)await hit('[data-bt=next]');
    await hit('[data-bt=bake]');await hit('[data-bt=finish]');
  }
  await panel(6);
  await p.tap('[data-action=games]');await p.waitForSelector('.maja');
  await p.reload();await p.waitForSelector('.vakara');
  await hit('[data-start="1"]');await panel(6);
  assert.deepEqual(await p.evaluate(()=>JSON.parse(sessionStorage.getItem('klaips.progress.v1'))),[5,3,4,5,3,3]);
  await p.close();
}
(async()=>{
  const b=await chromium.launch();
  try{await play(b);assert.deepEqual(failures,[]);console.log('PASS',visits,'states',seen.size,'instructions',commands,'named buttons')}
  finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
