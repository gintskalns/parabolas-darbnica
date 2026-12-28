const {chromium}=require('playwright'),assert=require('node:assert/strict');
const url=require('node:url').pathToFileURL(require('node:path').resolve(__dirname,'../index.html')).href+'?analytics=off';
const errors=[];
async function open(b,width=390,height=664,colorScheme='light',suffix='#speles'){
 const p=await b.newPage({viewport:{width,height},hasTouch:true,colorScheme,reducedMotion:'reduce'});
 p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
 p.setDefaultTimeout(8500);
 if(process.env.AXE_FILE)await p.addInitScript({path:process.env.AXE_FILE});
 await p.goto(url+suffix);return p;
}
const tools=p=>{
 const tap=sel=>p.tap(sel),act=k=>tap('[data-action='+k+']'),start=n=>tap('[data-start="'+n+'"]'),mood=n=>tap('[data-mood="'+n+'"]');
 const piece=n=>tap('[data-piece="'+n+'"]'),cell=(x,y)=>tap('#bread-tray [data-cell="'+(x+6*y)+'"]');
 const id=()=>p.evaluate(()=>history.state?.bread?.id);
 const verify=async name=>{await p.waitForFunction(k=>history.state?.bread?.id===k,name);await p.waitForTimeout(70);};
 const back=async name=>{await p.goBack();await verify(name)};
 const forward=async name=>{await p.goForward();await verify(name)};
 return {tap,act,start,mood,piece,cell,id,verify,back,forward};
};
async function solve(p,other=false,check=()=>{}){
 const {piece,act,cell}=tools(p);
 for(const i of other?[0,1,2,3]:[2,3]){await piece(i);await act('table');await check()}
 for(const i of other?[0,1,2]:[2,3,4]){await piece(i);await act('turn');await cell(2*(other?i:i-2),other?0:2);await check()}
 if(other)for(const i of [3,4]){await piece(i);await cell(3*(i-3),3)}
}

