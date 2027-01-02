// Real browser controls, isolated storage and no network or pupil data.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const root=path.resolve(__dirname,'..');
const url=pathToFileURL(path.join(root,'index.html')).href+'?analytics=off';
const errors=[];
const profiles=[[320,568],[390,664],[740,340],[1366,768]];
const rect=async el=>{
  const r=await el.boundingBox();
  assert.ok(r,'Missing '+el);
  return r;
};
const settle=p=>p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
function controls(p,touch){
  const one=q=>p.locator(q);
  const win=one('.mc-window:visible');
  const hit=el=>touch?el.tap():el.click();
  async function keys(...sequence){
    for(const k of sequence){
      for(const token of /^\d+$/.test(k)?[...k]:[k]){
        const key=win.locator('[data-key="'+token+'"]:visible').first();
        // A function key may be in another group.
        for(let i=0;i<4&&!await key.count();i++)await hit(win.locator('.mc-next'));
        await hit(key);
      }
    }
  }
  async function drag(from,to,fast=false){
    const a=await rect(from),b=typeof to.x==='number'?to:await rect(to);
    const start={x:a.x+a.width/2,y:a.y+a.height/2};
    const end={x:b.x+(b.width||0)/2,y:b.y+(b.height||0)/2};
    if(touch){
      const cd=await p.context().newCDPSession(p);
      const send=(type,point)=>cd.send('Input.dispatchTouchEvent',{type,touchPoints:point?[point]:[]});
      await send('touchStart',start);
      await send('touchMove',{x:start.x-9,y:start.y});
      await send('touchMove',end);
      // The rapid drop test deliberately releases while the finger is moving.
      if(!fast)await p.waitForTimeout(100);
      await send('touchEnd');
      await cd.detach();
    }else{
      await p.mouse.move(start.x,start.y);await p.mouse.down();
      await p.mouse.move(end.x,end.y,{steps:10});await p.mouse.up();
    }
    if(!fast)await settle(p);
  }
  async function bounds(){
    await settle(p);
    const issues=await win.evaluate(w=>{
      const r=w.getBoundingClientRect(),bad=[];
      // A phone on its side gives the laboratory calculator two columns.
      const width=w.matches('.mc-full')&&innerHeight<=460&&innerWidth>=560?560:280;
      // With wider or enlarged letters the window grows by the same share.
      const zoom=parseFloat(w.style.getPropertyValue('--mc-zoom'))||1;
      if(Math.abs(r.width-Math.min(width*zoom,innerWidth-12))>1||r.left<0||r.top<0||r.right>innerWidth+1||r.bottom>innerHeight+1)bad.push(r.toJSON());
      if(w.scrollWidth>w.clientWidth+1)bad.push('horizontal overflow');
      const now=document.querySelector('.bd-strip');
      // Only a place chosen by dragging may cover the instructions.
      const key=now?.getClientRects().length?'klaips.kalkulators.v1':'laboratorija.kalkulators.v1';
      const free=JSON.parse(sessionStorage.getItem(key)||'{}').free;
      if(now&&now.getClientRects().length&&!free){
        const edge=now.getBoundingClientRect().bottom;
        if(r.top<edge&&w.scrollHeight+2*w.clientTop+12<=innerHeight-edge)bad.push('unnecessary overlap with Tagad');
      }
      for(const el of w.querySelectorAll('button,button span,button small,input,output')){
        if(!el.getClientRects().length)continue;
        const b=el.getBoundingClientRect();
        if(el.matches('button')&&(b.height<43.99||b.width<43.99))bad.push(['size',el.innerText,b.width,b.height]);
        if(parseFloat(getComputedStyle(el).fontSize)<13)bad.push(['text',el.innerText]);
        if(!el.matches('input')&&el.clientWidth&&(el.scrollWidth>el.clientWidth+1||el.scrollHeight>el.clientHeight+1))
          bad.push(['clipped',el.innerText]);
      }
      return bad;
    });
    assert.deepEqual(issues,[]);
  }
  const input=win.locator('.mc-input'),out=win.locator('output');
  // Fractions with a bar are read as 1/2 and the extra lines come in brackets.
  const said=()=>out.evaluate(el=>{
    const copy=el.cloneNode(true);
    for(const bar of copy.querySelectorAll('.mc-bar'))bar.replaceWith([...bar.children].map(x=>x.textContent).join('/'));
    for(const line of copy.querySelectorAll('small'))line.replaceWith(' ['+line.textContent+']');
    return copy.textContent.replace(/\s+/g,' ').trim();
  });
  async function expect(seq,value,answer){
    await keys('C',...seq);
    assert.equal(await input.inputValue(),value,seq.join(' '));
    assert.equal(await said(),answer,value);
  }
  return {one,win,hit,keys,drag,bounds,input,out,said,expect};
}
async function position(p,selectors){
  await settle(p);
  return p.evaluate(list=>[scrollX,scrollY,...list.map(q=>{
    const {x,y,width,height}=document.querySelector(q).getBoundingClientRect();
    return [x,y,width,height];
  })],selectors);
}
async function motion(p,c,opener){
  const {win,hit,drag,bounds,keys}=c;
  const grip=win.locator('.mc-grip');
  await grip.scrollIntoViewIfNeeded();
  const before=await rect(win);
  await drag(grip,{x:2,y:4});
  await bounds();
  const moved=await rect(win);
  assert.ok(moved.x<before.x,'move by pointer');
  await grip.press('ArrowRight');
  assert.ok((await rect(win)).x>moved.x,'move by keyboard');
  // A tap on the title is the way to move the window without dragging.
  await hit(grip);await bounds();
  await keys('C','8','÷','4','=');
  const saved=await rect(win);
  await p.keyboard.press('Escape');
  assert.equal(await win.count(),0);
  assert.ok(await opener.evaluate(el=>el===document.activeElement));
  await hit(opener);
  assert.deepEqual(await rect(win),saved);
  assert.equal(await c.out.innerText(),'= 2');
  await hit(win.locator('.mc-fold'));
  assert.ok(await opener.evaluate(el=>el===document.activeElement));
  await hit(opener);await hit(opener);
  assert.equal(await win.count(),0);
  return saved;
}
async function profile(browser,width,height,colorScheme){
  const touch=width<1000;
  const ctx=await browser.newContext({viewport:{width,height},colorScheme,hasTouch:touch,isMobile:touch,offline:true,reducedMotion:'reduce'});
  const p=await ctx.newPage();
  p.setDefaultTimeout(7500);
  p.on('pageerror',err=>errors.push(err.message));
  const shot=async label=>{
    if(process.env.CALC_SHOTS)await p.screenshot({path:path.join(process.env.CALC_SHOTS,width+'-'+colorScheme+'-'+label+'.png')});
  };
  const c=controls(p,touch),{one,win,hit,keys,bounds,expect,input,out,said}=c;
  const lab=one('#lab-calculator'),more=win.locator('.mc-more-keys'),next=win.locator('.mc-next'),unit=win.locator('.mc-unit');
  await p.goto(url+'#lab');
  await lab.waitFor();await p.evaluate(()=>document.fonts.ready);
  assert.equal(await p.getAttribute('html','data-theme'),colorScheme);
  const launcher=await rect(lab);
  if(width>=900){
    // On a computer the button belongs to the top bar, right after «Funkcijas».
    assert.ok(await lab.evaluate(el=>el.parentElement.id==='exercise-bar'&&el.previousElementSibling.classList.contains('quick-families')));
    assert.ok(launcher.y<60);
  }else assert.ok(launcher.x+launcher.width>=width-40&&launcher.y+launcher.height>=height-32);
  const anchors=['#workshop-header','main','#lab-calculator'];
  const initial=await position(p,anchors);
  await hit(lab);await bounds();
  assert.deepEqual(await position(p,anchors),initial);
  const saved=await motion(p,c,lab);
  assert.deepEqual(await position(p,anchors),initial);
  await p.reload();await hit(lab);
  assert.deepEqual(await rect(win),saved);
  assert.equal(await input.inputValue(),'8÷4');
  assert.equal(await out.innerText(),'= 2');
  if(await more.getAttribute('aria-expanded')==='true')await hit(more);
  assert.match(await more.innerText(),/√\s*a\/b/);await hit(more);
  assert.equal((await more.innerText()).trim(),'Mazāk');
  assert.equal(await unit.isVisible(),false);
  assert.equal(await win.evaluate(w=>{
    const bg=q=>getComputedStyle(w.querySelector(q)).backgroundColor;
    return bg('.mc-fn')===bg('.mc-more-keys')&&bg('.mc-main')!==bg('.mc-fn')&&
      [...w.querySelectorAll('button')].filter(el=>getComputedStyle(el).backgroundColor===bg('.mc-main')).length===1;
  }),true);
  const groups=[['a/b','1½','%','+/−','|x|','x','i'],['x²','x³','xⁿ','√','³√','ⁿ√','×10ⁿ'],
    ['sin','cos','tg','π','sin⁻¹','cos⁻¹','tg⁻¹'],['lg','ln','logₐ','e','eˣ','10ˣ','n!']];
  for(const [i,names] of groups.entries()){
    assert.deepEqual(await win.locator('.mc-fn').evaluateAll(list=>list.map(el=>el.dataset.key)),names);
    assert.equal(await next.locator('small').innerText(),(i+1)+' no 4');
    assert.equal(await input.inputValue(),'8÷4');assert.equal(await said(),'= 2');
    await bounds();await hit(next);
  }
  await expect(['5','ⁿ√'],'⁵√(','5. pakāpes sakne');
  await keys('32','=');assert.equal(await said(),'= 2');
  await shot('root');
  await expect(['32','ⁿ√','⌫'],'32','');
  await expect(['ⁿ√'],'','Vispirms pakāpe: 5 ⁿ√ 32');
  await expect(['7','−','4','|x|','='],'7−|4|','= 3');
  await expect(['5','−','8','=','|x|','='],'|−3|','= 3');
  await expect(['(','3',')','2','='],'(3)×2','= 6');
  await expect(['3','xⁿ','4','='],'3^4','= 81');
  await input.fill('');await input.pressSequentially('(2)3');
  assert.equal(await input.inputValue(),'(2)×3');
  await expect(['sin','180','='],'sin(180)','= 0');
  assert.match(await unit.innerText(),/DEG/);
  await expect(['tg','45','='],'tg(45)','= 1');
  await expect(['tg','90','='],'tg(90)','Šim leņķim tg nav noteikts.');
  await bounds();
  await expect(['sin','30','='],'sin(30)','= 0,5');
  await hit(unit);assert.equal(await input.inputValue(),'sin(30)');
  assert.equal(await said(),'Leņķi radiānos. Spied =');
  await keys('=');assert.equal(await said(),'≈ −0,98803162409');
  await expect(['sin','π','÷','6','='],'sin(π÷6)','= 0,5');
  await shot('angles');
  await expect(['2','logₐ'],'log₂(','Logaritms ar bāzi 2');
  assert.ok(await unit.isHidden());
  await keys('8','=');assert.equal(await said(),'= 3');
  await shot('log');
  await expect(['32','logₐ','⌫'],'32','');
  await expect(['logₐ'],'','Vispirms bāze: 2 logₐ 8');
  await expect(['5','10ˣ','3','='],'5×10^(3)','= 5000');
  await expect(['5','n!','='],'5!','= 120');
  await expect(['sin','30','='],'sin(30)','≈ −0,98803162409');
  // An answer in radians is not brought back, because angles always start in degrees.
  await p.reload();await hit(lab);
  assert.match(await unit.innerText(),/DEG/);assert.equal(await said(),'');
  await keys('=');assert.equal(await said(),'= 0,5');
  await input.fill('');await input.pressSequentially('cos(60)+2^3');await input.press('Enter');
  assert.equal(await said(),'= 8,5');
  // Exercise wrapping with a wider font independently of the OS default.
  await p.addStyleTag({content:'.mc-window,.mc-window *{font-family:"DejaVu Sans",sans-serif!important}'});
  for(const expr of ['sin⁻¹(2)','tg(90)','sin(1÷0)','log₁(4)','⁴√(−4)','2,5!','sin(2+)']){
    await input.fill(expr);await input.press('Enter');
    assert.equal(await input.getAttribute('aria-invalid'),'true');
    await bounds();
  }
  for(let i=0;i<4;i++){await hit(next);await bounds()}
  await shot('error');
  await p.keyboard.press('Escape');
  // Reload to leave the wider font behind.
  await p.goto(url+'#speles');await p.reload();await hit(one('[data-start="3"]'));await hit(one('[data-mood="3"]'));
  const toggle=one('.bd-toggle'),points=['.bd-strip','.pg-now','.bt-labels'];
  assert.equal(await lab.isVisible(),false);
  await toggle.scrollIntoViewIfNeeded();
  const before=await position(p,points);
  await hit(toggle);await bounds();
  assert.equal(await win.locator('.mc-fn,.mc-more-keys,.mc-unit').count(),0);
  assert.deepEqual(await position(p,points),before);
  await motion(p,c,toggle);assert.deepEqual(await position(p,points),before);
  await hit(toggle);
  await expect(['2','+','3','='],'2+3','= 5');
  await shot('game');
  if(width===390||width===740){
    await p.setViewportSize(width===390?{width:740,height:340}:{width:390,height:664});
    await bounds();await p.setViewportSize({width,height});await bounds();
  }
  await hit(win.locator('.mc-more'));
  assert.equal(await win.count(),0);
  assert.equal(await p.inputValue('#bd-expression'),'2+3');
  assert.equal(await p.innerText('#bd-output'),'= 5');
  await hit(one('#bd-mental'));
  await hit(toggle);await hit(toggle);
  assert.equal(await win.count(),0);assert.ok(await one('#bd-expression').isDisabled());
  await hit(one('#bd-exit'));await hit(toggle);
  await ctx.close();
  console.log('PASS',width,height,colorScheme,'controls, layout, reload, angles, keyboard, errors, practice');
}

async function standalone(browser,touch){
  const ctx=await browser.newContext({viewport:{width:800,height:620},hasTouch:touch,offline:true});
  const p=await ctx.newPage();p.setDefaultTimeout(6500);
  p.on('pageerror',err=>errors.push(err.message));
  // Supply just this fixture and the module, without a server or a second published page.
  const assets={
    '/test/standalone.html':['test/calculator-standalone.html.in','text/html'],
    '/src/calculator/math.js':['src/calculator/math.js','text/javascript'],
    '/src/calculator/calculator.js':['src/calculator/calculator.js','text/javascript'],
    '/src/calculator/calculator.css':['src/calculator/calculator.css','text/css']
  };
  await p.route('http://calculator.test/**',r=>{
    const item=assets[new URL(r.request().url()).pathname];
    return item?r.fulfill({path:path.join(root,item[0]),contentType:item[1]+'; charset=utf-8'}):r.abort();
  });
  await p.goto('http://calculator.test/test/standalone.html');
  const c=controls(p,touch),opener=c.one('#open');
  await c.hit(opener);await c.expect(['2','×','5','='],'2×5','= 10');
  const initial=await rect(c.win);
  await c.drag(c.win.locator('.mc-grip'),{x:175,y:110});await c.bounds();
  assert.ok((await rect(c.win)).x<initial.x);
  await c.hit(c.win.locator('.mc-fold'));assert.equal(await c.win.count(),0);
  await ctx.close();console.log('PASS standalone',touch?'touch':'mouse');
}
// Real phones: reach every edge, keep erasing while ⌫ is held, never zoom on quick taps.
async function handling(browser,width,height,game){
  const touch=width<1000;
  const ctx=await browser.newContext({viewport:{width,height},hasTouch:touch,isMobile:touch,offline:true,reducedMotion:'reduce'});
  const p=await ctx.newPage();p.setDefaultTimeout(6500);
  p.on('pageerror',err=>errors.push(err.message));
  const c=controls(p,touch),{one,win,hit,keys,drag,input}=c,grip=win.locator('.mc-grip');
  await p.goto(url+(game?'#speles':'#lab'));
  if(game)await hit(one('[data-start="1"]'));
  await hit(one(game?'.bd-toggle':'#lab-calculator'));
  await drag(grip,{x:4,y:3});
  let r=await rect(win);assert.ok(r.x<=6&&r.y<=6,'reach the top left corner');
  await drag(grip,{x:width-3,y:height-3});
  r=await rect(win);assert.ok(r.y+r.height>=height-7&&r.y+r.height<=height,'reach the bottom edge');
  await drag(grip,{x:4,y:3});const top=await rect(win);
  await hit(win.locator('.mc-fold'));await one(game?'.bd-toggle':'#lab-calculator').evaluate(el=>el.click());
  assert.deepEqual(await rect(win),top,'the chosen place is kept');
  await hit(grip);await c.bounds();
  const cd=touch?await ctx.newCDPSession(p):null;
  async function hold(el,time){
    const b=await rect(el),x=b.x+b.width/2,y=b.y+b.height/2;
    if(touch)await cd.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
    else{await p.mouse.move(x,y);await p.mouse.down()}
    await p.waitForTimeout(time);
    if(touch)await cd.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});else await p.mouse.up();
    await settle(p);
  }
  async function erasing(back,field){
    const full=(await field.inputValue()).length;
    await hold(back,900);
    const held=(await field.inputValue()).length;
    assert.ok(held<=full-3&&held>0,'hold erases several signs: '+full+' '+held);
    await p.waitForTimeout(250);assert.equal((await field.inputValue()).length,held,'release stops erasing');
    await hit(back);assert.equal((await field.inputValue()).length,held-1,'one tap erases one sign');
    await back.press('Enter');assert.equal((await field.inputValue()).length,held-2,'keyboard erases one sign');
  }
  await keys('C','1234567890123456');await erasing(win.locator('[data-key="⌫"]'),input);
  await keys('C','2','+','×','3');assert.equal(await input.inputValue(),'2×3');
  await keys('C','×');assert.equal(await input.inputValue(),'');
  const zoom=()=>p.evaluate(()=>[...document.querySelectorAll('button,summary,[role=button]')].filter(el=>{
    // iOS starts again from auto at every scrolling box.
    for(let e=el;e;e=e.parentElement){
      const s=getComputedStyle(e);
      if(s.touchAction!=='auto')return false;
      if(/auto|scroll/.test(s.overflowX+s.overflowY))return true;
    }
    return true;
  }).map(el=>el.outerHTML.slice(0,90)));
  assert.deepEqual(await zoom(),[]);
  if(game){
    await hit(win.locator('.mc-more'));
    const field=one('#bd-expression'),key=name=>one('.bd-keys').getByRole('button',{name,exact:true});
    assert.equal(await field.getAttribute('inputmode'),'none');
    await field.fill('1234567890123456');await erasing(key('Dzēst pēdējo zīmi'),field);
    await hit(key('Notīrīt kalkulatoru'));for(const k of ['÷','2','+','×'])await hit(key(k));
    assert.equal(await field.inputValue(),'2×');
    if(width<=640)for(const y of [-30,20,-60]){
      await p.evaluate(n=>scrollBy(0,n),y);await settle(p);
      const [strip,panel]=await p.evaluate(()=>['.bd-strip','#bd-panel'].map(q=>document.querySelector(q).getBoundingClientRect().toJSON()));
      assert.ok(panel.top>=strip.bottom&&panel.top<strip.bottom+6&&Math.abs(panel.bottom-height)<1,'the drawer follows the instructions');
    }
  }
  assert.equal(await p.evaluate(()=>String(getSelection())),'');
  await ctx.close();console.log('PASS handling',width,height,game?'game':'laboratory');
}
async function temperatures(browser,touch){
  const viewport=touch?{width:390,height:664}:{width:1366,height:768};
  const ctx=await browser.newContext({viewport,hasTouch:touch,isMobile:touch,offline:true,reducedMotion:'reduce'});
  const p=await ctx.newPage();p.setDefaultTimeout(6500);
  p.on('pageerror',err=>errors.push(err.message));
  const {hit,one,drag,win,input}=controls(p,touch);
  await p.goto(url+'#speles');await hit(one('[data-start="3"]'));await hit(one('[data-mood="3"]'));
  const chips=one('.bt-reading > b[data-bd-heat]');
  await chips.first().waitFor();
  assert.equal(await chips.count(),5);
  await chips.first().evaluate(el=>window.scrollBy(0,el.getBoundingClientRect().top-135));
  await hit(one('.bd-toggle'));
  assert.ok(await chips.first().evaluate(el=>getComputedStyle(el).boxShadow!=='none'));
  const a=await chips.first().getAttribute('data-bd-heat'),b=await chips.nth(1).getAttribute('data-bd-heat');
  await hit(chips.first());assert.equal(await input.inputValue(),a);
  await drag(chips.nth(1),win.locator('.mc-display'));
  assert.equal(await input.inputValue(),a+'+'+b);
  await hit(win.locator('.mc-main'));
  const answer=await win.locator('output').innerText(),where=await rect(win);
  await p.reload();await p.waitForSelector('.maja,.bd-toggle');
  if(await one('.maja').isVisible())await hit(one('[data-start="3"]'));
  await hit(one('.bd-toggle'));
  assert.equal(await input.inputValue(),a+'+'+b);
  assert.equal(await win.locator('output').innerText(),answer);
  assert.equal((await rect(win)).x,where.x);
  await ctx.close();console.log('PASS temperatures',touch?'touch':'mouse');
}
// Drop onto the closed calculator, then onto the open display. The first tap
// after each rapid drop must open the notebook with each reading exactly once.
async function moreAfterDrop(browser,width,height){
  const touch=width<600;
  const ctx=await browser.newContext({viewport:{width,height},hasTouch:touch,isMobile:width===390,
    colorScheme:width===320?'dark':'light',offline:true,reducedMotion:'reduce'});
  const p=await ctx.newPage();p.setDefaultTimeout(6500);
  p.on('pageerror',err=>errors.push(err.message));
  const {hit,one,drag,win}=controls(p,touch);
  await p.goto(url+'#speles');await hit(one('[data-start="3"]'));await hit(one('[data-mood="3"]'));
  const chips=one('.bt-reading > b[data-bd-heat]'),toggle=one('.bd-toggle');
  const readings=[];
  for(const i of [0,1]){
    const source=chips.nth(i);
    await source.evaluate(el=>scrollBy(0,el.getBoundingClientRect().top-135));
    readings.push(await source.getAttribute('data-bd-heat'));
    if(i)await hit(toggle);
    await drag(source,i?win.locator('.mc-display'):toggle,true);
    await hit(win.locator('.mc-more'));
    assert.ok(await one('#bd-expression').isVisible(),'First press of Vairāk, width '+width);
    assert.equal(await one('#bd-expression').inputValue(),readings.join('+'));
    assert.equal(await win.count(),0);
    await hit(toggle);
  }
  await ctx.close();console.log('PASS rapid drop and Vairāk',width,height);
}
// Moving the window with a finger must not swallow the next key, in the laboratory or in the game.
async function keyAfterMove(browser,width,height,game){
  const ctx=await browser.newContext({viewport:{width,height},hasTouch:true,isMobile:width===390,offline:true,reducedMotion:'reduce'});
  const p=await ctx.newPage();p.setDefaultTimeout(6500);
  p.on('pageerror',err=>errors.push(err.message));
  const {hit,one,win,input}=controls(p,true),cd=await ctx.newCDPSession(p);
  await p.goto(url+(game?'#speles':''));
  if(game)await hit(one('[data-start="1"]'));
  await hit(one(game?'.bd-toggle':'#lab-calculator'));
  const before=await rect(win),r=await rect(win.locator('.mc-grip'));
  const x=r.x+r.width/2,y=r.y+r.height/2,to=game?-60:-110;
  const send=(type,...touchPoints)=>cd.send('Input.dispatchTouchEvent',{type,touchPoints});
  await send('touchStart',{x,y});
  // A quick flick: the finger is still moving when it is lifted.
  for(let i=1;i<=6;i++){
    await send('touchMove',{x:x-12*i/6,y:Math.max(20,y+to*i/6)});
    await p.waitForTimeout(8);
  }
  await send('touchEnd');
  assert.notEqual((await rect(win)).x,before.x,'The window must move');
  await hit(win.locator('[data-key="7"]'));
  assert.equal(await input.inputValue(),'7',(game?'game ':'laboratory ')+width+': first key after moving');
  await ctx.close();console.log('PASS key after moving the window',width,game?'game':'laboratory');
}
// Check the initial viewport, before Playwright has scrolled any calculator key into view.
async function keyLayout(p,c,width,height,game){
  const {win,hit,one,bounds}=c;
  const opener=one(game?'.bd-toggle':'#lab-calculator');
  await p.evaluate(()=>scrollTo(0,0));
  await hit(opener);
  if(!game&&await win.locator('.mc-more-keys').getAttribute('aria-expanded')==='true')
    await hit(win.locator('.mc-more-keys'));
  await bounds();
  const metrics=await win.evaluate(w=>{
    const rect=w.getBoundingClientRect();
    const keys=[...w.querySelectorAll('.mc-basic button')];
    const visible=keys.filter(key=>{
      const r=key.getBoundingClientRect();
      return r.top>=rect.top&&r.bottom<=rect.bottom&&key.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
    });
    return {visible:visible.length,scroll:w.scrollTop,overflow:w.scrollHeight-w.clientHeight,
      height:rect.height,right:rect.right,bottom:rect.bottom,top:rect.top,y:scrollY};
  });
  const label=[width,height,game?'game':'lab',JSON.stringify(metrics)].join(' ');
  assert.equal(metrics.scroll,0,label);
  if(game&&width===320)assert.equal(metrics.y,0,label);
  // On its side the laboratory calculator puts the digits beside the rest, so all of them fit.
  if(height===340&&game){
    assert.ok(metrics.visible>=16&&metrics.height===height,label);
    assert.ok(metrics.overflow>0,label);
  }else{
    assert.equal(metrics.visible,20,label);
    assert.equal(metrics.overflow,0,label);
  }
  if(width>=900&&!game){
    // On a computer the laboratory window opens under its button.
    const button=await rect(opener);
    assert.ok(metrics.top>=button.y+button.height&&metrics.top<button.y+button.height+12,label);
  }else if(width===390||width===1366){
    const button=await rect(opener);
    assert.equal(metrics.right,width-6,label);
    assert.equal(metrics.bottom,game?height-6:Math.floor(button.y)-6,label);
    if(game)assert.ok(metrics.top>=button.y+button.height,label);
  }
  if(process.env.CALC_SHOTS)await p.screenshot({path:path.join(process.env.CALC_SHOTS,'fit-'+width+(game?'-game':'-lab')+'.png')});
  if(height===340){
    await win.evaluate(w=>{w.scrollTop=w.scrollHeight});
    await settle(p);
    assert.ok(await win.locator('.mc-fold').evaluate(el=>{
      const r=el.getBoundingClientRect();return el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
    }));
  }
  await hit(win.locator('.mc-fold'));assert.equal(await win.count(),0);
  await hit(opener);
  // Escape should also close it when the game has moved focus back to its controls.
  await opener.focus();await p.keyboard.press('Escape');assert.equal(await win.count(),0);
  console.log('PASS',label);
}
async function prize(p,c,width,{fold,moveTo}){
  const {hit,one,win,keys,input}=c;
  const press=q=>hit(one(q));
  for(const i of [2,3]){await press('[data-piece="'+i+'"]');await press('[data-action=table]')}
  for(const i of [2,3,4]){
    await press('[data-piece="'+i+'"]');await press('[data-action=turn]');
    if(i<4)await press('#bread-tray [data-cell="'+(12+2*(i-2))+'"]');
  }
  await press('.bd-toggle');await keys('7','+','5');
  if(moveTo)await c.drag(win.locator('.mc-grip'),moveTo);
  // The open window may cover the tray. Place the last pan using the game's own keyboard commands.
  const pan=one('[data-piece="4"]');
  for(const key of ['ArrowRight','ArrowRight','ArrowRight','ArrowRight','ArrowDown','ArrowDown'])await pan.press(key);
  assert.ok(await win.isVisible());
  await pan.press('Enter');await one('.gr-win').waitFor();await settle(p);
  assert.equal(await win.isVisible(),!fold);
  assert.equal(await one('.bd-toggle').getAttribute('aria-expanded'),String(!fold));
  for(const selector of ['.gr-win','[data-start="2"]']){
    assert.ok(await one(selector).evaluate(el=>{
      const r=el.getBoundingClientRect();
      return r.left>=0&&r.right<=innerWidth&&r.top>=0&&r.bottom<=innerHeight&&
        el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
    }),selector+' is covered at '+width);
  }
  const label=width+(moveTo?'-moved':'');
  if(process.env.CALC_SHOTS)await p.screenshot({path:path.join(process.env.CALC_SHOTS,'grain-'+label+'.png')});
  if(fold)await press('.bd-toggle');
  await settle(p);assert.equal(await input.inputValue(),'7+5');
  // Reopening over the same message is allowed. Check the actual overlap
  // at the saved position so each scenario exercises the intended geometry.
  const a=await rect(win),b=await rect(one('.gr-win'));
  const overlaps=a.x<b.x+b.width&&b.x<a.x+a.width&&a.y<b.y+b.height&&b.y<a.y+a.height;
  assert.equal(overlaps,fold,'Window and grain message at '+label);
  await keys('=');await settle(p);assert.equal(await c.out.innerText(),'= 12');
  console.log('PASS grain',label,fold?'folded and reopened':'kept open');
}
async function smallScreens(browser){
  const screens=[
    [320,568,{fold:true}],[390,664,{fold:true}],[667,375],[740,340],[844,390],[1366,768,{fold:false}],
    // At the same widths, move above the reward on mobile and across it on desktop.
    [390,664,{fold:false,moveTo:{x:80,y:3}}],[1366,768,{fold:true,moveTo:{x:680,y:560}}]
  ];
  for(const [width,height,reward] of screens){
    const touch=width<1000;
    const ctx=await browser.newContext({viewport:{width,height},hasTouch:touch,isMobile:touch,offline:true,reducedMotion:'reduce'});
    const p=await ctx.newPage();p.setDefaultTimeout(7500);
    p.on('pageerror',err=>errors.push(err.message));
    const c=controls(p,touch);
    if(!reward?.moveTo){
      await p.goto(url+'#lab');
      await keyLayout(p,c,width,height,false);
    }
    await p.goto(url+'#speles');await c.hit(c.one('[data-start="1"]'));
    if(!reward?.moveTo)await keyLayout(p,c,width,height,true);
    if(reward)await prize(p,c,width,reward);
    await ctx.close();
  }
}
(async()=>{
  const browser=await chromium.launch();
  try{
    for(const [w,h] of profiles)if(h>340)await moreAfterDrop(browser,w,h);
    for(const game of [false,true]){await keyAfterMove(browser,320,568,game);await keyAfterMove(browser,390,664,game)}
    await smallScreens(browser);
    for(const [w,h] of [[320,568],[440,772],[1366,768]])for(const game of [true,false])await handling(browser,w,h,game);
    for(const touch of [false,true]){await standalone(browser,touch);await temperatures(browser,touch)}
    for(const [w,h] of profiles)for(const scheme of ['light','dark'])await profile(browser,w,h,scheme);
    assert.deepEqual(errors,[]);
  }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