const out=process.env.BREAD_CAPTURES;
const shot=async(p,name)=>{if(out)await p.screenshot({path:out+'/'+name+'.png'})};
async function visible(p,selector){
  const box=await p.locator(selector).first().boundingBox();
  assert.ok(box&&box.y>=0&&box.y+box.height<=p.viewportSize().height,selector+' '+JSON.stringify(box));
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth),0);
}
async function scan(p){
  if(!process.env.AXE_FILE)return;
  const issues=await p.evaluate(async()=> (await axe.run(document.querySelector('#bread-game'))).violations.map(v=>[v.id,v.nodes.map(n=>n.target[0])]));
  assert.deepEqual(issues,[]);
}
async function packing(b){
  for(const [w,h] of [[390,664],[375,667],[412,780],[320,568],[360,640]]){
    const p=await open(b,w,h,w===375?'dark':'light');
    const {start,act,cell,back,verify}=tools(p);
    await start(1);
    for(const q of ['.pg-now','#bread-tray','#bread-table [data-piece="4"]','[data-action=turn]'])await visible(p,q);
    const sizes=await p.evaluate(()=>['#bread-tray .b-space','#bread-table .b-space'].map(q=>document.querySelector(q).getBoundingClientRect().width));
    assert.ok(Math.abs(sizes[0]-sizes[1])<1.5);
    if(w===390)await shot(p,'01-ietilpiba');
    if(w>=375)await scan(p);
    await cell(0,4);await visible(p,'#bread-feedback');
    assert.match(await p.innerText('#bread-feedback'),/ārpus/);
    await solve(p,false,async()=>{assert.ok(await p.evaluate(()=>Math.abs(document.querySelector('#bread-game nav').getBoundingClientRect().top)<2))});
    assert.match(await p.innerText('.pack-goal'),/Visi pieci klaipi ietilpst!/);
    assert.equal(await p.locator('#bread-game [data-start]').count(),1);
    for(const q of ['.pack-goal','[data-start="2"]','[data-action=bonus]'])await visible(p,q);
    if(w===390)await shot(p,'02-rezultats');
    await start(2);await verify('tiles');
    assert.ok(await p.isHidden('#bread-dialog'));
    if(w===390||w===375){
      await back('pack');await act('bonus');
      assert.ok(await p.isVisible('.pack-first svg'));
      await solve(p);assert.match(await p.innerText('#bread-feedback'),/tas pats izkārtojums/);
      assert.equal(await p.innerText('#bread-feedback'),'Šis ir tas pats izkārtojums. Noliec formas uz galda un saliec citādi.');
      assert.equal(await p.locator('.pack-next,.b-pack .b-good').count(),0);
      assert.doesNotMatch(await p.innerText('#bread-game'),/Visi pieci klaipi ietilpst|Atrisināts patstāvīgi/);
      for(const q of ['#bread-tray','#bread-feedback','[data-action=turn]','[data-action=undo]'])await visible(p,q);
      if(w===390)await shot(p,'05-atkartots');
      await act('undo');assert.equal(await p.locator('#bread-table button').count(),1);
      await act('retry');await solve(p,true);
      assert.match(await p.innerText('#bread-status'),/Abi izkārtojumi atrasti!/);
      assert.equal(await p.locator('.pack-next button').count(),1);
    }
    await p.close();console.log('PASS K1–K4',w,h);
  }
}
async function crowdedTable(b){
  for(const [w,h] of [[390,664],[375,667]]){
    const p=await open(b,w,h);
    const {start,piece,act}=tools(p);
    await start(1);
    for(let i=0;i<4;i++){
      await piece(i);await act('table');
      if(i<2)continue;
      for(const q of ['#bread-tray','[data-action=turn]','[data-action=undo]'])await visible(p,q);
      const pieces=await p.locator('#bread-table button').evaluateAll(all=>all.map(x=>{
        const {y,bottom,width,height}=x.getBoundingClientRect();return {y,bottom,width,height};
      }));
      assert.equal(pieces.length,i+2);
      assert.ok(pieces.every(x=>x.y===pieces[0].y&&x.width>=44&&x.height>=44&&x.bottom<=h));
      assert.ok(await p.evaluate(()=>Math.abs(document.querySelector('#bread-game nav').getBoundingClientRect().top)<2));
    }
    if(w===390)await shot(p,'04-piecas-formas');
    await act('turn');assert.equal(await p.locator('#bread-table [data-orientation=upright]').count(),1);
    await p.close();console.log('PASS U1',w,h);
  }
}
async function finishTiles(p){
  const num=n=>p.tap('#klaips-lab [data-num="'+n+'"]');
  for(let i=0;i<6;i++)await num(i);
  for(const n of [224,216]){await num(n);await p.tap('[data-cmd=next]')}
  for(const n of [218,4,2])await num(n);
  await p.tap('[data-cmd=B]');
  await visible(p,'[data-start="3"]');
  assert.equal(await p.locator('#bread-feedback + [data-start="3"]').count(),1);
}
// Compare the actual rendered colors in each theme, including the lab's button rules.
function luminance(color){
  const rgb=color.match(/\d+/g).slice(0,3).map(n=>n/255);
  const linear=rgb.map(v=>v<=0.04045?v/12.92:((v+0.055)/1.055)**2.4);
  return linear[0]*0.2126+linear[1]*0.7152+linear[2]*0.0722;
}
async function replay(b){
  for(const theme of ['light','dark']){
    const p=await open(b,390,664,theme);
    const {start,act,verify,tap,piece,cell}=tools(p);
    const home=async()=>{await act('games');await verify('home')};
    const again=async n=>{
      const btn=p.locator('.gatavs [data-start="'+n+'"]');
      assert.equal(await btn.innerText(),'Spēlēt vēlreiz');
      await start(n);
      assert.match(await p.innerText('#bread-status'),n===1?/Atrasts 1 no 2 izkārtojumiem.*2\. kārta/:/Uzvaras 1.*2\. kārta/);
    };
    await p.waitForSelector('.maja');
    const gap=await p.evaluate(()=>document.querySelector('.mz-foot details').getBoundingClientRect().top-
      document.querySelector('[data-action=restartGame]').getBoundingClientRect().bottom);
    assert.ok(gap>=8);
    await start(1);await solve(p);
    const primary=await p.locator('[data-start="2"]').evaluate(btn=>getComputedStyle(btn).color);
    await home();await again(1);
    await piece(3);await cell(0,3);
    await home();await again(1);
    assert.equal(await p.locator('#bread-table button').count(),1);
    await home();await start(2);await finishTiles(p);
    const colors=await p.locator('[data-start="3"]').evaluate(btn=>{
      const style=getComputedStyle(btn);
      return [style.color,style.backgroundColor];
    });
    assert.equal(colors[0],primary);
    const [lo,hi]=colors.map(luminance).sort((a,b)=>a-b);
    const contrast=(hi+0.05)/(lo+0.05);
    assert.ok(contrast>=4.5,theme+' contrast '+contrast);
    await home();await again(2);
    await tap('#klaips-lab [data-num="0"]');
    const saved=await p.locator('.landing .filled').allTextContents();
    assert.equal(saved.length,1);
    await home();await again(2);
    assert.deepEqual(await p.locator('.landing .filled').allTextContents(),saved);
    console.log('PASS replay 390x664',theme,'gap',gap,'contrast',contrast.toFixed(2),colors);
    await p.close();
  }
}
async function historyPath(b){
  const p=await open(b,390,664,'light','#prasme=rational.tile');
  const {start,mood,act,verify,back,forward}=tools(p);
  await p.fill('#tile-side','0,');await p.tap('#open-games');
  await start(1);await solve(p);await start(2);await finishTiles(p);await start(3);
  await verify('cases');
  await p.evaluate(()=>scrollTo(0,0));await visible(p,'nav [data-action=previous]');await visible(p,'nav [data-action=games]');
  assert.match(await p.innerText('#bread-game nav'),/Vienmērība/);
  await shot(p,'03-lemums');await mood(2);
  await verify('tray');
  for(const name of ['cases','tiles','pack','home'])await back(name);
  await p.goBack();await p.waitForSelector('#open-games');
  assert.ok(p.url().endsWith('#prasme=rational.tile'));
  assert.equal(await p.inputValue('#tile-side'),'0,');
  for(const name of ['home','pack','tiles','cases','tray'])await forward(name);
  await p.tap('[data-series=B]');
  const num=n=>p.tap('#klaips-lab [data-num="'+n+'"]');
  for(let i=0;i<2;i++){
    if(i)await act('nextTin');
    const values=(await p.locator('.turn-sources button').allTextContents()).map(Number);
    if(await p.isVisible('[data-cmd=rest]'))await p.tap('[data-cmd=rest]');
    else for(let j=0;j<6;j++)await num(j);
    await num(values.reduce((a,b)=>a+b)/6);
  }
  const score=()=>p.evaluate(()=>JSON.parse(sessionStorage.getItem('klaips.ovens.v1')).turn);
  const old=await score();assert.equal(old.streak,2);
  await mood(1);await act('previous');await verify('tray');
  assert.deepEqual(await score(),old);
  await p.reload();await verify('tray');assert.deepEqual(await score(),old);
  await act('games');await verify('home');await p.goBack();
  await p.waitForSelector('#open-games');assert.ok(p.url().endsWith('#prasme=rational.tile'));
  await p.close();console.log('PASS N2–N7, P3 and P4');
}
async function panels(b){
  const p=await open(b,1200,900,'dark');
  const {start,mood,act,back,forward,verify}=tools(p);
  await p.press('[data-start="1"]','Enter');
  await act('games');await verify('home');await start(2);
  assert.ok(await p.isVisible('#bread-dialog'));await p.press('#bread-cancel','Escape');
  await p.waitForFunction(()=>!history.state.bread.modal);
  await start(1);await act('reveal');await p.waitForSelector('#bread-dialog[open]');
  await p.goBack();await p.waitForSelector('#bread-dialog',{state:'hidden'});await verify('pack');
  await p.reload();await verify('home');
  await start(2);await act('switchView');await verify('plot');
  await p.fill('#bread-mean','223');await p.evaluate(()=>scrollTo(0,190));await p.waitForTimeout(100);
  await back('tiles');await forward('plot');assert.equal(await p.inputValue('#bread-mean'),'223');
  assert.equal(await p.evaluate(()=>scrollY),190);
  await p.reload();await verify('home');
  await start(3);
  const depth=()=>p.evaluate(()=>history.state.bread.depth),before=await depth();
  await p.press('#mk-adjust','ArrowRight');assert.equal(await depth(),before);
  for(const [i,t] of [[3,0],[0,-4],[1,4],[2,2]]){
    const shift=t-Number(await p.inputValue('#mk-adjust'));
    for(let j=0;j<Math.abs(shift);j++)await p.press('#mk-adjust',shift<0?'ArrowLeft':'ArrowRight');
    await p.click('[data-case=mark][data-i="'+i+'"]');
  }
  await p.click('[data-case=continue]');
  for(const value of [4,-4])await p.click('[data-case=undo][data-i="'+value+'"]');
  await p.click('[data-case=rd-chart]');await verify('rudis');
  assert.match(await p.innerText('.rd-reply'),/četru stabiņu novirzes ar to zīmēm/);
  await p.tap('[data-rd=formula]');
  assert.match(await p.innerText('#rd-rule'),/četru redzamo rausīšu sākuma temperatūras/);
  await back('cases');
  await mood(3);
  await p.click('[data-bt=lab]');await verify('lab');
  assert.ok(await p.isEnabled('.pg-now'));assert.ok(await p.isVisible('.pg-now u'));
  await p.click('.pg-now');assert.ok(await p.isVisible('[data-bl=apply].pg-focus'));
  await p.click('[data-bl=formulas]');await verify('formulas');
  await p.click('[data-bp=back]');await verify('lab');assert.ok(await p.isVisible('.bl'));
  await forward('formulas');assert.ok(await p.isVisible('.bp'));
  await p.reload();await verify('formulas');assert.ok(await p.isVisible('.bp'));
  assert.match(await p.innerText('.pg-now'),/Aprēķini starpību ΔT un spied «Pārbaudīt»/);
  await back('lab');await p.click('[data-bl=back]');await verify('oven');
  await p.close();console.log('PASS dialogs, reload, keyboard and nested pages');
}
async function archive(b){
  const p=await open(b,1200,900);
  const {start,verify,back,forward}=tools(p);
  // Limit the fixture to this fresh browser profile, without replaying the season.
  await p.evaluate(()=>sessionStorage.setItem('bread.detective.session.v1',
    JSON.stringify({version:2,finished:15,num:4,stage:'archive'})));
  // A finished investigation now continues in the first unfinished tab.
  await start(3);await verify('five');
  await p.tap('[data-mood="0"]');await verify('archive');
  await p.locator('[data-case=file]').first().click();await verify('cases');
  const label=await p.innerText('.cap .tag');
  await back('archive');assert.ok(await p.isVisible('.file-list'));
  await forward('cases');assert.equal(await p.innerText('.cap .tag'),label);
  await p.close();console.log('PASS archive and return');
}
(async()=>{
  const b=await chromium.launch();
  try{
    for(const test of [replay,crowdedTable,packing,historyPath,panels,archive]){
      try{await test(b)}catch(e){console.error(test.name,e);process.exitCode=1}
    }
    assert.deepEqual(errors,[]);
  }finally{await b.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
